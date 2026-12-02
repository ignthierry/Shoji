import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canManageDues, getSessionUser } from "@/lib/auth";
import { getNamaBulanID } from "@/lib/format";
import { recordAuditLog } from "@/lib/audit";

const paymentSchema = z.object({
  invoiceId: z.number().int().positive(),
  paymentMethod: z.enum(["transfer", "qris", "tunai"]).default("transfer"),
  monthsCount: z.number().int().min(1).max(24).default(1),
  amountPaid: z.number().int().positive().optional(),
  proofImageUrl: z.string().max(255).nullable().optional(),
  notes: z.string().max(350).optional(),
});

/** Menghitung tahun & bulan berikutnya dari (year, month) + offset bulan */
function addMonths(
  year: number,
  month: number,
  offset: number
): { year: number; month: number } {
  const zeroBased = (month - 1) + offset;
  return {
    year: year + Math.floor(zeroBased / 12),
    month: (zeroBased % 12) + 1,
  };
}

/**
 * POST /api/dues/payments
 * Mendukung pembayaran 1 bulan maupun bayar sekaligus beberapa bulan ke depan (mis. 3, 6, 12 bulan):
 * - Warga (transfer/QRIS): 1 bukti bayar otomatis mencakup N bulan berturut-turut -> status "menunggu_verifikasi"
 * - Bendahara / Ketua RT (tunai): langsung LUNAS untuk N bulan + 1 catatan pemasukan di Buku Kas!
 */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pembayaran tidak valid." },
        { status: 400 }
      );
    }

    const { invoiceId, paymentMethod, monthsCount, proofImageUrl, notes } =
      parsed.data;

    const baseInvoice = await prisma.duesInvoice.findUnique({
      where: { id: invoiceId },
      include: { house: true },
    });

    if (!baseInvoice) {
      return NextResponse.json(
        { error: "Tagihan tidak ditemukan." },
        { status: 404 }
      );
    }

    const isTreasurer = canManageDues(session.role);
    const isOwnHouse = session.houseId === baseInvoice.houseId;

    if (!isTreasurer && !isOwnHouse) {
      return NextResponse.json(
        { error: "Anda hanya dapat mengonfirmasi tagihan rumah Anda sendiri." },
        { status: 403 }
      );
    }

    if (paymentMethod === "tunai" && !isTreasurer) {
      return NextResponse.json(
        { error: "Pembayaran tunai dicatat langsung oleh Bendahara RT." },
        { status: 403 }
      );
    }

    if (paymentMethod !== "tunai" && !proofImageUrl) {
      return NextResponse.json(
        { error: "Mohon unggah foto bukti transfer / QRIS terlebih dahulu." },
        { status: 400 }
      );
    }

    // Ambil tarif aktif untuk menerbitkan tagihan bulan-bulan ke depan secara otomatis bila belum ada
    const activeCategories = await prisma.duesCategory.findMany({
      where: { isActive: true },
    });
    const monthlyRate =
      activeCategories.length > 0
        ? activeCategories.reduce((sum, c) => {
            if (baseInvoice.house.duesTier === "kontrak") return sum + c.amountKontrak;
            if (baseInvoice.house.duesTier === "kos") return sum + c.amountKos;
            if (baseInvoice.house.duesTier === "kosong") return sum + c.amountKosong;
            return sum + c.amountNormal;
          }, 0)
        : baseInvoice.totalAmount;

    // Kumpulkan tepat N bulan belum lunas mulai dari bulan tagihan awal
    const targetInvoices: Array<{
      id: number;
      periodYear: number;
      periodMonth: number;
      totalAmount: number;
      dueDate: Date;
    }> = [];

    let offset = 0;
    while (targetInvoices.length < monthsCount && offset < 48) {
      const { year, month } = addMonths(
        baseInvoice.periodYear,
        baseInvoice.periodMonth,
        offset
      );
      offset += 1;

      let inv = await prisma.duesInvoice.findUnique({
        where: {
          houseId_periodYear_periodMonth: {
            houseId: baseInvoice.houseId,
            periodYear: year,
            periodMonth: month,
          },
        },
      });

      if (inv && inv.status === "lunas") {
        // Lewati bulan yang sudah lunas
        continue;
      }

      if (!inv) {
        inv = await prisma.duesInvoice.create({
          data: {
            houseId: baseInvoice.houseId,
            periodYear: year,
            periodMonth: month,
            totalAmount: monthlyRate,
            status: "belum_bayar",
            dueDate: new Date(year, month - 1, 10),
            items: {
              create: activeCategories.map((c) => ({
                categoryId: c.id,
                categoryNameSnapshot: c.name,
                amount:
                  baseInvoice.house.duesTier === "kontrak"
                    ? c.amountKontrak
                    : baseInvoice.house.duesTier === "kos"
                    ? c.amountKos
                    : baseInvoice.house.duesTier === "kosong"
                    ? c.amountKosong
                    : c.amountNormal,
              })),
            },
          },
        });
      }

      targetInvoices.push({
        id: inv.id,
        periodYear: inv.periodYear,
        periodMonth: inv.periodMonth,
        totalAmount: inv.totalAmount,
        dueDate: inv.dueDate,
      });
    }

    if (targetInvoices.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada tagihan yang perlu dibayar." },
        { status: 400 }
      );
    }

    const totalAmountAll = targetInvoices.reduce(
      (sum, i) => sum + i.totalAmount,
      0
    );
    const first = targetInvoices[0];
    const last = targetInvoices[targetInvoices.length - 1];
    const rangeLabel =
      targetInvoices.length === 1
        ? `${getNamaBulanID(first.periodMonth)} ${first.periodYear}`
        : `${targetInvoices.length} Bulan (${getNamaBulanID(first.periodMonth)} ${first.periodYear} – ${getNamaBulanID(last.periodMonth)} ${last.periodYear})`;

    const batchTag =
      targetInvoices.length > 1
        ? `[BATCH:${crypto.randomBytes(4).toString("hex")}:${targetInvoices.length}]`
        : "";
    const combinedNotes = [batchTag, notes?.trim() || `Iuran ${rangeLabel}`]
      .filter(Boolean)
      .join(" ");

    const now = new Date();

    // ========================================================
    // BAYAR TUNAI OLEH BENDAHARA -> LANGSUNG LUNAS + MASUK KAS
    // ========================================================
    if (paymentMethod === "tunai") {
      const firstPaymentId = await prisma.$transaction(async (tx) => {
        let leadPaymentId = 0;
        for (const inv of targetInvoices) {
          const p = await tx.duesPayment.create({
            data: {
              invoiceId: inv.id,
              submittedById: session.id,
              paymentMethod: "tunai",
              amountPaid: inv.totalAmount,
              notes: combinedNotes,
              verificationStatus: "approved",
              verifiedById: session.id,
              verifiedAt: now,
            },
          });
          if (!leadPaymentId) leadPaymentId = p.id;

          await tx.duesInvoice.update({
            where: { id: inv.id },
            data: {
              status: "lunas",
              paidAt: now,
              isOnTime: now <= inv.dueDate,
            },
          });
        }

        await tx.cashLedger.create({
          data: {
            transactionDate: now,
            type: "pemasukan",
            category: "Iuran Bulanan",
            description: `Iuran ${rangeLabel} — ${baseInvoice.house.fullAddress} (Tunai)`,
            amount: totalAmountAll,
            referencePaymentId: leadPaymentId,
            createdById: session.id,
          },
        });

        return leadPaymentId;
      });

      await recordAuditLog({
        userId: session.id,
        action: "RECORD_CASH_DUES_PAYMENT",
        entityType: "dues_payment",
        entityId: firstPaymentId,
        metadata: {
          houseAddress: baseInvoice.house.fullAddress,
          monthsCount: targetInvoices.length,
          totalAmount: totalAmountAll,
        },
        request,
      });

      return NextResponse.json(
        {
          monthsCount: targetInvoices.length,
          totalAmount: totalAmountAll,
          message: `Pembayaran tunai ${rangeLabel} (${baseInvoice.house.fullAddress}) dicatat LUNAS & otomatis masuk Buku Kas!`,
        },
        { status: 201 }
      );
    }

    // ========================================================
    // TRANSFER / QRIS OLEH WARGA -> MENUNGGU VERIFIKASI BENDAHARA
    // ========================================================
    const leadPayment = await prisma.$transaction(async (tx) => {
      let firstCreated = null;
      for (const inv of targetInvoices) {
        const created = await tx.duesPayment.create({
          data: {
            invoiceId: inv.id,
            submittedById: session.id,
            paymentMethod,
            amountPaid: inv.totalAmount,
            proofImageUrl,
            notes: combinedNotes,
            verificationStatus: "pending",
          },
        });
        if (!firstCreated) firstCreated = created;

        await tx.duesInvoice.update({
          where: { id: inv.id },
          data: { status: "menunggu_verifikasi" },
        });
      }
      return firstCreated;
    });

    await recordAuditLog({
      userId: session.id,
      action: "SUBMIT_DUES_PROOF",
      entityType: "dues_payment",
      entityId: leadPayment?.id ?? baseInvoice.id,
      metadata: {
        houseAddress: baseInvoice.house.fullAddress,
        monthsCount: targetInvoices.length,
        totalAmount: totalAmountAll,
      },
      request,
    });

    return NextResponse.json(
      {
        monthsCount: targetInvoices.length,
        totalAmount: totalAmountAll,
        message: `Bukti bayar ${rangeLabel} berhasil dikirim! Menunggu verifikasi Bendahara RT.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /dues/payments POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal mengirim pembayaran." },
      { status: 500 }
    );
  }
}
