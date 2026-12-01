import fs from "fs";
import path from "path";
import QRCode from "qrcode";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import type { LetterType } from "@prisma/client";

export const LETTER_TYPE_LABELS: Record<LetterType, string> = {
  domisili: "SURAT KETERANGAN DOMISILI",
  sktm: "SURAT KETERANGAN TIDAK MAMPU (SKTM)",
  pengantar_ktp_kk: "SURAT PENGANTAR KTP / KARTU KELUARGA",
  pengantar_nikah: "SURAT PENGANTAR NIKAH",
  keterangan_usaha: "SURAT KETERANGAN USAHA (SKU)",
  lainnya: "SURAT PENGANTAR RT / RW",
};

export const LETTER_TYPE_SHORT: Record<LetterType, string> = {
  domisili: "Surat Domisili",
  sktm: "SKTM",
  pengantar_ktp_kk: "Pengantar KTP / KK",
  pengantar_nikah: "Pengantar Nikah",
  keterangan_usaha: "Keterangan Usaha",
  lainnya: "Surat Pengantar Lainnya",
};

const ROMAN_MONTHS = [
  "I",
  "II",
  "III",
  "IV",
  "V",
  "VI",
  "VII",
  "VIII",
  "IX",
  "X",
  "XI",
  "XII",
];

/** Format nomor surat otomatis: "001/RT27-SHJ/XII/2026" */
export function buildLetterNumber(
  sequence: number,
  rtNumber: string,
  date = new Date()
): string {
  const seq = String(sequence).padStart(3, "0");
  const roman = ROMAN_MONTHS[date.getMonth()] ?? "I";
  return `${seq}/RT${rtNumber}-SHJ/${roman}/${date.getFullYear()}`;
}

function safeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, " ").trim();
}

