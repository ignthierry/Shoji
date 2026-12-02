import React from "react";
import { redirect } from "next/navigation";
import { canManageResidents, getSessionUser, hasRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { WargaClient } from "@/components/warga/WargaClient";

export default async function WargaPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const isStaff = user.role !== "warga";
  const canManage = canManageResidents(user.role);
  const canDecrypt = hasRole(user.role, ["admin_rw", "ketua_rt", "sekretaris"]);

  const [
    statusCounts,
    activeResidents,
    blockGroups,
    allHouseOptions,
    rawMutations,
    ownHouseRaw,
  ] = await Promise.all([
    prisma.house.groupBy({
      by: ["occupancyStatus"],
      _count: { id: true },
    }),
    prisma.resident.count({ where: { residencyStatus: "aktif" } }),
    prisma.house.groupBy({
      by: ["blok"],
      _count: { id: true },
      orderBy: { blok: "asc" },
    }),
    prisma.house.findMany({
      orderBy: [{ blok: "asc" }, { noRumah: "asc" }],
      select: { id: true, fullAddress: true, blok: true },
    }),
    prisma.residentMutation.findMany({
      orderBy: [{ mutationDate: "desc" }, { id: "desc" }],
      take: 25,
      include: {
        resident: { select: { fullName: true } },
        house: { select: { fullAddress: true } },
        recordedBy: { select: { fullName: true } },
      },
    }),
    user.houseId
      ? prisma.house.findUnique({
          where: { id: user.houseId },
          include: {
            households: {
              where: { isActive: true },
              include: {
                residents: {
                  where: { residencyStatus: "aktif" },
                  orderBy: { id: "asc" },
                },
              },
            },
          },
        })
      : Promise.resolve(null),
  ]);

  const blocks = blockGroups.map((b) => ({ blok: b.blok, count: b._count.id }));
  // Mulai di blok EA (atau blok pertama yang tersedia)
  const initialBlock =
    blocks.find((b) => b.blok === "EA")?.blok ?? blocks[0]?.blok ?? "EA";

  const rawHouses = await prisma.house.findMany({
    where: { blok: initialBlock },
    orderBy: [{ blok: "asc" }, { noRumah: "asc" }],
    include: {
      households: {
        where: { isActive: true },
        include: {
          residents: {
            where: { residencyStatus: "aktif" },
            orderBy: { id: "asc" },
            select: {
              id: true,
              fullName: true,
              nikMasked: true,
              gender: true,
              birthPlace: true,
              birthDate: true,
              religion: true,
              maritalStatus: true,
              education: true,
              occupation: true,
              familyRelation: true,
              phone: true,
              hidePhoneInDirectory: true,
              residencyStatus: true,
            },
          },
        },
      },
    },
  });

  const initialHouses = rawHouses.map((h) => ({
    id: h.id,
    rtNumber: h.rtNumber,
    blok: h.blok,
    noRumah: h.noRumah,
    fullAddress: h.fullAddress,
    occupancyStatus: h.occupancyStatus,
    duesTier: h.duesTier,
    notes: h.notes,
    households: h.households.map((hh) => ({
      id: hh.id,
      noKkMasked: hh.noKkMasked,
      headOfFamilyName: hh.headOfFamilyName,
      moveInDate: hh.moveInDate ? hh.moveInDate.toISOString() : null,
      residents: hh.residents.map((r) => {
        const isOwnHouse = user.houseId === h.id;
        return {
          ...r,
          birthDate: r.birthDate ? r.birthDate.toISOString() : null,
          phone:
            isStaff || isOwnHouse || !r.hidePhoneInDirectory ? r.phone : null,
        };
      }),
    })),
  }));

  const countMap: Record<string, number> = {};
  for (const s of statusCounts) {
    countMap[s.occupancyStatus] = s._count.id;
  }

  const totalHouses = Object.values(countMap).reduce((a, b) => a + b, 0);

  return (
    <WargaClient
      user={user}
      canManage={canManage}
      canDecrypt={canDecrypt}
      stats={{
        totalHouses,
        tetapCount: countMap["tetap"] ?? 0,
        kontrakCount: countMap["kontrak"] ?? 0,
        kosCount: countMap["kos"] ?? 0,
        kosongCount: countMap["kosong"] ?? 0,
        activeResidents,
      }}
      blocks={blocks}
      initialBlock={initialBlock}
      initialHouses={initialHouses}
      initialMutations={rawMutations.map((m) => ({
        id: m.id,
        mutationType: m.mutationType,
        mutationDate: m.mutationDate.toISOString(),
        originOrDestination: m.originOrDestination,
        notes: m.notes,
        residentName: m.resident.fullName,
        houseAddress: m.house.fullAddress,
        recordedByName: m.recordedBy.fullName,
      }))}
      allHouseOptions={allHouseOptions}
      ownHouse={
        ownHouseRaw
          ? {
              id: ownHouseRaw.id,
              rtNumber: ownHouseRaw.rtNumber,
              blok: ownHouseRaw.blok,
              noRumah: ownHouseRaw.noRumah,
              fullAddress: ownHouseRaw.fullAddress,
              occupancyStatus: ownHouseRaw.occupancyStatus,
              duesTier: ownHouseRaw.duesTier,
              notes: ownHouseRaw.notes,
              households: ownHouseRaw.households.map((hh) => ({
                id: hh.id,
                noKkMasked: hh.noKkMasked,
                headOfFamilyName: hh.headOfFamilyName,
                moveInDate: hh.moveInDate ? hh.moveInDate.toISOString() : null,
                residents: hh.residents.map((r) => ({
                  id: r.id,
                  fullName: r.fullName,
                  nikMasked: r.nikMasked,
                  gender: r.gender,
                  birthPlace: r.birthPlace,
                  birthDate: r.birthDate ? r.birthDate.toISOString() : null,
                  religion: r.religion,
                  maritalStatus: r.maritalStatus,
                  education: r.education,
                  occupation: r.occupation,
                  familyRelation: r.familyRelation,
                  phone: r.phone,
                  hidePhoneInDirectory: r.hidePhoneInDirectory,
                  residencyStatus: r.residencyStatus,
                })),
              })),
            }
          : null
      }
    />
  );
}
