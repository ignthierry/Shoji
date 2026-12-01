import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CurvesShell } from "@/components/layout/CurvesShell";

export default async function ProtectedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const setting = await prisma.rtSetting.findFirst({
    select: {
      securityPhone: true,
      rtPhone: true,
      rtHeadName: true,
    },
  });

  return (
    <CurvesShell
      user={user}
      emergencyContacts={{
        securityPhone: setting?.securityPhone ?? "081127002727",
        rtPhone: setting?.rtPhone ?? "081100000002",
        rtHeadName: setting?.rtHeadName ?? "Ketua RT 27",
      }}
    >
      {children}
    </CurvesShell>
  );
}
