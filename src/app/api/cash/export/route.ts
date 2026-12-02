import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import ExcelJS from "exceljs";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getNamaBulanID } from "@/lib/format";

function rpAscii(amount: number): string {
  const formatted = new Intl.NumberFormat("id-ID").format(Math.abs(amount));
  return `${amount < 0 ? "-Rp " : "Rp "}${formatted}`;
}

function safeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, " ");
}

/**
 * GET /api/cash/export?format=pdf|xlsx&year=all|2026&month=all|12
 * Ekspor Laporan Kas Transparan RT 27 Perumahan Shojiland ke PDF atau Excel (.xlsx)
 */
export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") ?? "pdf").toLowerCase();
  const yearParam = searchParams.get("year") ?? "all";
  const monthParam = searchParams.get("month") ?? "all";

  const where: Prisma.CashLedgerWhereInput = {};
  let periodLabel = "Semua Periode";

  if (yearParam !== "all") {
    const year = Number(yearParam);
    if (monthParam !== "all") {
      const month = Number(monthParam);
      where.transactionDate = {
        gte: new Date(year, month - 1, 1),
        lt: new Date(year, month, 1),
      };
      periodLabel = `${getNamaBulanID(month)} ${year}`;
    } else {
      where.transactionDate = {
        gte: new Date(year, 0, 1),
        lt: new Date(year + 1, 0, 1),
      };
      periodLabel = `Tahun ${year}`;
    }
  }

  const [entries, rtSetting] = await Promise.all([
    prisma.cashLedger.findMany({
      where,
      orderBy: [{ transactionDate: "asc" }, { id: "asc" }],
      include: { createdBy: { select: { fullName: true } } },
    }),
    prisma.rtSetting.findFirst(),
  ]);

  const totalIncome = entries
    .filter((e) => e.type === "pemasukan")
    .reduce((sum, e) => sum + e.amount, 0);
  const totalExpense = entries
    .filter((e) => e.type === "pengeluaran")
    .reduce((sum, e) => sum + e.amount, 0);
  const netBalance = totalIncome - totalExpense;

  const rtTitle = `RT ${rtSetting?.rtNumber ?? "27"} / RW ${rtSetting?.rwNumber ?? "06"} ${rtSetting?.housingName ?? "Perumahan Shojiland"}`;
  const fileSlug = `laporan-kas-rt27-${periodLabel.toLowerCase().replace(/\s+/g, "-")}`;

  // ========================================================
  // EKSPOR EXCEL (.xlsx)
  // ========================================================
  if (format === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Aplikasi RT 27 Perumahan Shojiland";
    const sheet = workbook.addWorksheet("Laporan Kas RT 27");

    sheet.mergeCells("A1:F1");
    sheet.getCell("A1").value = `LAPORAN KAS TRANSPARAN — ${rtTitle.toUpperCase()}`;
    sheet.getCell("A1").font = { bold: true, size: 14, color: { argb: "FFCE1F26" } };

    sheet.mergeCells("A2:F2");
    sheet.getCell("A2").value = `Periode: ${periodLabel} | Dicetak: ${new Date().toLocaleDateString("id-ID")}`;
    sheet.getCell("A2").font = { italic: true, size: 10, color: { argb: "FF5C534B" } };

    sheet.addRow([]);
    const headerRow = sheet.addRow([
      "Tanggal",
      "Kategori",
      "Keterangan",
      "Debet / Masuk (Rp)",
      "Kredit / Keluar (Rp)",
      "Saldo Berjalan (Rp)",
      "Dicatat Oleh",
    ]);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFCE1F26" },
      };
      cell.alignment = { vertical: "middle", horizontal: "center" };
    });

    let running = 0;
    for (const e of entries) {
      const isDebet = e.type === "pemasukan";
      running += isDebet ? e.amount : -e.amount;
      const row = sheet.addRow([
        new Date(e.transactionDate).toLocaleDateString("id-ID"),
        e.category,
        e.description,
        isDebet ? e.amount : 0,
        !isDebet ? e.amount : 0,
        running,
        e.createdBy.fullName,
      ]);
      row.getCell(4).numFmt = "#,##0";
      row.getCell(5).numFmt = "#,##0";
      row.getCell(6).numFmt = "#,##0";
    }

    sheet.addRow([]);
    const rTotal = sheet.addRow([
      "",
      "",
      "TOTAL & SALDO AKHIR",
      totalIncome,
      totalExpense,
      netBalance,
      "",
    ]);
    [3, 4, 5, 6].forEach((idx) => {
      rTotal.getCell(idx).font = { bold: true };
      if (idx >= 4) rTotal.getCell(idx).numFmt = "#,##0";
    });

    sheet.columns = [
      { width: 14 },
      { width: 22 },
      { width: 42 },
      { width: 20 },
      { width: 20 },
      { width: 20 },
      { width: 24 },
    ];

    const buffer = await workbook.xlsx.writeBuffer();
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileSlug}.xlsx"`,
      },
    });
  }

  // ========================================================
  // EKSPOR PDF (pdf-lib dengan Logo Kamon Shojiland)
  // ========================================================
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  let crestImage = null;
  const crestPath = path.join(
    process.cwd(),
    "public",
    "images",
    "brand",
    "shojiland-crest.png"
  );
  if (fs.existsSync(crestPath)) {
    crestImage = await pdfDoc.embedPng(fs.readFileSync(crestPath));
  }

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 42;
  const shojiRed = rgb(0.808, 0.122, 0.149);
  const ink = rgb(0.118, 0.106, 0.094);
  const muted = rgb(0.36, 0.325, 0.294);

  let page = pdfDoc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - 46;

  // Header Kop Shojiland
  if (crestImage) {
    page.drawImage(crestImage, { x: margin, y: y - 36, width: 42, height: 42 });
  }
  const titleX = crestImage ? margin + 52 : margin;
  page.drawText("LAPORAN KAS TRANSPARAN", {
    x: titleX,
    y: y - 10,
    size: 16,
    font: fontBold,
    color: shojiRed,
  });
  page.drawText(safeAscii(rtTitle), {
    x: titleX,
    y: y - 26,
    size: 11,
    font: fontBold,
    color: ink,
  });
  page.drawText(
    safeAscii(
      `Periode: ${periodLabel}  |  Dicetak: ${new Date().toLocaleDateString("id-ID")}`
    ),
    { x: titleX, y: y - 40, size: 9, font: fontRegular, color: muted }
  );

  y -= 56;
  page.drawLine({
    start: { x: margin, y },
    end: { x: pageWidth - margin, y },
    thickness: 1.5,
    color: shojiRed,
  });

  // Ringkasan 3 Kolom
  y -= 24;
  page.drawRectangle({
    x: margin,
    y: y - 34,
    width: pageWidth - margin * 2,
    height: 46,
    color: rgb(1, 0.965, 0.955),
    borderColor: rgb(0.95, 0.84, 0.82),
    borderWidth: 1,
  });
  page.drawText("Total Pemasukan", {
    x: margin + 12,
    y: y - 6,
    size: 8.5,
    font: fontRegular,
    color: muted,
  });
  page.drawText(rpAscii(totalIncome), {
    x: margin + 12,
    y: y - 22,
    size: 11.5,
    font: fontBold,
    color: rgb(0.08, 0.5, 0.24),
  });

  page.drawText("Total Pengeluaran", {
    x: margin + 185,
    y: y - 6,
    size: 8.5,
    font: fontRegular,
    color: muted,
  });
  page.drawText(rpAscii(totalExpense), {
    x: margin + 185,
    y: y - 22,
    size: 11.5,
    font: fontBold,
    color: shojiRed,
  });

  page.drawText("Saldo Bersih Periode", {
    x: margin + 358,
    y: y - 6,
    size: 8.5,
    font: fontRegular,
    color: muted,
  });
  page.drawText(rpAscii(netBalance), {
    x: margin + 358,
    y: y - 22,
    size: 11.5,
    font: fontBold,
    color: ink,
  });

  // Tabel Header
  y -= 58;
  const drawTableHeader = () => {
    page.drawRectangle({
      x: margin,
      y: y - 6,
      width: pageWidth - margin * 2,
      height: 22,
      color: shojiRed,
    });
    page.drawText("Tanggal", {
      x: margin + 8,
      y: y + 1,
      size: 9,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText("Kategori", {
      x: margin + 78,
      y: y + 1,
      size: 9,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText("Keterangan", {
      x: margin + 178,
      y: y + 1,
      size: 9,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText("Nominal", {
      x: margin + 415,
      y: y + 1,
      size: 9,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    y -= 24;
  };

  drawTableHeader();

  for (const e of entries) {
    if (y < 90) {
      page = pdfDoc.addPage([pageWidth, pageHeight]);
      y = pageHeight - 50;
      drawTableHeader();
    }

    const dt = new Date(e.transactionDate).toLocaleDateString("id-ID");
    const descShort =
      e.description.length > 44
        ? `${e.description.slice(0, 41)}...`
        : e.description;
    const isOut = e.type === "pengeluaran";

    page.drawText(safeAscii(dt), {
      x: margin + 8,
      y,
      size: 8.5,
      font: fontRegular,
      color: ink,
    });
    page.drawText(safeAscii(e.category.slice(0, 18)), {
      x: margin + 78,
      y,
      size: 8.5,
      font: fontBold,
      color: ink,
    });
    page.drawText(safeAscii(descShort), {
      x: margin + 178,
      y,
      size: 8.5,
      font: fontRegular,
      color: muted,
    });
    page.drawText(isOut ? `-${rpAscii(e.amount)}` : `+${rpAscii(e.amount)}`, {
      x: margin + 415,
      y,
      size: 8.5,
      font: fontBold,
      color: isOut ? shojiRed : rgb(0.08, 0.5, 0.24),
    });

    y -= 6;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageWidth - margin, y },
      thickness: 0.4,
      color: rgb(0.9, 0.86, 0.83),
    });
    y -= 14;
  }

  // Blok tanda tangan di bagian bawah
  if (y < 110) {
    page = pdfDoc.addPage([pageWidth, pageHeight]);
    y = pageHeight - 80;
  }
  y -= 18;
  page.drawText("Mengetahui,", { x: margin + 20, y, size: 9, font: fontRegular, color: muted });
  page.drawText("Ketua RT 27 Perumahan Shojiland", {
    x: margin + 20,
    y: y - 13,
    size: 9.5,
    font: fontBold,
    color: ink,
  });
  page.drawText(safeAscii(rtSetting?.rtHeadName ?? "Ketua RT 27"), {
    x: margin + 20,
    y: y - 55,
    size: 9.5,
    font: fontBold,
    color: ink,
  });

  page.drawText("Disusun Oleh,", { x: margin + 320, y, size: 9, font: fontRegular, color: muted });
  page.drawText("Bendahara RT 27", {
    x: margin + 320,
    y: y - 13,
    size: 9.5,
    font: fontBold,
    color: ink,
  });
  page.drawText("Pengurus Keuangan RT 27", {
    x: margin + 320,
    y: y - 55,
    size: 9.5,
    font: fontBold,
    color: ink,
  });

  const pdfBytes = await pdfDoc.save();
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${fileSlug}.pdf"`,
    },
  });
}
