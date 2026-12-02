import { NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  canManageResidents,
  getSessionUser,
  hashPin,
  normalizePhone,
} from "@/lib/auth";
import {
  createBlindIndex,
  encryptSensitive,
  maskIdentityNumber,
  sanitizeNumericId,
} from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

const createResidentSchema = z.object({
  houseId: z.number().int().positive("Pilih alamat rumah terlebih dahulu"),
  householdId: z.number().int().positive().nullable().optional(),
  noKk: z.string().optional(),
  nik: z
    .string()
    .refine(
      (v) => sanitizeNumericId(v).length === 16,
      "NIK wajib tepat 16 digit angka"
    ),
  fullName: z.string().min(2, "Nama lengkap minimal 2 karakter").max(120),
  birthPlace: z.string().max(80).optional().default("Sidoarjo"),
  birthDate: z.string().optional(),
  gender: z.enum(["L", "P"]).default("L"),
  religion: z.string().max(40).optional().default("Islam"),
  maritalStatus: z.string().max(40).optional().default("Kawin"),
  education: z.string().max(60).optional().default("SMA"),
  occupation: z.string().max(80).optional().default("Swasta"),
  familyRelation: z
    .enum([
      "kepala_keluarga",
      "istri",
      "anak",
      "orang_tua",
      "famili_lain",
      "penghuni",
    ])
    .default("kepala_keluarga"),
  phone: z.string().max(20).optional(),
  hidePhoneInDirectory: z.boolean().optional().default(true),
  createLoginAccount: z.boolean().optional().default(false),
  loginPin: z.string().optional(),
});

const patchResidentSchema = z.object({
  id: z.number().int().positive(),
  fullName: z.string().min(2).max(120).optional(),
  birthPlace: z.string().max(80).nullable().optional(),
  birthDate: z.string().nullable().optional(),
  gender: z.enum(["L", "P"]).optional(),
  religion: z.string().max(40).nullable().optional(),
  maritalStatus: z.string().max(40).nullable().optional(),
  education: z.string().max(60).nullable().optional(),
  occupation: z.string().max(80).nullable().optional(),
  familyRelation: z
    .enum([
      "kepala_keluarga",
      "istri",
      "anak",
      "orang_tua",
      "famili_lain",
      "penghuni",
    ])
    .optional(),
  phone: z.string().max(20).nullable().optional(),
  hidePhoneInDirectory: z.boolean().optional(),
});

/** GET: Pencarian & filter warga (mendukung pencarian nama, alamat, atau 16 digit NIK via Blind Index) */
export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim() || "";
  const blok = searchParams.get("blok")?.trim().toUpperCase() || "";
  const residencyStatus = searchParams.get("residencyStatus")?.trim() || "aktif";
  const take = Math.min(Number(searchParams.get("take") ?? "60"), 200);

  const where: Prisma.ResidentWhereInput = {};

  if (
    residencyStatus &&
    ["aktif", "pindah", "meninggal"].includes(residencyStatus)
  ) {
    where.residencyStatus = residencyStatus as "aktif" | "pindah" | "meninggal";
  }

  if (blok && blok !== "SEMUA") {
    where.household = { house: { blok } };
  }

  if (q) {
    const cleanDigits = sanitizeNumericId(q);
    const orClauses: Prisma.ResidentWhereInput[] = [
      { fullName: { contains: q } },
      { occupation: { contains: q } },
      { household: { house: { fullAddress: { contains: q } } } },
    ];
    // Jika pengguna memasukkan 16 digit angka, cari tepat lewat Blind Index HMAC-SHA256
    if (cleanDigits.length === 16) {
      orClauses.push({ nikHash: createBlindIndex(cleanDigits) });
      orClauses.push({
        household: { noKkHash: createBlindIndex(cleanDigits) },
      });
    }
    where.OR = orClauses;
  }

  const isStaff = session.role !== "warga";

  const [residents, totalCount] = await Promise.all([
    prisma.resident.findMany({
      where,
      take,
      orderBy: [
        { household: { house: { blok: "asc" } } },
        { household: { house: { noRumah: "asc" } } },
        { id: "asc" },
      ],
      select: {
        id: true,
        fullName: true,
        nikMasked: true,
        birthPlace: true,
        birthDate: true,
        gender: true,
        religion: true,
        maritalStatus: true,
        education: true,
        occupation: true,
        familyRelation: true,
        phone: true,
        hidePhoneInDirectory: true,
        residencyStatus: true,
        household: {
          select: {
            id: true,
            noKkMasked: true,
            headOfFamilyName: true,
            house: {
              select: {
                id: true,
                blok: true,
                noRumah: true,
                fullAddress: true,
                occupancyStatus: true,
              },
            },
          },
        },
        userAccount: {
          select: { id: true, phone: true, role: true, isActive: true },
        },
      },
    }),
    prisma.resident.count({ where }),
  ]);

  const sanitized = residents.map((r) => {
    const isOwnHouse = session.houseId === r.household.house.id;
    return {
      ...r,
      birthDate: r.birthDate ? r.birthDate.toISOString() : null,
      phone: isStaff || isOwnHouse || !r.hidePhoneInDirectory ? r.phone : null,
    };
  });

  return NextResponse.json({ residents: sanitized, totalCount });
}

