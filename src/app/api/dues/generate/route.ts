import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canManageDues, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const generateSchema = z.object({
  year: z.number().int().min(2024).max(2050),
  month: z.number().int().min(1).max(12),
});

/**
 * POST /api/dues/generate
 * Menerbitkan tagihan bulanan serentak untuk seluruh rumah yang belum memiliki
 * tagihan di periode (bulan/tahun) tersebut.
 */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageDues(session.role)) {
    return NextResponse.json(
      { error: "Hanya Bendahara atau Ketua RT yang dapat menerbitkan tagihan bulanan." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = generateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Bulan atau tahun tidak valid." },
        { status: 400 }
      );
    }

    const { year, month } = parsed.data;
    const dueDate = new Date(year, month - 1, 10);

    const [categories, houses, existing] = await Promise.all([
      prisma.duesCategory.findMany({ where: { isActive: true } }),
      prisma.house.findMany({ orderBy: [{ blok: "asc" }, { noRumah: "asc" }] }),
      prisma.duesInvoice.findMany({
        where: { periodYear: year, periodMonth: month },
        select: { houseId: true },
      }),
    ]);

    if (categories.length === 0) {
      return NextResponse.json(
        { error: "Belum ada kategori iuran aktif." },
        { status: 400 }
      );
    }

    const existingSet = new Set(existing.map((e) => e.houseId));
    const missingHouses = houses.filter((h) => !existingSet.has(h.id));

    if (missingHouses.length === 0) {
      return NextResponse.json({
        createdCount: 0,
        message: "Seluruh rumah sudah memiliki tagihan untuk periode ini.",
      });
    }

    function amountForHouse(
      cat: (typeof categories)[number],
      tier: string
    ): number {
      if (tier === "kontrak") return cat.amountKontrak;
      if (tier === "kos") return cat.amountKos;
      if (tier === "kosong") return cat.amountKosong;
      return cat.amountNormal;
    }

    // Hanya terbitkan tagihan untuk rumah dengan nominal > 0 (rumah ber-KK aktif)
    const billableHouses = missingHouses.filter(
      (h) =>
        categories.reduce((sum, c) => sum + amountForHouse(c, h.duesTier), 0) > 0
    );

    if (billableHouses.length === 0) {
      return NextResponse.json({
        createdCount: 0,
        message: "Seluruh KK aktif sudah memiliki tagihan untuk periode ini.",
      });
    }

    // Batch insert tagihan
    await prisma.duesInvoice.createMany({
      data: billableHouses.map((h) => ({
        houseId: h.id,
        periodYear: year,
        periodMonth: month,
        totalAmount: categories.reduce(
          (sum, c) => sum + amountForHouse(c, h.duesTier),
          0
        ),
        status: "belum_bayar",
        dueDate,
      })),
      skipDuplicates: true,
    });

    // Ambil tagihan yang baru dibuat lalu batch insert rincian itemnya
    const createdInvoices = await prisma.duesInvoice.findMany({
      where: {
        periodYear: year,
        periodMonth: month,
        houseId: { in: billableHouses.map((h) => h.id) },
      },
      include: { house: { select: { duesTier: true } } },
    });

    const itemRows = createdInvoices.flatMap((inv) =>
      categories.map((cat) => ({
        invoiceId: inv.id,
        categoryId: cat.id,
        categoryNameSnapshot: cat.name,
        amount: amountForHouse(cat, inv.house.duesTier),
      }))
    );

    for (let i = 0; i < itemRows.length; i += 300) {
      await prisma.duesInvoiceItem.createMany({
        data: itemRows.slice(i, i + 300),
      });
    }

    await recordAuditLog({
      userId: session.id,
      action: "GENERATE_MONTHLY_INVOICES",
      entityType: "dues_invoice",
      metadata: { year, month, createdCount: missingHouses.length },
      request,
    });

    return NextResponse.json({
      createdCount: missingHouses.length,
      message: `Berhasil menerbitkan ${missingHouses.length} tagihan baru.`,
    });
  } catch (error) {
    console.error("[API /dues/generate POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal menerbitkan tagihan bulanan." },
      { status: 500 }
    );
  }
}