function formatDateIdAscii(date: Date | null): string {
  if (!date) return "-";
  const months = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

/** Membungkus teks panjang menjadi beberapa baris agar rapi di halaman A4 */
function wrapText(text: string, maxChars: number): string[] {
  const words = safeAscii(text).split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = (current + " " + w).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}

export interface LetterPdfInput {
  letterNumber: string;
  verificationCode: string;
  letterType: LetterType;
  purpose: string;
  rtApprovedAt: Date | null;
  rwApprovedAt: Date | null;
  resident: {
    fullName: string;
    nik: string;
    birthPlace: string | null;
    birthDate: Date | null;
    gender: "L" | "P";
    religion: string | null;
    maritalStatus: string | null;
    occupation: string | null;
    fullAddress: string;
  };
  rtSetting: {
    rtNumber: string;
    rwNumber: string;
    housingName: string;
    kelurahan: string;
    kecamatan: string;
    city: string;
    rtHeadName: string;
    rwHeadName: string;
  };
  verifyUrl: string;
}

/**
 * Menghasilkan file PDF resmi Surat Pengantar RT 27 / RW 07 Perumahan Shojiland
 * lengkap dengan kop surat logo Shojiland, stempel digital, tanda tangan pengesahan,
 * dan QR Code verifikasi keaslian surat.
 */
export async function generateOfficialLetterPdf(
  input: LetterPdfInput
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 52;
  const page = pdfDoc.addPage([pageWidth, pageHeight]);

  const shojiRed = rgb(0.808, 0.122, 0.149);
  const ink = rgb(0.11, 0.1, 0.09);
  const muted = rgb(0.35, 0.32, 0.29);

  // 1. Watermark halus kamon Shojiland di tengah halaman
  const crestPath = path.join(
    process.cwd(),
    "public",
    "images",
    "brand",
    "shojiland-crest.png"
  );
  let crestImg = null;
  if (fs.existsSync(crestPath)) {
    crestImg = await pdfDoc.embedPng(fs.readFileSync(crestPath));
    page.drawImage(crestImg, {
      x: pageWidth / 2 - 120,
      y: pageHeight / 2 - 120,
      width: 240,
      height: 240,
      opacity: 0.055,
    });
  }

  // 2. KOP SURAT RESMI RT 27 / RW 07 PERUMAHAN SHOJILAND
  let y = pageHeight - 54;
  if (crestImg) {
    page.drawImage(crestImg, {
      x: margin,
      y: y - 48,
      width: 56,
      height: 56,
    });
  }

  const centerText = (
    text: string,
    yPos: number,
    size: number,
    font = fontBold,
    color = ink
  ) => {
    const clean = safeAscii(text);
    const w = font.widthOfTextAtSize(clean, size);
    page.drawText(clean, {
      x: (pageWidth - w) / 2 + (crestImg ? 18 : 0),
      y: yPos,
      size,
      font,
      color,
    });
  };

  centerText(
    `RUKUN TETANGGA ${input.rtSetting.rtNumber} / RUKUN WARGA ${input.rtSetting.rwNumber}`,
    y - 4,
    13,
    fontBold,
    shojiRed
  );
  centerText(
    input.rtSetting.housingName.toUpperCase(),
    y - 22,
    15,
    fontBold,
    ink
  );
  centerText(
    `Kelurahan ${input.rtSetting.kelurahan}, Kecamatan ${input.rtSetting.kecamatan}, ${input.rtSetting.city}`,
    y - 38,
    9.5,
    fontRegular,
    muted
  );

  y -= 58;
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 2.2,
    color: shojiRed,
  });
  page.drawLine({
    start: { x: margin, y: y - 3.5 },
    end: { x: pageWidth - margin, y: y - 3.5 },
    thickness: 0.8,
    color: ink,
  });

  // 3. Judul Surat & Nomor Surat Otomatis
  y -= 32;
  const title = LETTER_TYPE_LABELS[input.letterType] ?? "SURAT PENGANTAR";
  const titleW = fontBold.widthOfTextAtSize(title, 13);
  page.drawText(title, {
    x: (pageWidth - titleW) / 2,
    y,
    size: 13,
    font: fontBold,
    color: ink,
  });
  page.drawLine({
    start: { x: (pageWidth - titleW) / 2, y: y - 3 },
    end: { x: (pageWidth + titleW) / 2, y: y - 3 },
    thickness: 1,
    color: ink,
  });

  y -= 18;
  const numLine = `Nomor: ${input.letterNumber}`;
  const numW = fontBold.widthOfTextAtSize(numLine, 10.5);
  page.drawText(numLine, {
    x: (pageWidth - numW) / 2,
    y,
    size: 10.5,
    font: fontBold,
    color: muted,
  });

  // 4. Paragraf Pembuka
  y -= 34;
  const intro = `Yang bertanda tangan di bawah ini, Ketua RT ${input.rtSetting.rtNumber} / RW ${input.rtSetting.rwNumber} ${input.rtSetting.housingName}, Kelurahan ${input.rtSetting.kelurahan}, Kecamatan ${input.rtSetting.kecamatan}, ${input.rtSetting.city}, menerangkan dengan sebenarnya bahwa:`;
  for (const line of wrapText(intro, 84)) {
    page.drawText(line, { x: margin, y, size: 10.5, font: fontRegular, color: ink });
    y -= 16;
  }

  // 5. Tabel Biodata Warga
  y -= 10;
  const ttl = `${input.resident.birthPlace ?? "Sidoarjo"}, ${formatDateIdAscii(
    input.resident.birthDate
  )}`;
  const rows: Array<[string, string]> = [
    ["Nama Lengkap", input.resident.fullName],
    ["NIK", input.resident.nik],
    ["Tempat / Tgl Lahir", ttl],
    ["Jenis Kelamin", input.resident.gender === "L" ? "Laki-laki" : "Perempuan"],
    ["Agama", input.resident.religion ?? "-"],
    ["Status Perkawinan", input.resident.maritalStatus ?? "-"],
    ["Pekerjaan", input.resident.occupation ?? "-"],
    [
      "Alamat",
      `${input.resident.fullAddress}, RT ${input.rtSetting.rtNumber} / RW ${input.rtSetting.rwNumber} ${input.rtSetting.housingName}`,
    ],
  ];

  for (const [label, val] of rows) {
    page.drawText(label, {
      x: margin + 14,
      y,
      size: 10.5,
      font: fontRegular,
      color: muted,
    });
    page.drawText(":", {
      x: margin + 142,
      y,
      size: 10.5,
      font: fontBold,
      color: ink,
    });
    const valLines = wrapText(val, 52);
    for (const vl of valLines) {
      page.drawText(vl, {
        x: margin + 154,
        y,
        size: 10.5,
        font: fontBold,
        color: ink,
      });
      y -= 16;
    }
    y -= 3;
  }

  // 6. Keterangan Keperluan
  y -= 10;
  const purposeIntro =
    "Orang tersebut di atas benar-benar merupakan warga kami yang berdomisili di lingkungan RT 27 Perumahan Shojiland. Surat pengantar ini diberikan untuk keperluan:";
  for (const line of wrapText(purposeIntro, 84)) {
    page.drawText(line, { x: margin, y, size: 10.5, font: fontRegular, color: ink });
    y -= 16;
  }

  y -= 6;
  const purposeLines = wrapText(input.purpose, 76);
  const boxHeight = Math.max(36, purposeLines.length * 16 + 18);
  page.drawRectangle({
    x: margin,
    y: y - boxHeight + 12,
    width: pageWidth - margin * 2,
    height: boxHeight,
    color: rgb(1, 0.97, 0.96),
    borderColor: rgb(0.92, 0.8, 0.78),
    borderWidth: 1,
  });
  let py = y - 4;
  for (const pl of purposeLines) {
    page.drawText(pl, {
      x: margin + 12,
      y: py,
      size: 10.5,
      font: fontBold,
      color: ink,
    });
    py -= 16;
  }
  y -= boxHeight + 12;

  const closing =
    "Demikian surat pengantar ini kami buat dengan sebenarnya agar dapat dipergunakan sebagaimana mestinya.";
  for (const line of wrapText(closing, 84)) {
    page.drawText(line, { x: margin, y, size: 10.5, font: fontRegular, color: ink });
    y -= 16;
  }

  // 7. Blok Tanda Tangan Digital & Stempel RT 27 + RW 07
  y -= 20;
  const issueDateStr = `${input.rtSetting.city}, ${formatDateIdAscii(
    input.rwApprovedAt ?? input.rtApprovedAt ?? new Date()
  )}`;
  page.drawText(safeAscii(issueDateStr), {
    x: pageWidth - margin - 210,
    y,
    size: 10,
    font: fontRegular,
    color: ink,
  });

  y -= 20;
  // Kolom Kiri: Mengetahui Ketua RW
  page.drawText("Mengetahui,", {
    x: margin + 10,
    y,
    size: 9.5,
    font: fontRegular,
    color: muted,
  });
  page.drawText(`Ketua RW ${input.rtSetting.rwNumber}`, {
    x: margin + 10,
    y: y - 14,
    size: 10,
    font: fontBold,
    color: ink,
  });

  // Stempel digital RW jika sudah disetujui RW
  if (input.rwApprovedAt) {
    page.drawCircle({
      x: margin + 62,
      y: y - 44,
      size: 22,
      borderColor: rgb(0.11, 0.35, 0.72),
      borderWidth: 1.5,
      opacity: 0.75,
    });
    page.drawText("TERVERIFIKASI", {
      x: margin + 32,
      y: y - 42,
      size: 6.5,
      font: fontBold,
      color: rgb(0.11, 0.35, 0.72),
    });
    page.drawText(`RW ${input.rtSetting.rwNumber} DIGITAL`, {
      x: margin + 39,
      y: y - 51,
      size: 6,
      font: fontBold,
      color: rgb(0.11, 0.35, 0.72),
    });
  }

  page.drawText(safeAscii(input.rtSetting.rwHeadName), {
    x: margin + 10,
    y: y - 82,
    size: 10,
    font: fontBold,
    color: ink,
  });

  // Kolom Kanan: Ketua RT 27
  const rightX = pageWidth - margin - 210;
  page.drawText("Hormat Kami,", {
    x: rightX,
    y,
    size: 9.5,
    font: fontRegular,
    color: muted,
  });
  page.drawText(
    `Ketua RT ${input.rtSetting.rtNumber} ${input.rtSetting.housingName}`,
    {
      x: rightX,
      y: y - 14,
      size: 10,
      font: fontBold,
      color: ink,
    }
  );

  // Stempel digital RT 27
  if (input.rtApprovedAt) {
    page.drawCircle({
      x: rightX + 54,
      y: y - 44,
      size: 22,
      borderColor: shojiRed,
      borderWidth: 1.5,
      opacity: 0.8,
    });
    page.drawText("TERVERIFIKASI", {
      x: rightX + 24,
      y: y - 42,
      size: 6.5,
      font: fontBold,
      color: shojiRed,
    });
    page.drawText(`RT ${input.rtSetting.rtNumber} SHOJILAND`, {
      x: rightX + 26,
      y: y - 51,
      size: 6,
      font: fontBold,
      color: shojiRed,
    });
  }

  page.drawText(safeAscii(input.rtSetting.rtHeadName), {
    x: rightX,
    y: y - 82,
    size: 10,
    font: fontBold,
    color: ink,
  });

  // 8. QR Code Verifikasi Keaslian Surat di bagian bawah
  const qrBuffer = await QRCode.toBuffer(input.verifyUrl, {
    type: "png",
    width: 140,
    margin: 1,
    color: { dark: "#1E1B18", light: "#FFFFFF" },
  });
  const qrImg = await pdfDoc.embedPng(qrBuffer);

  const footerY = 48;
  page.drawLine({
    start: { x: margin, y: footerY + 72 },
    end: { x: pageWidth - margin, y: footerY + 72 },
    thickness: 0.6,
    color: rgb(0.86, 0.82, 0.79),
  });
  page.drawImage(qrImg, {
    x: margin,
    y: footerY,
    width: 64,
    height: 64,
  });

  page.drawText("VERIFIKASI KEASLIAN SURAT DIGITAL", {
    x: margin + 76,
    y: footerY + 48,
    size: 8.5,
    font: fontBold,
    color: shojiRed,
  });
  page.drawText(
    "Pindai QR Code di samping untuk memastikan keaslian surat pengantar ini.",
    {
      x: margin + 76,
      y: footerY + 34,
      size: 8,
      font: fontRegular,
      color: muted,
    }
  );
  page.drawText(`Kode Verifikasi: ${input.verificationCode}`, {
    x: margin + 76,
    y: footerY + 20,
    size: 7.5,
    font: fontItalic,
    color: muted,
  });
  page.drawText(safeAscii(input.verifyUrl), {
    x: margin + 76,
    y: footerY + 8,
    size: 7.5,
    font: fontRegular,
    color: rgb(0.11, 0.35, 0.72),
  });

  return pdfDoc.save();
}
