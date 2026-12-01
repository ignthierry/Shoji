import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const settings = await prisma.rtSetting.findFirst({
    select: {
      rtNumber: true,
      rwNumber: true,
      housingName: true,
      securityPhone: true,
      rtPhone: true,
      rtHeadName: true,
    },
  });

  return NextResponse.json({ user, settings });
}
