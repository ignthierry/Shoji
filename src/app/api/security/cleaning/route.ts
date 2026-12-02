import { NextResponse } from "next/server";
import { z } from "zod";
import { CleaningCategory, ScheduleTaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canManageResidents, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createCleaningSchema = z.object({
  scheduleDate: z.string().min(4),
  category: z
    .enum(["rumput_blok", "pruning", "musholla", "fasum", "kerja_bakti", "libur"])
    .default("rumput_blok"),
  officerName: z.string().min(2).max(120),
  areaLabel: z.string().min(2).max(160),
  notes: z.string().max(500).optional(),
});

const patchCleaningSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(["terjadwal", "selesai"]),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const schedules = await prisma.cleaningSchedule.findMany({
    orderBy: [{ scheduleDate: "asc" }, { id: "asc" }],
    take: 80,
  });

  return NextResponse.json({
    schedules: schedules.map((s) => ({
      id: s.id,
      scheduleDate: s.scheduleDate.toISOString(),
      category: s.category,
      officerName: s.officerName,
      areaLabel: s.areaLabel,
      notes: s.notes,
      status: s.status,
    })),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageResidents(session.role)) {
    return NextResponse.json(
      { error: "Hanya Ketua RT atau Sekretaris yang dapat menambah jadwal kebersihan." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createCleaningSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data jadwal tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await prisma.cleaningSchedule.create({
      data: {
        scheduleDate: new Date(d.scheduleDate),
        category: d.category as CleaningCategory,
        officerName: d.officerName.trim(),
        areaLabel: d.areaLabel.trim(),
        notes: d.notes?.trim() || null,
        status: "terjadwal",
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "CREATE_CLEANING_SCHEDULE",
      entityType: "cleaning_schedule",
      entityId: created.id,
      metadata: { areaLabel: created.areaLabel, officerName: created.officerName },
      request,
    });

    return NextResponse.json(
      {
        schedule: {
          id: created.id,
          scheduleDate: created.scheduleDate.toISOString(),
          category: created.category,
          officerName: created.officerName,
          areaLabel: created.areaLabel,
          notes: created.notes,
          status: created.status,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /security/cleaning POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal menambah jadwal kebersihan." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageResidents(session.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = patchCleaningSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Input tidak valid." }, { status: 400 });
  }

  const updated = await prisma.cleaningSchedule.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status as ScheduleTaskStatus },
  });

  return NextResponse.json({ schedule: updated });
}
