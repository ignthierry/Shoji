import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SettingsClient } from "@/components/settings/SettingsClient";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const canManageAccounts = hasRole(user.role, [
    "admin_rw",
    "ketua_rt",
    "sekretaris",
  ]);
  const canViewAudit = user.role !== "warga";

  const [rawUsers, rawLogs] = await Promise.all([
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
      initialUsers={initialUsers}
      recentLogs={recentLogs}
    />
  );
}
