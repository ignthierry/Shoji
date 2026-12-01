import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { LETTER_TYPE_LABELS } from "@/lib/pdf-letter";

/**
 * GET /api/letters/verify?code=<uuid>
 * Endpoint publik (tanpa login) untuk memeriksa keaslian surat pengantar
 * melalui QR Code. Tidak menampilkan NIK mentah demi privasi warga.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code")?.trim();

  if (!code) {
    return NextResponse.json({ valid: false, error: "Kode verifikasi kosong." }, { status: 400 });
  }

  const [letter, rtSetting] = await Promise.all([
    prisma.letterRequest.findUnique({
      where: { verificationCode: code },
      include: {
        resident: {
          select: {
            fullName: true,
            nikMasked: true,
            household: { select: { house: { select: { fullAddress: true } } } },
          },
        },
        rtApprovedBy: { select: { fullName: true } },
        rwApprovedBy: { select: { fullName: true } },
      },
    }),
    prisma.rtSetting.findFirst(),
  ]);

  if (!letter) {
    return NextResponse.json({ valid: false, error: "Surat tidak ditemukan." }, { status: 404 });
  }

  return NextResponse.json({
    valid: letter.status === "disetujui_rw" || letter.status === "disetujui_rt",
    letter: {
      letterNumber: letter.letterNumber,
      letterTitle: LETTER_TYPE_LABELS[letter.letterType],
      status: letter.status,
      purpose: letter.purpose,
      residentName: letter.resident.fullName,
      residentNikMasked: letter.resident.nikMasked,
      houseAddress: letter.resident.household.house.fullAddress,
      rtApprovedAt: letter.rtApprovedAt,
      rwApprovedAt: letter.rwApprovedAt,
      rtHeadName: rtSetting?.rtHeadName ?? "Ketua RT 27",
      rwHeadName: rtSetting?.rwHeadName ?? "Ketua RW 07",
      housingName: rtSetting?.housingName ?? "Perumahan Shojiland",
    },
  });
}
