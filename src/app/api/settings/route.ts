import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasRole } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const updateSettingsSchema = z.object({
  rtNumber: z.string().min(1).max(10),
  rwNumber: z.string().min(1).max(10),
  housingName: z.string().min(2).max(120),
  kelurahan: z.string().min(2).max(100),
  kecamatan: z.string().min(2).max(100),
  city: z.string().min(2).max(100),
  bankName: z.string().min(2).max(60),
  bankAccountNumber: z.string().min(4).max(40),
  bankAccountHolder: z.string().min(2).max(120),
  securityPhone: z.string().min(6).max(20),
  rtPhone: z.string().min(6).max(20),
  rtHeadName: z.string().min(2).max(120),
  rwHeadName: z.string().min(2).max(120),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }
  const settings = await prisma.rtSetting.findFirst();
  return NextResponse.json({ settings });
}

export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session || !hasRole(session.role, ["admin_rw", "ketua_rt"])) {
    return NextResponse.json(
      { error: "Hanya Ketua RT atau Admin RW yang dapat mengubah Master Pengaturan RT." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pengaturan tidak valid." },
        { status: 400 }
      );
    }

    const existing = await prisma.rtSetting.findFirst();
    const updated = existing
      ? await prisma.rtSetting.update({
          where: { id: existing.id },
          data: parsed.data,
        })
      : await prisma.rtSetting.create({ data: parsed.data });

    await recordAuditLog({
      userId: session.id,
      action: "UPDATE_RT_SETTINGS",
      entityType: "rt_setting",
      entityId: updated.id,
      request,
    });

    return NextResponse.json({ settings: updated });
  } catch (error) {
    console.error("[API /settings PATCH] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan RT." },
      { status: 500 }
    );
  }
}
