import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  canApproveLetterRt,
  canApproveLetterRw,
  getSessionUser,
} from "@/lib/auth";
import { buildLetterNumber, LETTER_TYPE_SHORT } from "@/lib/pdf-letter";
import { recordAuditLog } from "@/lib/audit";

const approveSchema = z.object({
  decision: z.enum(["approve", "reject"]),
  rejectionReason: z.string().max(400).optional(),
});

/**
 * POST /api/letters/[id]/approve
 * Alur berjenjang:
 * 1. Status "diajukan" -> disetujui/ditolak oleh Ketua RT / Sekretaris (terbit Nomor Surat otomatis)
 * 2. Status "disetujui_rt" -> disetujui/ditolak oleh Admin RW (PDF resmi terbit lengkap RT+RW)
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { id } = await context.params;
  const letterId = Number(id);
  if (!Number.isInteger(letterId) || letterId <= 0) {
    return NextResponse.json({ error: "ID surat tidak valid." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = approveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Input keputusan tidak valid." }, { status: 400 });
    }

    const letter = await prisma.letterRequest.findUnique({
      where: { id: letterId },
      include: {
        resident: { select: { fullName: true } },
      },
    });

    if (!letter) {
      return NextResponse.json(
        { error: "Pengajuan surat tidak ditemukan." },
        { status: 404 }
      );
    }

    const now = new Date();
    const shortType = LETTER_TYPE_SHORT[letter.letterType] ?? "Surat Pengantar";

    // TAHAP 1: Persetujuan RT 27 (Ketua RT / Sekretaris)
    if (letter.status === "diajukan") {
      if (!canApproveLetterRt(session.role)) {
        return NextResponse.json(
          { error: "Tahap ini hanya dapat diproses oleh Ketua RT 27 atau Sekretaris." },
          { status: 403 }
        );
      }

      if (parsed.data.decision === "reject") {
        const reason =
          parsed.data.rejectionReason?.trim() ||
          "Data keperluan belum lengkap. Mohon ajukan kembali.";
        await prisma.$transaction([
          prisma.letterRequest.update({
            where: { id: letter.id },
            data: { status: "ditolak", rejectionReason: reason },
          }),
          prisma.notification.create({
            data: {
              userId: letter.requestedById,
              title: `${shortType} Ditolak RT 27`,
              body: `Alasan: ${reason}`,
              type: "surat",
              actionUrl: "/surat",
            },
          }),
        ]);

        await recordAuditLog({
          userId: session.id,
          action: "REJECT_LETTER_RT",
          entityType: "letter_request",
          entityId: letter.id,
          metadata: { reason },
          request,
        });

        return NextResponse.json({
          success: true,
          message: "Pengajuan surat ditolak dan warga telah diberitahu.",
        });
      }

      // Generate nomor surat otomatis tahun berjalan
      const rtSetting = await prisma.rtSetting.findFirst();
      const rtNum = rtSetting?.rtNumber ?? "27";
      const yearStart = new Date(now.getFullYear(), 0, 1);
      const countThisYear = await prisma.letterRequest.count({
        where: {
          letterNumber: { not: null },
          rtApprovedAt: { gte: yearStart },
        },
      });
      const letterNumber = buildLetterNumber(countThisYear + 1, rtNum, now);

      await prisma.$transaction([
        prisma.letterRequest.update({
          where: { id: letter.id },
          data: {
            status: "disetujui_rt",
            letterNumber,
            rtApprovedById: session.id,
            rtApprovedAt: now,
          },
        }),
        prisma.notification.create({
          data: {
            userId: letter.requestedById,
            title: `${shortType} Disetujui RT 27`,
            body: `Nomor surat ${letterNumber} diterbitkan dan diteruskan ke Admin RW untuk pengesahan akhir.`,
            type: "surat",
            actionUrl: "/surat",
          },
        }),
      ]);

      await recordAuditLog({
        userId: session.id,
        action: "APPROVE_LETTER_RT",
        entityType: "letter_request",
        entityId: letter.id,
        metadata: { letterNumber },
        request,
      });

      return NextResponse.json({
        success: true,
        letterNumber,
        message: `Surat disetujui RT 27 dengan Nomor ${letterNumber} dan diteruskan ke RW!`,
      });
    }

    // TAHAP 2: Persetujuan Admin RW
    if (letter.status === "disetujui_rt") {
      if (!canApproveLetterRw(session.role)) {
        return NextResponse.json(
          { error: "Tahap pengesahan akhir hanya dapat diproses oleh Admin RW." },
          { status: 403 }
        );
      }

      if (parsed.data.decision === "reject") {
        const reason =
          parsed.data.rejectionReason?.trim() ||
          "Perlu klarifikasi ulang oleh pengurus RT 27.";
        await prisma.$transaction([
          prisma.letterRequest.update({
            where: { id: letter.id },
            data: { status: "ditolak", rejectionReason: reason },
          }),
          prisma.notification.create({
            data: {
              userId: letter.requestedById,
              title: `${shortType} Ditolak RW`,
              body: `Alasan: ${reason}`,
              type: "surat",
              actionUrl: "/surat",
            },
          }),
        ]);

        await recordAuditLog({
          userId: session.id,
          action: "REJECT_LETTER_RW",
          entityType: "letter_request",
          entityId: letter.id,
          metadata: { reason },
          request,
        });

        return NextResponse.json({
          success: true,
          message: "Surat ditolak di tahap RW.",
        });
      }

      await prisma.$transaction([
        prisma.letterRequest.update({
          where: { id: letter.id },
          data: {
            status: "disetujui_rw",
            rwApprovedById: session.id,
            rwApprovedAt: now,
          },
        }),
        prisma.notification.create({
          data: {
            userId: letter.requestedById,
            title: `${shortType} Siap Diunduh (PDF)!`,
            body: `Surat nomor ${letter.letterNumber} telah disetujui RT 27 & RW. Silakan unduh PDF resmi di menu Surat.`,
            type: "surat",
            actionUrl: "/surat",
          },
        }),
      ]);

      await recordAuditLog({
        userId: session.id,
        action: "APPROVE_LETTER_RW",
        entityType: "letter_request",
        entityId: letter.id,
        metadata: { letterNumber: letter.letterNumber },
        request,
      });

      return NextResponse.json({
        success: true,
        message: "Surat resmi disetujui RW! PDF siap diunduh oleh warga.",
      });
    }

    return NextResponse.json(
      { error: "Surat ini sudah selesai diproses." },
      { status: 400 }
    );
  } catch (error) {
    console.error("[API /letters/approve POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal memproses persetujuan surat." },
      { status: 500 }
    );
  }
}
