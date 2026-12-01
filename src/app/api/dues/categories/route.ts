import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { canManageDues, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const categorySchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().min(2, "Nama iuran minimal 2 karakter").max(80),
  amountNormal: z.number().int().min(0),
  amountKontrak: z.number().int().min(0),
  amountKos: z.number().int().min(0),
  amountKosong: z.number().int().min(0),
  isActive: z.boolean().optional().default(true),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const categories = await prisma.duesCategory.findMany({
    orderBy: { id: "asc" },
  });
  return NextResponse.json({ categories });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageDues(session.role)) {
    return NextResponse.json(
      { error: "Hanya Bendahara atau Ketua RT yang dapat menambah kategori iuran." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data kategori tidak valid." },
        { status: 400 }
      );
    }

    const created = await prisma.duesCategory.create({
      data: {
        name: parsed.data.name.trim(),
        amountNormal: parsed.data.amountNormal,
        amountKontrak: parsed.data.amountKontrak,
        amountKos: parsed.data.amountKos,
        amountKosong: parsed.data.amountKosong,
        isActive: parsed.data.isActive,
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "CREATE_DUES_CATEGORY",
      entityType: "dues_category",
      entityId: created.id,
      metadata: { name: created.name },
      request,
    });

    return NextResponse.json({ category: created }, { status: 201 });
  } catch (error) {
    console.error("[API /dues/categories POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal menambah kategori iuran." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageDues(session.role)) {
    return NextResponse.json(
      { error: "Hanya Bendahara atau Ketua RT yang dapat mengubah tarif iuran." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success || !parsed.data.id) {
      return NextResponse.json(
        { error: "Data tarif kategori tidak valid." },
        { status: 400 }
      );
    }

    const updated = await prisma.duesCategory.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name.trim(),
        amountNormal: parsed.data.amountNormal,
        amountKontrak: parsed.data.amountKontrak,
        amountKos: parsed.data.amountKos,
        amountKosong: parsed.data.amountKosong,
        isActive: parsed.data.isActive,
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "UPDATE_DUES_CATEGORY",
      entityType: "dues_category",
      entityId: updated.id,
      metadata: { name: updated.name, amountNormal: updated.amountNormal },
      request,
    });

    return NextResponse.json({ category: updated });
  } catch (error) {
    console.error("[API /dues/categories PATCH] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui kategori iuran." },
      { status: 500 }
    );
  }
}
