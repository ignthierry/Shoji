import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { LetterStatus, LetterType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canApproveLetterRt, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createLetterSchema = z.object({
  residentId: z.number().int().positive("Pilih nama warga terlebih dahulu"),
  letterType: z.enum([
    "domisili",
    "sktm",
    "pengantar_ktp_kk",
    "pengantar_nikah",
    "keterangan_usaha",
    "lainnya",
  ]),
  purpose: z
    .string()
    .min(5, "Tuliskan keperluan surat minimal 5 karakter")
    .max(500),
});

/** GET /api/letters — Daftar pengajuan surat */
export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status")?.trim() || "semua";
  const isStaff = session.role !== "warga";

  const where: Prisma.LetterRequestWhereInput = {};
  if (!isStaff) {
    if (session.houseId) {
      where.resident = { household: { houseId: session.houseId } };
    } else {
      where.requestedById = session.id;
    }
  }

  if (
    status !== "semua" &&
    ["diajukan", "disetujui_rt", "disetujui_rw", "ditolak"].includes(status)
  ) {
    where.status = status as LetterStatus;
  }

  const letters = await prisma.letterRequest.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    take: 80,
    include: {
      resident: {
        select: {
          id: true,
          fullName: true,
          nikMasked: true,
          household: {
            select: {
              house: { select: { fullAddress: true } },
            },
          },
        },
      },
      requestedBy: { select: { fullName: true } },
      rtApprovedBy: { select: { fullName: true } },
      rwApprovedBy: { select: { fullName: true } },
    },
  });

  return NextResponse.json({
    letters: letters.map((l) => ({
      id: l.id,
      letterNumber: l.letterNumber,
      verificationCode: l.verificationCode,
      letterType: l.letterType,
      purpose: l.purpose,
      status: l.status,
      rejectionReason: l.rejectionReason,
      residentId: l.resident.id,
      residentName: l.resident.fullName,
      residentNikMasked: l.resident.nikMasked,
      houseAddress: l.resident.household.house.fullAddress,
      requestedByName: l.requestedBy.fullName,
      rtApprovedByName: l.rtApprovedBy?.fullName ?? null,
      rtApprovedAt: l.rtApprovedAt ? l.rtApprovedAt.toISOString() : null,
      rwApprovedByName: l.rwApprovedBy?.fullName ?? null,
      rwApprovedAt: l.rwApprovedAt ? l.rwApprovedAt.toISOString() : null,
      createdAt: l.createdAt.toISOString(),
    })),
  });
}

/** POST /api/letters — Ajukan surat pengantar baru */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createLetterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pengajuan surat tidak valid." },
        { status: 400 }
      );
    }

    const resident = await prisma.resident.findUnique({
      where: { id: parsed.data.residentId },
      include: { household: { include: { house: true } } },
    });

    if (!resident) {
      return NextResponse.json(
        { error: "Data warga tidak ditemukan." },
        { status: 404 }
      );
    }

    const isRtHelper = canApproveLetterRt(session.role);
    const isOwnFamily =
      session.houseId !== null && session.houseId === resident.household.houseId;

    if (!isRtHelper && !isOwnFamily) {
      return NextResponse.json(
        { error: "Anda hanya dapat mengajukan surat untuk anggota keluarga sendiri." },
        { status: 403 }
      );
    }

    const created = await prisma.letterRequest.create({
      data: {
        verificationCode: crypto.randomUUID(),
        residentId: resident.id,
        requestedById: session.id,
        letterType: parsed.data.letterType as LetterType,
        purpose: parsed.data.purpose.trim(),
        status: "diajukan",
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "CREATE_LETTER_REQUEST",
      entityType: "letter_request",
      entityId: created.id,
      metadata: {
        letterType: created.letterType,
        residentName: resident.fullName,
        houseAddress: resident.household.house.fullAddress,
      },
      request,
    });

    return NextResponse.json(
      {
        letter: created,
        message: "Pengajuan surat berhasil dikirim! Menunggu persetujuan RT 27.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /letters POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal mengirim pengajuan surat." },
      { status: 500 }
    );
  }
}
