import React from "react";
import { redirect } from "next/navigation";
import { canManageDues, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { IuranClient } from "@/components/iuran/IuranClient";

export default async function IuranPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; status?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const resolvedParams = await searchParams;
  const initialTab = resolvedParams?.tab ?? null;
  const initialStatusFilter = resolvedParams?.status ?? null;

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const isStaff = user.role !== "warga";
  const canManage = canManageDues(user.role);

  const [
    rtSetting,
    categories,
    blockGroups,
    statusStats,
    rawInvoices,
    myHistoryRaw,
  ] = await Promise.all([
    prisma.rtSetting.findFirst(),
    prisma.duesCategory.findMany({ orderBy: { id: "asc" } }),
    prisma.house.groupBy({ by: ["blok"], orderBy: { blok: "asc" } }),
    prisma.duesInvoice.groupBy({
      by: ["status"],
      where: { periodYear: year, periodMonth: month },
      _count: { id: true },
      _sum: { totalAmount: true },
    }),
    prisma.duesInvoice.findMany({
      where: isStaff
        ? { periodYear: year, periodMonth: month }
        : {
            periodYear: year,
            periodMonth: month,
            houseId: user.houseId ?? -1,
          },
      orderBy: [{ house: { blok: "asc" } }, { house: { noRumah: "asc" } }],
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
    user.houseId
      ? prisma.duesInvoice.findMany({
          where: { houseId: user.houseId },
          orderBy: [{ periodYear: "desc" }, { periodMonth: "desc" }],
          take: 12,
        })
      : Promise.resolve([]),
  ]);

  // Hitung streak bayar tepat waktu berturut-turut untuk rumah pengguna
  let myStreak = 0;
  for (const h of myHistoryRaw) {
    if (h.status === "lunas" && h.isOnTime) {
      myStreak += 1;
    } else if (h.status !== "belum_bayar") {
      break;
    }
  }

  const counts: Record<string, number> = {};
  let totalExpected = 0;
  let totalCollected = 0;
  for (const s of statusStats) {
    counts[s.status] = s._count.id;
    const amt = s._sum.totalAmount ?? 0;
    totalExpected += amt;
    if (s.status === "lunas") totalCollected += amt;
  }
  const totalInvoices = Object.values(counts).reduce((a, b) => a + b, 0);

  const mappedInvoices = rawInvoices.map((inv) => ({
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
    items: inv.items.map((it) => ({
      id: it.id,
      categoryNameSnapshot: it.categoryNameSnapshot,
      amount: it.amount,
    })),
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
  }));

  const myInvoice = user.houseId
    ? mappedInvoices.find((i) => i.houseId === user.houseId) ?? null
    : null;

  return (
    <IuranClient
      user={user}
      canManage={canManage}
      isStaff={isStaff}
      initialYear={year}
      initialMonth={month}
      myStreak={myStreak}
      myInvoice={myInvoice}
      myHistory={myHistoryRaw.map((h) => ({
        id: h.id,
        periodYear: h.periodYear,
        periodMonth: h.periodMonth,
        totalAmount: h.totalAmount,
        status: h.status,
        paidAt: h.paidAt ? h.paidAt.toISOString() : null,
      }))}
      bankInfo={{
        bankName: rtSetting?.bankName ?? "BCA",
        bankAccountNumber: rtSetting?.bankAccountNumber ?? "018-2727-0027",
        bankAccountHolder: rtSetting?.bankAccountHolder ?? "Kas RT 27 Shojiland",
      }}
      initialInvoices={mappedInvoices}
      initialSummary={{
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
      }}
      initialCategories={categories}
      blocks={blockGroups.map((b) => b.blok)}
      initialTab={initialTab}
      initialStatusFilter={initialStatusFilter}
    />
  );
}
