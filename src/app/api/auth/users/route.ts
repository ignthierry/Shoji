import { NextResponse } from "next/server";
import { z } from "zod";
import { UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hashPin, hasRole, normalizePhone } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createUserSchema = z.object({
  fullName: z.string().min(2, "Nama minimal 2 karakter").max(120),
  phone: z.string().min(8, "Nomor HP tidak valid"),
  pin: z.string().regex(/^\d{6}$/, "PIN harus 6 angka"),
  role: z.enum(["admin_rw", "ketua_rt", "sekretaris", "bendahara", "warga"]),
  residentId: z.number().int().positive().nullable().optional(),
});

const patchUserSchema = z.object({
  userId: z.number().int().positive(),
  isActive: z.boolean().optional(),
  resetPin: z
    .string()
    .regex(/^\d{6}$/, "PIN reset harus 6 angka")
    .optional(),
  role: z
    .enum(["admin_rw", "ketua_rt", "sekretaris", "bendahara", "warga"])
    .optional(),
});

/** GET: Daftar akun (khusus Admin RW, Ketua RT, Sekretaris) */
export async function GET() {
  const session = await getSessionUser();
  if (!session || !hasRole(session.role, ["admin_rw", "ketua_rt", "sekretaris"])) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { fullName: "asc" }],
    select: {
      id: true,
      fullName: true,
      phone: true,
      role: true,
      isActive: true,
      lastLoginAt: true,
      resident: {
        select: {
          id: true,
          fullName: true,
          household: {
            select: {
              house: { select: { fullAddress: true } },
            },
          },
        },
      },
    },
  });

  return NextResponse.json({ users });
}

/** POST: Tambah akun warga/pengurus baru */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || !hasRole(session.role, ["admin_rw", "ketua_rt", "sekretaris"])) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data akun tidak valid." },
        { status: 400 }
      );
    }

    // Sekretaris hanya boleh mendaftarkan akun warga
    if (session.role === "sekretaris" && parsed.data.role !== "warga") {
      return NextResponse.json(
        { error: "Sekretaris hanya dapat mendaftarkan akun dengan peran Warga." },
        { status: 403 }
      );
    }

    const phone = normalizePhone(parsed.data.phone);
    const existing = await prisma.user.findUnique({ where: { phone } });
    if (existing) {
      return NextResponse.json(
        { error: "Nomor HP tersebut sudah terdaftar." },
        { status: 409 }
      );
    }

    const created = await prisma.user.create({
      data: {
        fullName: parsed.data.fullName.trim(),
        phone,
        pinHash: await hashPin(parsed.data.pin),
        role: parsed.data.role as UserRole,
        residentId: parsed.data.residentId ?? null,
      },
      select: {
        id: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "CREATE_USER",
      entityType: "user",
      entityId: created.id,
      metadata: { role: created.role },
      request,
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (error) {
    console.error("[API /auth/users POST] Error:", error);
    return NextResponse.json({ error: "Gagal membuat akun." }, { status: 500 });
  }
}

/** PATCH: Reset PIN warga / aktif-nonaktifkan akun / ubah peran */
export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session || !hasRole(session.role, ["admin_rw", "ketua_rt", "sekretaris"])) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = patchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid." },
        { status: 400 }
      );
    }

    const data: Record<string, unknown> = {};
    if (typeof parsed.data.isActive === "boolean") {
      if (parsed.data.userId === session.id) {
        return NextResponse.json(
          { error: "Tidak dapat menonaktifkan akun Anda sendiri." },
          { status: 400 }
        );
      }
      data.isActive = parsed.data.isActive;
    }
    if (parsed.data.resetPin) {
      data.pinHash = await hashPin(parsed.data.resetPin);
      data.failedLoginAttempts = 0;
      data.lockedUntil = null;
    }
    if (parsed.data.role && hasRole(session.role, ["admin_rw", "ketua_rt"])) {
      data.role = parsed.data.role;
    }

    const updated = await prisma.user.update({
      where: { id: parsed.data.userId },
      data,
      select: {
        id: true,
        fullName: true,
        phone: true,
        role: true,
        isActive: true,
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: parsed.data.resetPin ? "RESET_USER_PIN" : "UPDATE_USER",
      entityType: "user",
      entityId: updated.id,
      metadata: {
        isActive: parsed.data.isActive,
        roleChanged: Boolean(parsed.data.role),
      },
      request,
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("[API /auth/users PATCH] Error:", error);
    return NextResponse.json({ error: "Gagal memperbarui akun." }, { status: 500 });
  }
}

/** DELETE: Tolak & hapus pendaftaran warga mandiri yang belum disetujui */
export async function DELETE(request: Request) {
  const session = await getSessionUser();
  if (!session || !hasRole(session.role, ["admin_rw", "ketua_rt", "sekretaris"])) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const userId = Number(searchParams.get("userId"));
  if (!Number.isInteger(userId) || userId <= 0 || userId === session.id) {
    return NextResponse.json({ error: "ID akun tidak valid." }, { status: 400 });
  }

  const target = await prisma.user.findUnique({ where: { id: userId } });
  if (!target) {
    return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
  }

  // Hapus akun (dan data resident jika belum pernah aktif/login)
  await prisma.$transaction(async (tx) => {
    await tx.user.delete({ where: { id: userId } });
    if (target.residentId && !target.isActive && !target.lastLoginAt) {
      await tx.resident.delete({ where: { id: target.residentId } }).catch(() => undefined);
    }
  });

  await recordAuditLog({
    userId: session.id,
    action: "REJECT_PENDING_REGISTRATION",
    entityType: "user",
    entityId: userId,
    metadata: { rejectedName: target.fullName, phone: target.phone },
    request,
  });

  return NextResponse.json({ success: true });
}
