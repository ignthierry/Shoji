import { NextResponse } from "next/server";
import { z } from "zod";
import { InfoCategory, InfoType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser, isManagementRole } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createAnnouncementSchema = z.object({
  type: z.enum(["pengumuman", "agenda"]).default("pengumuman"),
  title: z.string().min(3, "Judul minimal 3 karakter").max(180),
  content: z.string().min(5, "Isi pengumuman minimal 5 karakter").max(3000),
  category: z
    .enum([
      "umum",
      "penting",
      "darurat",
      "kerja_bakti",
      "rapat",
      "posyandu",
      "agustusan",
    ])
    .default("umum"),
  imageUrl: z.string().max(255).nullable().optional(),
  eventStartAt: z.string().nullable().optional(),
  location: z.string().max(160).nullable().optional(),
  isPinned: z.boolean().optional().default(false),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const items = await prisma.announcementEvent.findMany({
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 60,
    include: { createdBy: { select: { fullName: true } } },
  });

  return NextResponse.json({
    items: items.map((i) => ({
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
    })),
  });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || !isManagementRole(session.role)) {
    return NextResponse.json(
      { error: "Hanya pengurus RT/RW yang dapat membuat pengumuman atau agenda." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createAnnouncementSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pengumuman tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const created = await prisma.announcementEvent.create({
      data: {
        type: d.type as InfoType,
        title: d.title.trim(),
        content: d.content.trim(),
        category: d.category as InfoCategory,
        imageUrl: d.imageUrl ?? null,
        eventStartAt: d.eventStartAt ? new Date(d.eventStartAt) : null,
        location: d.location?.trim() || null,
        isPinned: d.isPinned,
        createdById: session.id,
      },
      include: { createdBy: { select: { fullName: true } } },
    });

    await recordAuditLog({
      userId: session.id,
      action: "CREATE_ANNOUNCEMENT",
      entityType: "announcement_event",
      entityId: created.id,
      metadata: { type: created.type, title: created.title },
      request,
    });

    return NextResponse.json(
      {
        item: {
          id: created.id,
          type: created.type,
          title: created.title,
          content: created.content,
          category: created.category,
          imageUrl: created.imageUrl,
          eventStartAt: created.eventStartAt
            ? created.eventStartAt.toISOString()
            : null,
          location: created.location,
          isPinned: created.isPinned,
          createdByName: created.createdBy.fullName,
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /announcements POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pengumuman." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const session = await getSessionUser();
  if (!session || !isManagementRole(session.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const id = Number(searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  }

  await prisma.announcementEvent.delete({ where: { id } });
  await recordAuditLog({
    userId: session.id,
    action: "DELETE_ANNOUNCEMENT",
    entityType: "announcement_event",
    entityId: id,
    request,
  });

  return NextResponse.json({ success: true });
}
