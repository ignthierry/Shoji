import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canManageDues, getSessionUser } from "@/lib/auth";
import { getNamaBulanID } from "@/lib/format";
import { recordAuditLog } from "@/lib/audit";

const paymentSchema = z.object({
  invoiceId: z.number().int().positive(),
  paymentMethod: z.enum(["transfer", "qris", "tunai"]).default("transfer"),
  amountPaid: z.number().int().positive(),
  proofImageUrl: z.string().max(255).nullable().optional(),
  notes: z.string().max(400).optional(),
});

/**
 * POST /api/dues/payments
 * - Warga: kirim bukti transfer / QRIS -> status menjadi "menunggu_verifikasi"
 * - Bendahara / Ketua RT (metode tunai): langsung Lunas + otomatis tercatat di Buku Kas!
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

    const { invoiceId, paymentMethod, amountPaid, proofImageUrl, notes } =
      parsed.data;

    const invoice = await prisma.duesInvoice.findUnique({
      where: { id: invoiceId },
      include: { house: true },
    });

    if (!invoice) {
      return NextResponse.json(
        { error: "Tagihan tidak ditemukan." },
        { status: 404 }
      );
    }

    if (invoice.status === "lunas") {
      return NextResponse.json(
        { error: "Tagihan ini sudah berstatus LUNAS." },
        { status: 400 }
      );
    }

    const isTreasurer = canManageDues(session.role);
    const isOwnHouse = session.houseId === invoice.houseId;

    if (!isTreasurer && !isOwnHouse) {
      return NextResponse.json(
        { error: "Anda hanya dapat mengonfirmasi tagihan rumah Anda sendiri." },
        { status: 403 }
      );
    }

    // Pembayaran tunai hanya bisa dicatat oleh Bendahara / Ketua RT -> langsung lunas & masuk Kas
    if (paymentMethod === "tunai") {
      if (!isTreasurer) {
        return NextResponse.json(
          { error: "Pembayaran tunai dicatat langsung oleh Bendahara RT." },
          { status: 403 }
        );
      }

      const now = new Date();
      const isOnTime = now <= invoice.dueDate;
      const periodText = `${getNamaBulanID(invoice.periodMonth)} ${invoice.periodYear}`;

      const result = await prisma.$transaction(async (tx) => {
        const payment = await tx.duesPayment.create({
          data: {
            invoiceId: invoice.id,
            submittedById: session.id,
            paymentMethod: "tunai",
            amountPaid,
            notes: notes ?? "Pembayaran tunai langsung ke Bendahara",
            verificationStatus: "approved",
            verifiedById: session.id,
            verifiedAt: now,
          },
        });

        await tx.duesInvoice.update({
          where: { id: invoice.id },
          data: { status: "lunas", paidAt: now, isOnTime },
        });

        await tx.cashLedger.create({
          data: {
            transactionDate: now,
            type: "pemasukan",
            category: "Iuran Bulanan",
            description: `Iuran ${periodText} — ${invoice.house.fullAddress} (Tunai)`,
            amount: amountPaid,
            referencePaymentId: payment.id,
            createdById: session.id,
          },
        });

        return payment;
      });

      await recordAuditLog({
        userId: session.id,
        action: "RECORD_CASH_DUES_PAYMENT",
        entityType: "dues_payment",
        entityId: result.id,
        metadata: { houseAddress: invoice.house.fullAddress, amountPaid },
        request,
      });

      return NextResponse.json(
        { payment: result, message: "Pembayaran tunai dicatat & otomatis masuk Buku Kas!" },
        { status: 201 }
      );
    }

    // Transfer / QRIS oleh warga -> menunggu verifikasi Bendahara
    if (!proofImageUrl) {
      return NextResponse.json(
        { error: "Mohon unggah foto bukti transfer / QRIS terlebih dahulu." },
        { status: 400 }
      );
    }

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.duesPayment.create({
        data: {
          invoiceId: invoice.id,
          submittedById: session.id,
          paymentMethod,
          amountPaid,
          proofImageUrl,
          notes: notes ?? null,
          verificationStatus: "pending",
        },
      });

      await tx.duesInvoice.update({
        where: { id: invoice.id },
        data: { status: "menunggu_verifikasi" },
      });

      return created;
    });

    await recordAuditLog({
      userId: session.id,
      action: "SUBMIT_DUES_PROOF",
      entityType: "dues_payment",
      entityId: payment.id,
      metadata: { houseAddress: invoice.house.fullAddress, amountPaid },
      request,
    });

    return NextResponse.json(
      {
        payment,
        message: "Bukti bayar berhasil dikirim! Menunggu verifikasi Bendahara RT.",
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
