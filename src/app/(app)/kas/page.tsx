import React from "react";
import { redirect } from "next/navigation";
import { canManageDues, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { KasClient } from "@/components/kas/KasClient";

export default async function KasPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const canManage = canManageDues(user.role);

  const [entries, inAgg, outAgg] = await Promise.all([
    prisma.cashLedger.findMany({
      orderBy: [{ transactionDate: "desc" }, { id: "desc" }],
      take: 100,
      include: { createdBy: { select: { fullName: true } } },
    }),
    prisma.cashLedger.aggregate({
      where: { type: "pemasukan" },
      _sum: { amount: true },
    }),
    prisma.cashLedger.aggregate({
      where: { type: "pengeluaran" },
      _sum: { amount: true },
    }),
  ]);

  const overallIncome = inAgg._sum.amount ?? 0;
  const overallExpense = outAgg._sum.amount ?? 0;
  const overallBalance = overallIncome - overallExpense;

  return (
    <KasClient
      canManage={canManage}
      initialSummary={{
        overallBalance,
        overallIncome,
        overallExpense,
        periodIncome: overallIncome,
        periodExpense: overallExpense,
        periodNet: overallBalance,
      }}
      initialEntries={entries.map((e) => ({
        id: e.id,
        transactionDate: e.transactionDate.toISOString(),
        type: e.type,
        category: e.category,
        description: e.description,
        amount: e.amount,
        receiptImageUrl: e.receiptImageUrl,
        createdByName: e.createdBy.fullName,
      }))}
    />
  );
}
