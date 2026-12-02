import { NextResponse } from "next/server";
import { z } from "zod";
import { CashType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canManageDues, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createCashSchema = z.object({
  transactionDate: z.string().min(4),
  type: z.enum(["pemasukan", "pengeluaran"]),
  category: z.string().min(2, "Kategori wajib diisi").max(80),
  description: z.string().min(3, "Keterangan minimal 3 karakter").max(500),
  amount: z.number().int().positive("Nominal harus lebih dari 0"),
  receiptImageUrl: z.string().max(255).nullable().optional(),
});

const patchCashSchema = createCashSchema.extend({
  id: z.number().int().positive(),
});

/**
 * GET /api/cash
 * Laporan kas RT 27 transparan lengkap dengan kolom Debet, Kredit, dan Saldo Berjalan.
 */
export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const yearParam = searchParams.get("year");
  const monthParam = searchParams.get("month");
  const typeParam = searchParams.get("type");

  const where: Prisma.CashLedgerWhereInput = {};

  if (yearParam && yearParam !== "all") {
    const year = Number(yearParam);
    if (monthParam && monthParam !== "all") {
      const month = Number(monthParam);
      where.transactionDate = {
        gte: new Date(year, month - 1, 1),
        lt: new Date(year, month, 1),
      };
    } else {
      where.transactionDate = {
        gte: new Date(year, 0, 1),
        lt: new Date(year + 1, 0, 1),
      };
    }
  }

  if (typeParam && (typeParam === "pemasukan" || typeParam === "pengeluaran")) {
    where.type = typeParam as CashType;
  }

  const [entriesAsc, totalAllIn, totalAllOut, filteredIn, filteredOut] =
    await Promise.all([
      prisma.cashLedger.findMany({
        where,
        orderBy: [{ transactionDate: "asc" }, { id: "asc" }],
        take: 200,
        include: {
          createdBy: { select: { fullName: true } },
        },
      }),
      prisma.cashLedger.aggregate({
        where: { type: "pemasukan" },
        _sum: { amount: true },
      }),
      prisma.cashLedger.aggregate({
        where: { type: "pengeluaran" },
        _sum: { amount: true },
      }),
      prisma.cashLedger.aggregate({
        where: { ...where, type: "pemasukan" },
        _sum: { amount: true },
      }),
      prisma.cashLedger.aggregate({
        where: { ...where, type: "pengeluaran" },
        _sum: { amount: true },
      }),
    ]);

  // Hitung saldo berjalan secara kronologis (Debet menambah, Kredit mengurangi)
  let running = 0;
  const withRunning = entriesAsc.map((e) => {
    running += e.type === "pemasukan" ? e.amount : -e.amount;
    return {
      id: e.id,
      transactionDate: e.transactionDate.toISOString(),
      type: e.type,
      category: e.category,
      description: e.description,
      amount: e.amount,
      runningBalance: running,
      receiptImageUrl: e.receiptImageUrl,
      isAutoFromDues: e.referencePaymentId !== null,
      createdByName: e.createdBy.fullName,
    };
  });

  // Tampilkan terbaru di atas namun dengan nilai saldo berjalan yang tetap akurat
  const entriesDesc = [...withRunning].reverse();

  const overallBalance =
    (totalAllIn._sum.amount ?? 0) - (totalAllOut._sum.amount ?? 0);
  const periodIncome = filteredIn._sum.amount ?? 0;
  const periodExpense = filteredOut._sum.amount ?? 0;

  return NextResponse.json({
    summary: {
      overallBalance,
      overallIncome: totalAllIn._sum.amount ?? 0,
      overallExpense: totalAllOut._sum.amount ?? 0,
      periodIncome,
      periodExpense,
      periodNet: periodIncome - periodExpense,
    },
    entries: entriesDesc,
  });
}

/** POST /api/cash — Bendahara / Ketua RT mencatat Debet (Masuk) atau Kredit (Biaya) */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageDues(session.role)) {
    return NextResponse.json(
      { error: "Hanya Bendahara atau Ketua RT yang dapat mencatat transaksi kas." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createCashSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data transaksi kas tidak valid." },
        { status: 400 }
      );
    }

    const created = await prisma.cashLedger.create({
      data: {
        transactionDate: new Date(parsed.data.transactionDate),
        type: parsed.data.type,
        category: parsed.data.category.trim(),
        description: parsed.data.description.trim(),
        amount: parsed.data.amount,
        receiptImageUrl: parsed.data.receiptImageUrl ?? null,
        createdById: session.id,
      },
      include: { createdBy: { select: { fullName: true } } },
    });

    await recordAuditLog({
      userId: session.id,
      action:
        parsed.data.type === "pemasukan"
          ? "CREATE_CASH_DEBET"
          : "CREATE_CASH_KREDIT",
      entityType: "cash_ledger",
      entityId: created.id,
      metadata: { category: created.category, amount: created.amount },
      request,
    });

    return NextResponse.json({ entry: created }, { status: 201 });
  } catch (error) {
    console.error("[API /cash POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan transaksi kas." },
      { status: 500 }
    );
  }
}

/** PATCH /api/cash — Edit transaksi kas bila Bendahara salah ketik */
export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageDues(session.role)) {
    return NextResponse.json(
      { error: "Hanya Bendahara atau Ketua RT yang dapat mengubah transaksi kas." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = patchCashSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data perubahan tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.cashLedger.findUnique({
      where: { id: parsed.data.id },
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Transaksi kas tidak ditemukan." },
        { status: 404 }
      );
    }

    const updated = await prisma.cashLedger.update({
      where: { id: parsed.data.id },
      data: {
        transactionDate: new Date(parsed.data.transactionDate),
        type: parsed.data.type,
        category: parsed.data.category.trim(),
        description: parsed.data.description.trim(),
        amount: parsed.data.amount,
        receiptImageUrl:
          parsed.data.receiptImageUrl !== undefined
            ? parsed.data.receiptImageUrl
            : existing.receiptImageUrl,
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "UPDATE_CASH_ENTRY",
      entityType: "cash_ledger",
      entityId: updated.id,
      metadata: {
        oldAmount: existing.amount,
        newAmount: updated.amount,
        category: updated.category,
      },
      request,
    });

    return NextResponse.json({ entry: updated });
  } catch (error) {
    console.error("[API /cash PATCH] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui transaksi kas." },
      { status: 500 }
    );
  }
}

/** DELETE /api/cash?id=123 — Hapus transaksi kas yang salah input */
export async function DELETE(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageDues(session.role)) {
    return NextResponse.json(
      { error: "Hanya Bendahara atau Ketua RT yang dapat menghapus transaksi kas." },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID transaksi tidak valid." }, { status: 400 });
  }

  const existing = await prisma.cashLedger.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json(
      { error: "Transaksi kas tidak ditemukan." },
      { status: 404 }
    );
  }

  await prisma.cashLedger.delete({ where: { id } });

  await recordAuditLog({
    userId: session.id,
    action: "DELETE_CASH_ENTRY",
    entityType: "cash_ledger",
    entityId: id,
    metadata: {
      description: existing.description,
      amount: existing.amount,
      type: existing.type,
    },
    request,
  });

  return NextResponse.json({ success: true });
}
