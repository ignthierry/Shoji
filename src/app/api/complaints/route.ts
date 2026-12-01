import { NextResponse } from "next/server";
import { z } from "zod";
import { ComplaintCategory, ComplaintStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canManageResidents, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createComplaintSchema = z.object({
  category: z
    .enum(["jalan", "lampu", "sampah", "keamanan", "fasilitas", "lainnya"])
    .default("lainnya"),
  title: z.string().min(4, "Judul laporan minimal 4 karakter").max(160),
  description: z.string().min(5, "Uraian laporan minimal 5 karakter").max(2000),
  locationDetail: z.string().max(160).optional(),
  photoUrl: z.string().max(255).nullable().optional(),
});

const patchComplaintSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(["baru", "diproses", "selesai", "ditolak"]),
  handlerNotes: z.string().max(1000).optional(),
  resolvedPhotoUrl: z.string().max(255).nullable().optional(),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const complaints = await prisma.complaint.findMany({
    orderBy: [{ createdAt: "desc" }],
    take: 60,
    include: {
      resident: { select: { fullName: true } },
      house: { select: { fullAddress: true } },
      handledBy: { select: { fullName: true } },
    },
  });

  return NextResponse.json({
    complaints: complaints.map((c) => ({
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
      resolvedAt: c.resolvedAt ? c.resolvedAt.toISOString() : null,
      createdAt: c.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createComplaintSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data laporan tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await prisma.complaint.create({
      data: {
        residentId: session.residentId,
        houseId: session.houseId,
        category: d.category as ComplaintCategory,
        title: d.title.trim(),
        description: d.description.trim(),
        locationDetail: d.locationDetail?.trim() || session.houseAddress || null,
        photoUrl: d.photoUrl ?? null,
        status: "baru",
      },
      include: {
        resident: { select: { fullName: true } },
        house: { select: { fullAddress: true } },
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "CREATE_COMPLAINT",
      entityType: "complaint",
      entityId: created.id,
      metadata: { category: created.category, title: created.title },
      request,
    });

    return NextResponse.json(
      {
        complaint: {
          id: created.id,
          category: created.category,
          title: created.title,
          description: created.description,
          locationDetail: created.locationDetail,
          photoUrl: created.photoUrl,
          status: created.status,
          handlerNotes: null,
          resolvedPhotoUrl: null,
          reporterName: created.resident?.fullName ?? session.fullName,
          houseAddress: created.house?.fullAddress ?? session.houseAddress,
          handledByName: null,
          resolvedAt: null,
          createdAt: created.createdAt.toISOString(),
        },
        message: "Laporan berhasil dikirim! Pengurus RT 27 akan segera menindaklanjuti.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /complaints POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal mengirim pengaduan." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageResidents(session.role)) {
    return NextResponse.json(
      { error: "Hanya Ketua RT atau Sekretaris yang dapat memperbarui status penanganan." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = patchComplaintSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Input tidak valid." }, { status: 400 });
    }

    const updated = await prisma.complaint.update({
      where: { id: parsed.data.id },
      data: {
        status: parsed.data.status as ComplaintStatus,
        handlerNotes: parsed.data.handlerNotes ?? undefined,
        resolvedPhotoUrl: parsed.data.resolvedPhotoUrl ?? undefined,
        handledById: session.id,
        resolvedAt: parsed.data.status === "selesai" ? new Date() : undefined,
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "UPDATE_COMPLAINT_STATUS",
      entityType: "complaint",
      entityId: updated.id,
      metadata: { status: updated.status },
      request,
    });

    return NextResponse.json({ complaint: updated });
  } catch (error) {
    console.error("[API /complaints PATCH] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status pengaduan." },
      { status: 500 }
    );
  }
}
