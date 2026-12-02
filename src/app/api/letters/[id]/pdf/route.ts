import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { decryptSensitive } from "@/lib/crypto";
import { generateOfficialLetterPdf } from "@/lib/pdf-letter";
import { recordAuditLog } from "@/lib/audit";

/**
 * GET /api/letters/[id]/pdf
 * Menghasilkan & mengunduh PDF Surat Pengantar Resmi RT 27 / RW 07 Perumahan Shojiland
 * lengkap dengan Nomor Surat otomatis, Stempel Digital, dan QR Code Verifikasi.
 */
export async function GET(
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

  const letter = await prisma.letterRequest.findUnique({
    where: { id: letterId },
    include: {
      resident: {
        include: {
          household: { include: { house: true } },
        },
      },
    },
  });

  if (!letter) {
    return NextResponse.json({ error: "Surat tidak ditemukan." }, { status: 404 });
  }

  const isStaff = session.role !== "warga";
  const isOwnFamily =
    session.houseId !== null &&
    session.houseId === letter.resident.household.houseId;

  if (!isStaff && !isOwnFamily) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin mengunduh surat ini." },
      { status: 403 }
    );
  }

  if (
    letter.status !== "disetujui_rw" &&
    letter.status !== "disetujui_rt"
  ) {
    return NextResponse.json(
      { error: "PDF hanya dapat dicetak setelah surat disetujui minimal oleh RT 27." },
      { status: 400 }
    );
  }

  const rtSetting = await prisma.rtSetting.findFirst();
  const baseUrl =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    new URL(request.url).origin;
  const verifyUrl = `${baseUrl}/verifikasi-surat/${letter.verificationCode}`;

  const plainNik = decryptSensitive(letter.resident.nikEncrypted);

  const pdfBytes = await generateOfficialLetterPdf({
    letterNumber: letter.letterNumber ?? `DRAFT-${letter.id}`,
    verificationCode: letter.verificationCode,
    letterType: letter.letterType,
    purpose: letter.purpose,
    rtApprovedAt: letter.rtApprovedAt,
    rwApprovedAt: letter.rwApprovedAt,
    resident: {
      fullName: letter.resident.fullName,
      nik: plainNik,
      birthPlace: letter.resident.birthPlace,
      birthDate: letter.resident.birthDate,
      gender: letter.resident.gender,
      religion: letter.resident.religion,
      maritalStatus: letter.resident.maritalStatus,
      occupation: letter.resident.occupation,
      fullAddress: letter.resident.household.house.fullAddress,
    },
    rtSetting: {
      rtNumber: rtSetting?.rtNumber ?? "27",
      rwNumber: rtSetting?.rwNumber ?? "06",
      housingName: rtSetting?.housingName ?? "Perumahan Shojiland",
      kelurahan: rtSetting?.kelurahan ?? "Karangtanjung",
      kecamatan: rtSetting?.kecamatan ?? "Candi",
      city: rtSetting?.city ?? "Kabupaten Sidoarjo",
      rtHeadName: rtSetting?.rtHeadName ?? "Bpk. Hendra Wijaya",
      rwHeadName: rtSetting?.rwHeadName ?? "Bpk. Bambang Sutrisno",
    },
    verifyUrl,
  });

  await recordAuditLog({
    userId: session.id,
    action: "DOWNLOAD_LETTER_PDF",
    entityType: "letter_request",
    entityId: letter.id,
    metadata: { letterNumber: letter.letterNumber },
    request,
  });

  const safeFilename = (letter.letterNumber ?? `surat-${letter.id}`).replace(
    /[^a-zA-Z0-9_-]/g,
    "-"
  );

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeFilename}.pdf"`,
    },
  });
}
