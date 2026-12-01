import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hashPin, verifyPin } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const changePinSchema = z.object({
  currentPin: z.string().regex(/^\d{6}$/, "PIN lama harus 6 angka"),
  newPin: z.string().regex(/^\d{6}$/, "PIN baru harus 6 angka"),
});

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = changePinSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Format PIN tidak valid." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({ where: { id: session.id } });
    if (!user) {
      return NextResponse.json({ error: "Akun tidak ditemukan." }, { status: 404 });
    }

    const valid = await verifyPin(parsed.data.currentPin, user.pinHash);
    if (!valid) {
      return NextResponse.json(
        { error: "PIN lama tidak sesuai." },
        { status: 400 }
      );
    }

    if (parsed.data.currentPin === parsed.data.newPin) {
      return NextResponse.json(
        { error: "PIN baru tidak boleh sama dengan PIN lama." },
        { status: 400 }
      );
    }

    const newHash = await hashPin(parsed.data.newPin);
    await prisma.user.update({
      where: { id: user.id },
      data: { pinHash: newHash },
    });

    await recordAuditLog({
      userId: user.id,
      action: "CHANGE_PIN",
      entityType: "user",
      entityId: user.id,
      request,
    });

    return NextResponse.json({
      success: true,
      message: "PIN berhasil diperbarui.",
    });
  } catch (error) {
    console.error("[API /auth/change-pin] Error:", error);
    return NextResponse.json(
      { error: "Gagal mengubah PIN." },
      { status: 500 }
    );
  }
}
