import { NextResponse } from "next/server";
import { z } from "zod";
import { DuesTier, OccupancyStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPin, normalizePhone } from "@/lib/auth";
import {
  createBlindIndex,
  encryptSensitive,
  maskIdentityNumber,
  sanitizeNumericId,
} from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

const registerSchema = z.object({
  houseId: z.number().int().positive("Pilih alamat rumah Anda (Blok EA–EJ)"),
  occupancyStatus: z.enum(["tetap", "kontrak", "kos"]).default("tetap"),
  fullName: z.string().min(2, "Nama lengkap minimal 2 karakter").max(120),
  phone: z.string().min(8, "Masukkan nomor HP WhatsApp yang valid").max(20),
  pin: z.string().regex(/^\d{6}$/, "PIN harus terdiri dari tepat 6 angka"),
  noKk: z
    .string()
    .refine(
      (v) => sanitizeNumericId(v).length === 16,
      "Nomor KK wajib tepat 16 digit angka"
    ),
  nik: z
    .string()
    .refine(
      (v) => sanitizeNumericId(v).length === 16,
      "NIK wajib tepat 16 digit angka"
    ),
  gender: z.enum(["L", "P"]).default("L"),
  occupation: z.string().max(80).optional().default(""),
  birthPlace: z.string().max(80).optional().default("Sidoarjo"),
  birthDate: z.string().optional(),
});

/**
 * GET /api/auth/register
 * Endpoint publik khusus mengembalikan daftar alamat rumah (Blok EA–EJ)
 * untuk pilihan pendaftaran warga mandiri — tanpa data pribadi apa pun.
 */
export async function GET() {
  const houses = await prisma.house.findMany({
    orderBy: [{ blok: "asc" }, { noRumah: "asc" }],
    select: {
      id: true,
      blok: true,
      noRumah: true,
      fullAddress: true,
    },
  });
  return NextResponse.json({ houses });
}

/**
 * POST /api/auth/register
 * Pendaftaran mandiri warga RT 27. Akun dibuat dengan role = "warga" dan
 * isActive = false (menunggu validasi 1 klik oleh Ketua RT / Sekretaris / Admin RW).
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data pendaftaran tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const phone = normalizePhone(d.phone);
    const cleanNik = sanitizeNumericId(d.nik);
    const cleanKk = sanitizeNumericId(d.noKk);
    const nikHash = createBlindIndex(cleanNik);
    const kkHash = createBlindIndex(cleanKk);

    const [dupPhone, dupNik, house] = await Promise.all([
      prisma.user.findUnique({ where: { phone } }),
      prisma.resident.findUnique({ where: { nikHash } }),
      prisma.house.findUnique({ where: { id: d.houseId } }),
    ]);

    if (!house) {
      return NextResponse.json(
        { error: "Alamat rumah tidak ditemukan di RT 27." },
        { status: 404 }
      );
    }
    if (dupPhone) {
      return NextResponse.json(
        { error: "Nomor HP tersebut sudah terdaftar. Silakan masuk atau hubungi pengurus RT." },
        { status: 409 }
      );
    }
    if (dupNik) {
      return NextResponse.json(
        { error: "NIK tersebut sudah terdaftar. Jika belum punya akun, hubungi pengurus RT." },
        { status: 409 }
      );
    }

    const pinHash = await hashPin(d.pin);

    const createdUser = await prisma.$transaction(async (tx) => {
      // Gunakan KK yang sudah ada jika nomor KK sama, atau buat KK baru terenkripsi
      let household = await tx.household.findUnique({
        where: { noKkHash: kkHash },
      });
      if (!household) {
        household = await tx.household.create({
          data: {
            houseId: house.id,
            noKkEncrypted: encryptSensitive(cleanKk),
            noKkHash: kkHash,
            noKkMasked: maskIdentityNumber(cleanKk),
            headOfFamilyName: d.fullName.trim(),
            moveInDate: new Date(),
            isActive: true,
          },
        });
      }

      const resident = await tx.resident.create({
        data: {
          householdId: household.id,
          nikEncrypted: encryptSensitive(cleanNik),
          nikHash,
          nikMasked: maskIdentityNumber(cleanNik),
          fullName: d.fullName.trim(),
          birthPlace: d.birthPlace?.trim() || "Sidoarjo",
          birthDate: d.birthDate ? new Date(d.birthDate) : null,
          gender: d.gender,
          occupation: d.occupation?.trim() || null,
          familyRelation: "kepala_keluarga",
          phone,
          hidePhoneInDirectory: true,
          residencyStatus: "aktif",
        },
      });

      // Jika rumah masih berstatus kosong, perbarui sesuai status tinggal warga
      if (house.occupancyStatus === "kosong") {
        const tier: DuesTier =
          d.occupancyStatus === "tetap" ? "normal" : d.occupancyStatus;
        await tx.house.update({
          where: { id: house.id },
          data: {
            occupancyStatus: d.occupancyStatus as OccupancyStatus,
            duesTier: tier,
          },
        });
      }

      // Akun dibuat NONAKTIF (isActive: false) sampai divalidasi pengurus RT 27
      return tx.user.create({
        data: {
          residentId: resident.id,
          fullName: d.fullName.trim(),
          phone,
          pinHash,
          role: "warga",
          isActive: false,
        },
      });
    });

    await recordAuditLog({
      userId: createdUser.id,
      action: "SELF_REGISTER_PENDING",
      entityType: "user",
      entityId: createdUser.id,
      metadata: {
        houseAddress: house.fullAddress,
        occupancyStatus: d.occupancyStatus,
      },
      request,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Pendaftaran untuk ${house.fullAddress} berhasil dikirim! Akun Anda akan aktif setelah divalidasi oleh Ketua RT 27 / Sekretaris.`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /auth/register POST] Error:", error);
    return NextResponse.json(
      { error: "Terjadi gangguan saat mendaftar. Coba beberapa saat lagi." },
      { status: 500 }
    );
  }
}
