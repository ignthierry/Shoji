import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canManageResidents, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const mutationSchema = z.object({
  residentId: z.number().int().positive(),
  mutationType: z.enum(["datang", "pindah", "meninggal"]),
  mutationDate: z.string().min(4),
  originOrDestination: z.string().max(200).optional(),
  notes: z.string().max(500).optional(),
});

/** GET: Riwayat mutasi warga datang / pindah / meninggal */
export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const mutations = await prisma.residentMutation.findMany({
    orderBy: [{ mutationDate: "desc" }, { id: "desc" }],
    take: 50,
    include: {
      resident: { select: { id: true, fullName: true, residencyStatus: true } },
      house: { select: { id: true, fullAddress: true } },
      recordedBy: { select: { fullName: true } },
    },
  });

  return NextResponse.json({
    mutations: mutations.map((m) => ({
      id: m.id,
      mutationType: m.mutationType,
      mutationDate: m.mutationDate.toISOString(),
      originOrDestination: m.originOrDestination,
      notes: m.notes,
      residentName: m.resident.fullName,
      houseAddress: m.house.fullAddress,
      recordedByName: m.recordedBy.fullName,
    })),
  });
}

/** POST: Catat mutasi warga & otomatis perbarui status kependudukan */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageResidents(session.role)) {
    return NextResponse.json(
      { error: "Hanya Ketua RT atau Sekretaris yang dapat mencatat mutasi warga." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = mutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data mutasi tidak valid." },
        { status: 400 }
      );
    }

    const resident = await prisma.resident.findUnique({
      where: { id: parsed.data.residentId },
      include: { household: true },
    });
    if (!resident) {
      return NextResponse.json({ error: "Warga tidak ditemukan." }, { status: 404 });
    }

    const nextStatus =
      parsed.data.mutationType === "datang"
        ? "aktif"
        : parsed.data.mutationType;

    const [created] = await prisma.$transaction([
      prisma.residentMutation.create({
        data: {
          residentId: resident.id,
          houseId: resident.household.houseId,
          mutationType: parsed.data.mutationType,
          mutationDate: new Date(parsed.data.mutationDate),
          originOrDestination: parsed.data.originOrDestination ?? null,
          notes: parsed.data.notes ?? null,
          recordedById: session.id,
        },
        include: {
          resident: { select: { fullName: true } },
          house: { select: { fullAddress: true } },
          recordedBy: { select: { fullName: true } },
        },
      }),
      prisma.resident.update({
        where: { id: resident.id },
        data: { residencyStatus: nextStatus },
      }),
    ]);

    await recordAuditLog({
      userId: session.id,
      action: "RECORD_RESIDENT_MUTATION",
      entityType: "resident_mutation",
      entityId: created.id,
      metadata: {
        residentName: resident.fullName,
        mutationType: parsed.data.mutationType,
      },
      request,
    });

    return NextResponse.json(
      {
        mutation: {
          id: created.id,
          mutationType: created.mutationType,
          mutationDate: created.mutationDate.toISOString(),
          originOrDestination: created.originOrDestination,
          notes: created.notes,
          residentName: created.resident.fullName,
          houseAddress: created.house.fullAddress,
          recordedByName: created.recordedBy.fullName,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /residents/mutations POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat mutasi warga." },
      { status: 500 }
    );
  }
}