/** POST: Tambah Master KK & Anggota Warga Detail (Pengurus RT atau Warga tambah anggota KK sendiri) */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = createResidentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data warga tidak valid." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const isStaffManager = canManageResidents(session.role);
    const isOwnHouseMemberAdd =
      session.houseId !== null && session.houseId === d.houseId;

    if (!isStaffManager && !isOwnHouseMemberAdd) {
      return NextResponse.json(
        { error: "Anda hanya dapat menambahkan anggota keluarga pada rumah Anda sendiri." },
        { status: 403 }
      );
    }

    const cleanNik = sanitizeNumericId(d.nik);
    const nikHash = createBlindIndex(cleanNik);

    const dupNik = await prisma.resident.findUnique({ where: { nikHash } });
    if (dupNik) {
      return NextResponse.json(
        { error: "NIK tersebut sudah terdaftar pada warga lain." },
        { status: 409 }
      );
    }

    // Tentukan atau buat Kartu Keluarga (Household)
    let householdId = d.householdId ?? null;
    if (!householdId && !isStaffManager && session.houseId) {
      // Warga biasa otomatis menautkan anggota baru ke KK aktif di rumahnya
      const ownKk = await prisma.household.findFirst({
        where: { houseId: session.houseId, isActive: true },
        orderBy: { id: "asc" },
      });
      if (ownKk) householdId = ownKk.id;
    }
    if (!householdId) {
      const cleanKk = sanitizeNumericId(d.noKk ?? "");
      if (cleanKk.length !== 16) {
        return NextResponse.json(
          { error: "Nomor KK wajib 16 digit angka jika membuat KK baru." },
          { status: 400 }
        );
      }

      const kkHash = createBlindIndex(cleanKk);
      const existingKk = await prisma.household.findUnique({
        where: { noKkHash: kkHash },
      });

      if (existingKk) {
        householdId = existingKk.id;
      } else {
        const createdKk = await prisma.household.create({
          data: {
            houseId: d.houseId,
            noKkEncrypted: encryptSensitive(cleanKk),
            noKkHash: kkHash,
            noKkMasked: maskIdentityNumber(cleanKk),
            headOfFamilyName: d.fullName.trim(),
            moveInDate: new Date(),
          },
        });
        householdId = createdKk.id;
      }
    }

    const cleanPhone = d.phone ? normalizePhone(d.phone) : null;

    const resident = await prisma.resident.create({
      data: {
        householdId,
        nikEncrypted: encryptSensitive(cleanNik),
        nikHash,
        nikMasked: maskIdentityNumber(cleanNik),
        fullName: d.fullName.trim(),
        birthPlace: d.birthPlace?.trim() || null,
        birthDate: d.birthDate ? new Date(d.birthDate) : null,
        gender: d.gender,
        religion: d.religion || null,
        maritalStatus: d.maritalStatus || null,
        education: d.education || null,
        occupation: d.occupation || null,
        familyRelation: d.familyRelation,
        phone: cleanPhone,
        hidePhoneInDirectory: d.hidePhoneInDirectory,
        residencyStatus: "aktif",
      },
      include: {
        household: { include: { house: true } },
      },
    });

    // Jika rumah sebelumnya berstatus kosong, otomatis ubah menjadi tetap
    if (resident.household.house.occupancyStatus === "kosong") {
      await prisma.house.update({
        where: { id: d.houseId },
        data: { occupancyStatus: "tetap", duesTier: "normal" },
      });
    }

    // Catat mutasi warga datang otomatis
    await prisma.residentMutation.create({
      data: {
        residentId: resident.id,
        houseId: d.houseId,
        mutationType: "datang",
        mutationDate: new Date(),
        originOrDestination: "Pendaftaran data warga RT 27",
        recordedById: session.id,
      },
    });

    // Opsi langsung buat akun login warga (khusus pengurus)
    let loginCreated = false;
    if (isStaffManager && d.createLoginAccount && cleanPhone) {
      const pinToUse =
        d.loginPin && /^\d{6}$/.test(d.loginPin) ? d.loginPin : "123456";
      const dupPhone = await prisma.user.findUnique({
        where: { phone: cleanPhone },
      });
      if (!dupPhone) {
        await prisma.user.create({
          data: {
            residentId: resident.id,
            fullName: resident.fullName,
            phone: cleanPhone,
            pinHash: await hashPin(pinToUse),
            role: "warga",
            isActive: true,
          },
        });
        loginCreated = true;
      }
    }

    await recordAuditLog({
      userId: session.id,
      action: "CREATE_RESIDENT",
      entityType: "resident",
      entityId: resident.id,
      metadata: {
        houseAddress: resident.household.house.fullAddress,
        loginCreated,
      },
      request,
    });

    return NextResponse.json(
      { resident, loginCreated },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /residents POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan data warga." },
      { status: 500 }
    );
  }
}

