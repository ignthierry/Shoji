import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  normalizePhone,
  setSessionCookie,
  verifyPin,
} from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const loginSchema = z.object({
  phone: z.string().min(8, "Masukkan nomor HP yang valid"),
  pin: z
    .string()
    .regex(/^\d{6}$/, "PIN harus terdiri dari 6 angka"),
});

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MINUTES = 10;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data login tidak valid." },
        { status: 400 }
      );
    }

    const phone = normalizePhone(parsed.data.phone);
    const { pin } = parsed.data;

    const user = await prisma.user.findUnique({
      where: { phone },
      include: {
        resident: {
          include: {
            household: {
              include: { house: true },
            },
          },
        },
      },
    });

    if (!user) {
      await recordAuditLog({
        action: "LOGIN_FAILED_UNKNOWN_PHONE",
        entityType: "user",
        metadata: { phoneMasked: `${phone.slice(0, 4)}****${phone.slice(-2)}` },
        request,
      });
      return NextResponse.json(
        { error: "Nomor HP atau PIN salah. Periksa kembali data Anda." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        {
          error: !user.lastLoginAt
            ? "Akun Anda sedang menunggu persetujuan Ketua RT 27 / Sekretaris. Silakan hubungi pengurus RT untuk aktivasi."
            : "Akun Anda sedang dinonaktifkan. Silakan hubungi Ketua RT atau Sekretaris RT 27.",
        },
        { status: 403 }
      );
    }

    // Cek apakah akun sedang terkunci sementara akibat salah PIN berulang
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minutesLeft = Math.ceil(
        (user.lockedUntil.getTime() - Date.now()) / 60000
      );
      return NextResponse.json(
        {
          error: `Terlalu banyak percobaan salah PIN. Coba lagi dalam ${minutesLeft} menit atau hubungi pengurus RT.`,
        },
        { status: 429 }
      );
    }

    const isPinValid = await verifyPin(pin, user.pinHash);
    if (!isPinValid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;

      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : nextAttempts,
          lockedUntil: shouldLock
            ? new Date(Date.now() + LOCK_DURATION_MINUTES * 60 * 1000)
            : null,
        },
      });

      await recordAuditLog({
        userId: user.id,
        action: shouldLock ? "LOGIN_LOCKED" : "LOGIN_FAILED_WRONG_PIN",
        entityType: "user",
        entityId: user.id,
        metadata: { attempts: nextAttempts },
        request,
      });

      return NextResponse.json(
        {
          error: shouldLock
            ? `PIN salah ${MAX_FAILED_ATTEMPTS} kali. Akun dikunci selama ${LOCK_DURATION_MINUTES} menit demi keamanan.`
            : `PIN salah. Sisa percobaan: ${MAX_FAILED_ATTEMPTS - nextAttempts} kali.`,
        },
        { status: 401 }
      );
    }

    // Login berhasil -> reset counter & buat cookie sesi HttpOnly
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const token = await createSessionToken({
      userId: user.id,
      role: user.role,
    });
    await setSessionCookie(token);

    await recordAuditLog({
      userId: user.id,
      action: "LOGIN_SUCCESS",
      entityType: "user",
      entityId: user.id,
      request,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        elderlyMode: user.elderlyMode,
        houseAddress: user.resident?.household?.house?.fullAddress ?? null,
      },
    });
  } catch (error) {
    console.error("[API /auth/login] Error:", error);
    return NextResponse.json(
      { error: "Terjadi gangguan server saat masuk. Coba beberapa saat lagi." },
      { status: 500 }
    );
  }
}
