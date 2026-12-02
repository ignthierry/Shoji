import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canManageDues, getSessionUser } from "@/lib/auth";
import { getNamaBulanID } from "@/lib/format";
import { recordAuditLog } from "@/lib/audit";

const verifySchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  rejectionReason: z.string().max(300).optional(),
});

function extractBatchTag(notes: string | null): string | null {
  if (!notes) return null;
  const match = notes.match(/\[BATCH:[^\]]+\]/);
  return match ? match[0] : null;
}

/**
 * POST /api/dues/payments/[id]/verify
 * Bendahara / Ketua RT menyetujui atau menolak bukti transfer warga.
 * Jika pembayaran berupa paket multi-bulan ([BATCH:...]), seluruh bulan dalam paket
 * langsung diverifikasi bersamaan dan dicatat sebagai 1 pemasukan rapi di Buku Kas!
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session || !canManageDues(session.role)) {
    return NextResponse.json(
      { error: "Hanya Bendahara atau Ketua RT yang dapat memverifikasi pembayaran." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const paymentId = Number(id);
  if (!Number.isInteger(paymentId) || paymentId <= 0) {
    return NextResponse.json({ error: "ID pembayaran tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Keputusan tidak valid." }, { status: 400 });
    }

    const payment = await prisma.duesPayment.findUnique({
      where: { id: paymentId },
      include: {
        invoice: { include: { house: true } },
      },
    });

    if (!payment) {
      return NextResponse.json(
        { error: "Data pembayaran tidak ditemukan." },
        { status: 404 }
      );
    }

    if (payment.verificationStatus !== "pending") {
      return NextResponse.json(
        { error: "Pembayaran ini sudah pernah diverifikasi." },
        { status: 400 }
      );
    }

    // Cari semua pembayaran dalam paket batch yang sama (jika bayar sekaligus beberapa bulan)
    const batchTag = extractBatchTag(payment.notes);
    const batchPayments = batchTag
      ? await prisma.duesPayment.findMany({
          where: {
            verificationStatus: "pending",
            notes: { startsWith: batchTag },
            invoice: { houseId: payment.invoice.houseId },
          },
          include: { invoice: { include: { house: true } } },
          orderBy: [
            { invoice: { periodYear: "asc" } },
            { invoice: { periodMonth: "asc" } },
          ],
        })
      : [payment];

    const now = new Date();
    const firstInv = batchPayments[0].invoice;
    const lastInv = batchPayments[batchPayments.length - 1].invoice;
    const totalAmount = batchPayments.reduce((sum, p) => sum + p.amountPaid, 0);
    const periodText =
      batchPayments.length === 1
        ? `${getNamaBulanID(firstInv.periodMonth)} ${firstInv.periodYear}`
        : `${batchPayments.length} Bulan (${getNamaBulanID(firstInv.periodMonth)} ${firstInv.periodYear} – ${getNamaBulanID(lastInv.periodMonth)} ${lastInv.periodYear})`;

    if (parsed.data.decision === "approved") {
      await prisma.$transaction(async (tx) => {
        for (const bp of batchPayments) {
          const isOnTime = bp.createdAt <= bp.invoice.dueDate;
          await tx.duesPayment.update({
            where: { id: bp.id },
            data: {
              verificationStatus: "approved",
              verifiedById: session.id,
              verifiedAt: now,
            },
          });

          await tx.duesInvoice.update({
            where: { id: bp.invoiceId },
            data: {
              status: "lunas",
              paidAt: now,
              isOnTime,
            },
          });
        }

        await tx.cashLedger.create({
          data: {
            transactionDate: now,
            type: "pemasukan",
            category: "Iuran Bulanan",
            description: `Iuran ${periodText} — ${payment.invoice.house.fullAddress} (${payment.paymentMethod.toUpperCase()})`,
            amount: totalAmount,
            receiptImageUrl: payment.proofImageUrl,
            referencePaymentId: payment.id,
            createdById: session.id,
          },
        });

        await tx.notification.create({
          data: {
            userId: payment.submittedById,
            title: `Iuran ${periodText} Lunas!`,
            body: `Pembayaran untuk ${payment.invoice.house.fullAddress} telah diverifikasi oleh Bendahara RT 27. Terima kasih!`,
            type: "iuran",
            actionUrl: "/iuran",
          },
        });
      });

      await recordAuditLog({
        userId: session.id,
        action: "APPROVE_DUES_PAYMENT",
        entityType: "dues_payment",
        entityId: payment.id,
        metadata: {
          houseAddress: payment.invoice.house.fullAddress,
          monthsCount: batchPayments.length,
          amount: totalAmount,
        },
        request,
      });

      return NextResponse.json({
        success: true,
        message: `Pembayaran ${periodText} disetujui! Tagihan LUNAS & otomatis masuk Buku Kas.`,
      });
    } else {
      const reason =
        parsed.data.rejectionReason?.trim() ||
        "Bukti transfer kurang jelas / belum masuk mutasi rekening.";

      await prisma.$transaction(async (tx) => {
        for (const bp of batchPayments) {
          await tx.duesPayment.update({
            where: { id: bp.id },
            data: {
              verificationStatus: "rejected",
              verifiedById: session.id,
              verifiedAt: now,
              rejectionReason: reason,
            },
          });

          await tx.duesInvoice.update({
            where: { id: bp.invoiceId },
            data: { status: "ditolak" },
          });
        }

        await tx.notification.create({
          data: {
            userId: payment.submittedById,
            title: `Bukti Bayar ${periodText} Perlu Diperbaiki`,
            body: `Alasan: ${reason}. Silakan unggah ulang bukti transfer yang benar.`,
            type: "iuran",
            actionUrl: "/iuran",
          },
        });
      });

      await recordAuditLog({
        userId: session.id,
        action: "REJECT_DUES_PAYMENT",
        entityType: "dues_payment",
        entityId: payment.id,
        metadata: { reason, monthsCount: batchPayments.length },
        request,
      });

      return NextResponse.json({
        success: true,
        message: "Bukti pembayaran ditolak dan pemberitahuan dikirim ke warga.",
      });
    }
  } catch (error) {
    console.error("[API /dues/payments/verify POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal memverifikasi pembayaran." },
      { status: 500 }
    );
  }
}
