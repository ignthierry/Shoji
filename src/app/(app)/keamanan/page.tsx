import React from "react";
import { redirect } from "next/navigation";
import { canManageResidents, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { KeamananClient } from "@/components/keamanan/KeamananClient";

export default async function KeamananPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const isStaff = user.role !== "warga";
  const canManagePatrol = canManageResidents(user.role);

  const [patrols, guests, houses] = await Promise.all([
    prisma.patrolSchedule.findMany({
      orderBy: [{ patrolDate: "desc" }, { id: "desc" }],
      take: 30,
    }),
    prisma.guestReport.findMany({
      where: isStaff
        ? undefined
        : user.houseId
        ? { hostHouseId: user.houseId }
        : { reportedById: user.id },
      orderBy: [{ status: "asc" }, { arrivalDate: "desc" }],
      take: 40,
      include: {
        hostHouse: { select: { fullAddress: true } },
        reportedBy: { select: { fullName: true } },
      },
    }),
    canManagePatrol
      ? prisma.house.findMany({
          orderBy: [{ blok: "asc" }, { noRumah: "asc" }],
          select: { id: true, fullAddress: true },
        })
      : user.houseId
      ? prisma.house.findMany({
          where: { id: user.houseId },
          select: { id: true, fullAddress: true },
        })
      : Promise.resolve([]),
  ]);

  return (
    <KeamananClient
      canManagePatrol={canManagePatrol}
      defaultHouseId={user.houseId}
      houseOptions={houses}
      initialPatrols={patrols.map((p) => ({
        id: p.id,
        patrolDate: p.patrolDate.toISOString(),
        shiftLabel: p.shiftLabel,
        blokArea: p.blokArea,
        assignedMembers: Array.isArray(p.assignedMembers)
          ? (p.assignedMembers as string[])
          : [],
        status: p.status,
        notes: p.notes,
      }))}
      initialGuests={guests.map((g) => ({
        id: g.id,
        hostHouseId: g.hostHouseId,
        hostHouseAddress: g.hostHouse.fullAddress,
        guestName: g.guestName,
        guestIdLast4: g.guestIdLast4,
        guestPhone: g.guestPhone,
        originAddress: g.originAddress,
        arrivalDate: g.arrivalDate.toISOString(),
        expectedDepartureDate: g.expectedDepartureDate
          ? g.expectedDepartureDate.toISOString()
          : null,
        purpose: g.purpose,
        status: g.status,
        reportedByName: g.reportedBy.fullName,
      }))}
    />
  );
}
