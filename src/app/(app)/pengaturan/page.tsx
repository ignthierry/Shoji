import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; status?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const resolvedParams = await searchParams;
  const initialTab = resolvedParams?.tab ?? null;
  const initialStatusFilter = resolvedParams?.status ?? null;

  const canManageAccounts = hasRole(user.role, [
    "admin_rw",
    "ketua_rt",
    "sekretaris",
  ]);
  const canEditRtSettings = hasRole(user.role, ["admin_rw", "ketua_rt"]);
  const canViewAudit = user.role !== "warga";

  const [rawUsers, rawLogs, rtSettings] = await Promise.all([
    canManageAccounts
      ? prisma.user.findMany({
          orderBy: [{ role: "asc" }, { fullName: "asc" }],
          select: {
            id: true,
            fullName: true,
            phone: true,
            role: true,
            isActive: true,
            lastLoginAt: true,
            resident: {
              select: {
                household: {
                  select: { house: { select: { fullAddress: true } } },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
    canViewAudit
      ? prisma.auditLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { user: { select: { fullName: true } } },
        })
      : Promise.resolve([]),
    prisma.rtSetting.findFirst(),
  ]);

  const initialUsers = rawUsers.map((u) => ({
    id: u.id,
    fullName: u.fullName,
    phone: u.phone,
    role: u.role,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt ? u.lastLoginAt.toISOString() : null,
    houseAddress: u.resident?.household?.house?.fullAddress ?? null,
  }));

  const recentLogs = rawLogs.map((l) => ({
    id: l.id,
    action: l.action,
    entityType: l.entityType,
    createdAt: l.createdAt.toISOString(),
    userName: l.user?.fullName ?? "Sistem / Publik",
  }));

  return (
    <SettingsClient
      user={user}
      canManageAccounts={canManageAccounts}
      canEditRtSettings={canEditRtSettings}
      initialRtSettings={
        rtSettings
          ? {
              rtNumber: rtSettings.rtNumber,
              rwNumber: rtSettings.rwNumber,
              housingName: rtSettings.housingName,
              kelurahan: rtSettings.kelurahan,
              kecamatan: rtSettings.kecamatan,
              city: rtSettings.city,
              bankName: rtSettings.bankName,
              bankAccountNumber: rtSettings.bankAccountNumber,
              bankAccountHolder: rtSettings.bankAccountHolder,
              securityPhone: rtSettings.securityPhone,
              rtPhone: rtSettings.rtPhone,
              rtHeadName: rtSettings.rtHeadName,
              rwHeadName: rtSettings.rwHeadName,
            }
          : null
      }
      initialUsers={initialUsers}
      recentLogs={recentLogs}
      initialTab={initialTab}
      initialStatusFilter={initialStatusFilter}
    />
  );
}
