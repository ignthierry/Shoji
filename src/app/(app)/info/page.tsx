import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser, isManagementRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { InfoClient } from "@/components/info/InfoClient";

export default async function InfoPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const items = await prisma.announcementEvent.findMany({
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 50,
    include: { createdBy: { select: { fullName: true } } },
  });

  return (
    <InfoClient
      canManage={isManagementRole(user.role)}
      initialItems={items.map((i) => ({
        id: i.id,
        type: i.type,
        title: i.title,
        content: i.content,
        category: i.category,
        imageUrl: i.imageUrl,
        eventStartAt: i.eventStartAt ? i.eventStartAt.toISOString() : null,
        location: i.location,
        isPinned: i.isPinned,
        createdByName: i.createdBy.fullName,
        createdAt: i.createdAt.toISOString(),
      }))}
    />
  );
}
