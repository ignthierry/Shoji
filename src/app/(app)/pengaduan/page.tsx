import React from "react";
import { redirect } from "next/navigation";
import { canManageResidents, getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PengaduanClient } from "@/components/pengaduan/PengaduanClient";

export default async function PengaduanPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const complaints = await prisma.complaint.findMany({
    orderBy: [{ createdAt: "desc" }],
    take: 50,
    include: {
      resident: { select: { fullName: true } },
      house: { select: { fullAddress: true } },
      handledBy: { select: { fullName: true } },
    },
  });

  return (
    <PengaduanClient
      canHandle={canManageResidents(user.role)}
      defaultLocation={user.houseAddress ?? "Perumahan Shojiland RT 27"}
      initialComplaints={complaints.map((c) => ({
        id: c.id,
        category: c.category,
        title: c.title,
        description: c.description,
        locationDetail: c.locationDetail,
        photoUrl: c.photoUrl,
        status: c.status,
        handlerNotes: c.handlerNotes,
        resolvedPhotoUrl: c.resolvedPhotoUrl,
        reporterName: c.resident?.fullName ?? "Warga RT 27",
        houseAddress: c.house?.fullAddress ?? null,
        handledByName: c.handledBy?.fullName ?? null,
        createdAt: c.createdAt.toISOString(),
      }))}
    />
  );
}
