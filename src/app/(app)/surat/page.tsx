import React from "react";
import { redirect } from "next/navigation";
import {
  canApproveLetterRt,
  canApproveLetterRw,
  getSessionUser,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SuratClient } from "@/components/surat/SuratClient";

export default async function SuratPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const isStaff = user.role !== "warga";
  const canApproveRt = canApproveLetterRt(user.role);
  const canApproveRw = canApproveLetterRw(user.role);

  const [rawLetters, rawResidents] = await Promise.all([
    prisma.letterRequest.findMany({
      where: isStaff
        ? undefined
        : user.houseId
        ? { resident: { household: { houseId: user.houseId } } }
        : { requestedById: user.id },
      orderBy: [{ createdAt: "desc" }],
      take: 60,
      include: {
        resident: {
          select: {
            id: true,
            fullName: true,
            nikMasked: true,
            household: {
              select: { house: { select: { fullAddress: true } } },
            },
          },
        },
        requestedBy: { select: { fullName: true } },
        rtApprovedBy: { select: { fullName: true } },
        rwApprovedBy: { select: { fullName: true } },
      },
    }),
    // Warga memilih anggota KK-nya sendiri; Ketua RT/Sekretaris bisa bantu ajukan untuk warga RT 27
    canApproveRt
      ? prisma.resident.findMany({
          where: { residencyStatus: "aktif" },
          orderBy: [
            { household: { house: { blok: "asc" } } },
            { household: { house: { noRumah: "asc" } } },
          ],
          take: 150,
          select: {
            id: true,
            fullName: true,
            household: {
              select: { house: { select: { fullAddress: true } } },
            },
          },
        })
      : user.houseId
      ? prisma.resident.findMany({
          where: {
            residencyStatus: "aktif",
            household: { houseId: user.houseId },
          },
          select: {
            id: true,
            fullName: true,
            household: {
              select: { house: { select: { fullAddress: true } } },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  return (
    <SuratClient
      canApproveRt={canApproveRt}
      canApproveRw={canApproveRw}
      canRequest={rawResidents.length > 0}
      initialLetters={rawLetters.map((l) => ({
        id: l.id,
        letterNumber: l.letterNumber,
        verificationCode: l.verificationCode,
        letterType: l.letterType,
        purpose: l.purpose,
        status: l.status,
        rejectionReason: l.rejectionReason,
        residentId: l.resident.id,
        residentName: l.resident.fullName,
        residentNikMasked: l.resident.nikMasked,
        houseAddress: l.resident.household.house.fullAddress,
        requestedByName: l.requestedBy.fullName,
        rtApprovedByName: l.rtApprovedBy?.fullName ?? null,
        rtApprovedAt: l.rtApprovedAt ? l.rtApprovedAt.toISOString() : null,
        rwApprovedByName: l.rwApprovedBy?.fullName ?? null,
        rwApprovedAt: l.rwApprovedAt ? l.rwApprovedAt.toISOString() : null,
        createdAt: l.createdAt.toISOString(),
      }))}
      residentOptions={rawResidents.map((r) => ({
        id: r.id,
        fullName: r.fullName,
        houseAddress: r.household.house.fullAddress,
      }))}
    />
  );
}
