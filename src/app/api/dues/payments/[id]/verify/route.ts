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

/**
 * POST /api/dues/payments/[id]/verify
 * Bendahara / Ketua RT menyetujui atau menolak bukti transfer warga.
 * Jika disetujui: tagihan LUNAS + otomatis tercatat ke Buku Kas RT 27!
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

    const now = new Date();
    const periodText = `${getNamaBulanID(payment.invoice.periodMonth)} ${payment.invoice.periodYear}`;

    if (parsed.data.decision === "approved") {
      const isOnTime = payment.createdAt <= payment.invoice.dueDate;

      await prisma.$transaction(async (tx) => {
        await tx.duesPayment.update({
          where: { id: payment.id },
          data: {
            verificationStatus: "approved",
            verifiedById: session.id,
            verifiedAt: now,
          },
        });

        await tx.duesInvoice.update({
          where: { id: payment.invoiceId },
          data: {
            status: "lunas",
            paidAt: now,
            isOnTime,
          },
        });

        await tx.cashLedger.create({
          data: {
            transactionDate: now,
            type: "pemasukan",
            category: "Iuran Bulanan",
            description: `Iuran ${periodText} — ${payment.invoice.house.fullAddress} (${payment.paymentMethod.toUpperCase()})`,
            amount: payment.amountPaid,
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
          amount: payment.amountPaid,
        },
        request,
      });

      return NextResponse.json({
        success: true,
        message: "Pembayaran disetujui! Tagihan LUNAS & otomatis masuk Buku Kas.",
      });
    } else {
      const reason =
        parsed.data.rejectionReason?.trim() ||
        "Bukti transfer kurang jelas / belum masuk mutasi rekening.";

      await prisma.$transaction(async (tx) => {
        await tx.duesPayment.update({
          where: { id: payment.id },
          data: {
            verificationStatus: "rejected",
            verifiedById: session.id,
            verifiedAt: now,
            rejectionReason: reason,
          },
        });

        await tx.duesInvoice.update({
          where: { id: payment.invoiceId },
          data: { status: "ditolak" },
        });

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
        metadata: { reason },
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
