import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canManageResidents, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const upsertGuardSchema = z.object({
  guardName: z.string().min(2).max(120),
  phone: z.string().min(6).max(25),
  periodYear: z.number().int().min(2024).max(2050),
  periodMonth: z.number().int().min(1).max(12),
  /** Offset pola 6 harian: 0 = O,O,P,P,M,M | 2 = P,P,M,M,O,O | 4 = M,M,O,O,P,P */
  patternStart: z.enum(["O", "P", "M"]).default("P"),
});

const patchShiftDaySchema = z.object({
  id: z.number().int().positive(),
  dayIndex: z.number().int().min(0).max(30),
  shiftCode: z.enum(["P", "M", "O"]),
});

function buildMonthlyPattern(
  year: number,
  month: number,
  start: "O" | "P" | "M"
): string[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const base: Array<"P" | "M" | "O"> =
    start === "O"
      ? ["O", "O", "P", "P", "M", "M"]
      : start === "M"
      ? ["M", "M", "O", "O", "P", "P"]
      : ["P", "P", "M", "M", "O", "O"];
  return Array.from({ length: daysInMonth }, (_, i) => base[i % 6]);
}

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const now = new Date();
  const { searchParams } = new URL(request.url);
  const year = Number(searchParams.get("year") ?? now.getFullYear());
  const month = Number(searchParams.get("month") ?? now.getMonth() + 1);

  const guards = await prisma.securityGuardShift.findMany({
    where: {
      clusterName: "CLUSTER E",
      periodYear: year,
      periodMonth: month,
    },
    orderBy: { id: "asc" },
  });

  return NextResponse.json({
    guards: guards.map((g) => ({
      id: g.id,
      clusterName: g.clusterName,
      guardName: g.guardName,
      phone: g.phone,
      periodYear: g.periodYear,
      periodMonth: g.periodMonth,
      dailyShifts: Array.isArray(g.dailyShifts) ? (g.dailyShifts as string[]) : [],
    })),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageResidents(session.role)) {
    return NextResponse.json(
      { error: "Hanya Ketua RT atau Sekretaris yang dapat mengatur jadwal Satpam Cluster E." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = upsertGuardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data petugas tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const dailyShifts = buildMonthlyPattern(
      d.periodYear,
      d.periodMonth,
      d.patternStart
    );

    const saved = await prisma.securityGuardShift.upsert({
      where: {
        clusterName_guardName_periodYear_periodMonth: {
          clusterName: "CLUSTER E",
          guardName: d.guardName.trim().toUpperCase(),
          periodYear: d.periodYear,
          periodMonth: d.periodMonth,
        },
      },
      update: { phone: d.phone.trim(), dailyShifts },
      create: {
        clusterName: "CLUSTER E",
        guardName: d.guardName.trim().toUpperCase(),
        phone: d.phone.trim(),
        periodYear: d.periodYear,
        periodMonth: d.periodMonth,
        dailyShifts,
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "UPSERT_SECURITY_GUARD_SHIFT",
      entityType: "security_guard_shift",
      entityId: saved.id,
      metadata: { guardName: saved.guardName, year: d.periodYear, month: d.periodMonth },
      request,
    });

    return NextResponse.json(
      {
        guard: {
          id: saved.id,
          clusterName: saved.clusterName,
          guardName: saved.guardName,
          phone: saved.phone,
          periodYear: saved.periodYear,
          periodMonth: saved.periodMonth,
          dailyShifts,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /security/guards POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan jadwal satpam." },
      { status: 500 }
    );
  }
}

/** PATCH: Ubah kode shift satu hari tertentu (P / M / O) oleh Ketua RT / Sekretaris */
export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageResidents(session.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const body = await request.json();
  const parsed = patchShiftDaySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Input shift tidak valid." }, { status: 400 });
  }

  const existing = await prisma.securityGuardShift.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Petugas tidak ditemukan." }, { status: 404 });
  }

  const shifts = Array.isArray(existing.dailyShifts)
    ? [...(existing.dailyShifts as string[])]
    : [];
  shifts[parsed.data.dayIndex] = parsed.data.shiftCode;

  const updated = await prisma.securityGuardShift.update({
    where: { id: existing.id },
    data: { dailyShifts: shifts },
  });

  return NextResponse.json({
    guard: {
      id: updated.id,
      dailyShifts: shifts,
    },
  });
}