/** PATCH: Perbarui detail data warga */
export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = patchResidentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tidak valid." },
        { status: 400 }
      );
    }

    const { id, ...fields } = parsed.data;
    const isEditor = canManageResidents(session.role);

    const targetResident = await prisma.resident.findUnique({
      where: { id },
      include: { household: true },
    });
    if (!targetResident) {
      return NextResponse.json({ error: "Warga tidak ditemukan." }, { status: 404 });
    }

    const isOwnHousehold =
      session.houseId !== null &&
      session.houseId === targetResident.household.houseId;

    if (!isEditor && !isOwnHousehold) {
      return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
    }

    const updateData: Prisma.ResidentUpdateInput = {
      fullName: fields.fullName,
      birthPlace: fields.birthPlace,
      birthDate: fields.birthDate ? new Date(fields.birthDate) : undefined,
      gender: fields.gender,
      religion: fields.religion,
      maritalStatus: fields.maritalStatus,
      education: fields.education,
      occupation: fields.occupation,
      familyRelation: fields.familyRelation,
      phone: fields.phone ? normalizePhone(fields.phone) : fields.phone,
      hidePhoneInDirectory: fields.hidePhoneInDirectory,
    };

    const updated = await prisma.resident.update({
      where: { id },
      data: updateData,
    });

    await recordAuditLog({
      userId: session.id,
      action: "UPDATE_RESIDENT",
      entityType: "resident",
      entityId: updated.id,
      request,
    });

    return NextResponse.json({ resident: updated });
  } catch (error) {
    console.error("[API /residents PATCH] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data warga." },
      { status: 500 }
    );
  }
}
