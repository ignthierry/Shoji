import { NextResponse } from "next/server";
import { InvoiceStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

/**
 * GET /api/dues/invoices
 * Mengambil daftar tagihan bulanan (filter tahun, bulan, blok, status, pencarian)
 * beserta statistik kolektibilitas. Untuk warga biasa hanya mengembalikan rumah sendiri.
 */
export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const now = new Date();
  const { searchParams } = new URL(request.url);
  const year = Number(searchParams.get("year") ?? now.getFullYear());
  const month = Number(searchParams.get("month") ?? now.getMonth() + 1);
  const blok = searchParams.get("blok")?.trim().toUpperCase() || "SEMUA";
  const status = searchParams.get("status")?.trim() || "semua";
  const q = searchParams.get("q")?.trim() || "";

  const isStaff = session.role !== "warga";

  const where: Prisma.DuesInvoiceWhereInput = {
    periodYear: year,
    periodMonth: month,
  };

  if (!isStaff) {
    if (!session.houseId) {
      return NextResponse.json({ invoices: [], summary: null });
    }
    where.houseId = session.houseId;
  } else {
    if (blok !== "SEMUA") {
      where.house = { blok };
    }
    if (
      status !== "semua" &&
      ["belum_bayar", "menunggu_verifikasi", "lunas", "ditolak"].includes(status)
    ) {
      where.status = status as InvoiceStatus;
    }
    if (q) {
      where.house = {
        ...(where.house as Prisma.HouseWhereInput),
        OR: [
          { fullAddress: { contains: q } },
          {
            households: {
              some: { headOfFamilyName: { contains: q } },
            },
          },
        ],
      };
    }
  }

  const [invoices, statusStats] = await Promise.all([
    prisma.duesInvoice.findMany({
      where,
      orderBy: [
        { house: { blok: "asc" } },
        { house: { noRumah: "asc" } },
      ],
      include: {
        house: {
          select: {
            id: true,
            blok: true,
            noRumah: true,
            fullAddress: true,
            occupancyStatus: true,
            households: {
              where: { isActive: true },
              take: 1,
              select: { headOfFamilyName: true },
            },
          },
        },
        items: true,
        payments: {
          orderBy: { createdAt: "desc" },
          take: 3,
          include: {
            submittedBy: { select: { fullName: true } },
            verifiedBy: { select: { fullName: true } },
          },
        },
      },
    }),
    prisma.duesInvoice.groupBy({
      by: ["status"],
      where: { periodYear: year, periodMonth: month },
      _count: { id: true },
      _sum: { totalAmount: true },
    }),
  ]);

  const counts: Record<string, number> = {};
  let totalExpected = 0;
  let totalCollected = 0;
  for (const s of statusStats) {
    counts[s.status] = s._count.id;
    const sum = s._sum.totalAmount ?? 0;
    totalExpected += sum;
    if (s.status === "lunas") totalCollected += sum;
  }

  const totalInvoices = Object.values(counts).reduce((a, b) => a + b, 0);

  return NextResponse.json({
    invoices: invoices.map((inv) => ({
      id: inv.id,
      houseId: inv.houseId,
      fullAddress: inv.house.fullAddress,
      blok: inv.house.blok,
      occupancyStatus: inv.house.occupancyStatus,
      headOfFamilyName: inv.house.households[0]?.headOfFamilyName ?? "Rumah Kosong",
      periodYear: inv.periodYear,
      periodMonth: inv.periodMonth,
      totalAmount: inv.totalAmount,
      status: inv.status,
      dueDate: inv.dueDate.toISOString(),
      paidAt: inv.paidAt ? inv.paidAt.toISOString() : null,
      isOnTime: inv.isOnTime,
      items: inv.items,
      payments: inv.payments.map((p) => ({
        id: p.id,
        paymentMethod: p.paymentMethod,
        amountPaid: p.amountPaid,
        proofImageUrl: p.proofImageUrl,
        notes: p.notes,
        verificationStatus: p.verificationStatus,
        rejectionReason: p.rejectionReason,
        submittedByName: p.submittedBy.fullName,
        verifiedByName: p.verifiedBy?.fullName ?? null,
        createdAt: p.createdAt.toISOString(),
      })),
    })),
    summary: {
      totalInvoices,
      lunasCount: counts["lunas"] ?? 0,
      menungguCount: counts["menunggu_verifikasi"] ?? 0,
      belumBayarCount: (counts["belum_bayar"] ?? 0) + (counts["ditolak"] ?? 0),
      totalExpected,
      totalCollected,
      collectionRate:
        totalInvoices > 0
          ? Math.round(((counts["lunas"] ?? 0) / totalInvoices) * 100)
          : 0,
    },
  });
}
