import { NextResponse } from "next/server";
import { z } from "zod";
import { PatrolStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canManageResidents, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createPatrolSchema = z.object({
  patrolDate: z.string().min(4),
  shiftLabel: z.string().min(2).max(40).default("22:00 - 04:00"),
  blokArea: z.string().min(2).max(100),
  assignedMembers: z.array(z.string().min(2)).min(1, "Isi minimal 1 petugas ronda"),
  notes: z.string().max(400).optional(),
});

const patchPatrolSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(["terjadwal", "selesai", "dibatalkan"]),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const patrols = await prisma.patrolSchedule.findMany({
    orderBy: [{ patrolDate: "desc" }, { id: "desc" }],
    take: 40,
  });

  return NextResponse.json({
    patrols: patrols.map((p) => ({
      id: p.id,
      patrolDate: p.patrolDate.toISOString(),
      shiftLabel: p.shiftLabel,
      blokArea: p.blokArea,
      assignedMembers: Array.isArray(p.assignedMembers)
        ? (p.assignedMembers as string[])
        : [],
      status: p.status,
      notes: p.notes,
    })),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageResidents(session.role)) {
    return NextResponse.json(
      { error: "Hanya Ketua RT atau Sekretaris yang dapat membuat jadwal ronda." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createPatrolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data jadwal ronda tidak valid." },
        { status: 400 }
      );
    }

    const created = await prisma.patrolSchedule.create({
      data: {
        patrolDate: new Date(parsed.data.patrolDate),
        shiftLabel: parsed.data.shiftLabel,
        blokArea: parsed.data.blokArea.trim(),
        assignedMembers: parsed.data.assignedMembers,
        notes: parsed.data.notes?.trim() || null,
        status: "terjadwal",
        createdById: session.id,
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "CREATE_PATROL_SCHEDULE",
      entityType: "patrol_schedule",
      entityId: created.id,
      metadata: { blokArea: created.blokArea },
      request,
    });

    return NextResponse.json(
      {
        patrol: {
          id: created.id,
          patrolDate: created.patrolDate.toISOString(),
          shiftLabel: created.shiftLabel,
          blokArea: created.blokArea,
          assignedMembers: parsed.data.assignedMembers,
          status: created.status,
          notes: created.notes,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /security/patrols POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan jadwal ronda." },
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
  const parsed = patchPatrolSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Input tidak valid." }, { status: 400 });
  }

  const updated = await prisma.patrolSchedule.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status as PatrolStatus },
  });

  return NextResponse.json({ patrol: updated });
}
