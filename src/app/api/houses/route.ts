import { NextResponse } from "next/server";
import { z } from "zod";
import { DuesTier, OccupancyStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canManageResidents, getSessionUser } from "@/lib/auth";
import { formatHouseAddress } from "@/lib/format";
import { recordAuditLog } from "@/lib/audit";

const createHouseSchema = z.object({
  blok: z.string().min(1, "Blok wajib diisi").max(10),
  noRumah: z.string().min(1, "Nomor rumah wajib diisi").max(10),
  occupancyStatus: z.enum(["tetap", "kontrak", "kos", "kosong"]).default("tetap"),
  duesTier: z.enum(["normal", "kontrak", "kos", "kosong"]).optional(),
  notes: z.string().max(500).optional(),
});

const patchHouseSchema = z.object({
  id: z.number().int().positive(),
  occupancyStatus: z.enum(["tetap", "kontrak", "kos", "kosong"]),
  duesTier: z.enum(["normal", "kontrak", "kos", "kosong"]).optional(),
  notes: z.string().max(500).nullable().optional(),
});

function defaultDuesTier(status: OccupancyStatus): DuesTier {
  if (status === "tetap") return "normal";
  return status;
}

/** GET: Daftar rumah + ringkasan per blok (EA–EJ) */
export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const blok = searchParams.get("blok")?.trim().toUpperCase() || "";
  const status = searchParams.get("status")?.trim() || "";
  const q = searchParams.get("q")?.trim() || "";

  const where: Record<string, unknown> = {};
  if (blok && blok !== "SEMUA") {
    where.blok = blok;
  }
  if (status && ["tetap", "kontrak", "kos", "kosong"].includes(status)) {
    where.occupancyStatus = status as OccupancyStatus;
  }
  if (q) {
    where.OR = [
      { fullAddress: { contains: q } },
      {
        households: {
          some: {
            OR: [
              { headOfFamilyName: { contains: q } },
              { residents: { some: { fullName: { contains: q } } } },
            ],
          },
        },
      },
    ];
  }

  const isStaff = session.role !== "warga";

  const [houses, blockGroups] = await Promise.all([
    prisma.house.findMany({
      where,
      orderBy: [{ blok: "asc" }, { noRumah: "asc" }],
      include: {
        households: {
          where: { isActive: true },
          include: {
            residents: {
              where: { residencyStatus: "aktif" },
              orderBy: { id: "asc" },
              select: {
                id: true,
                fullName: true,
                nikMasked: true,
                gender: true,
                birthPlace: true,
                birthDate: true,
                religion: true,
                maritalStatus: true,
                education: true,
                occupation: true,
                familyRelation: true,
                phone: true,
                hidePhoneInDirectory: true,
                residencyStatus: true,
              },
            },
          },
        },
      },
    }),
    prisma.house.groupBy({
      by: ["blok"],
      _count: { id: true },
      orderBy: { blok: "asc" },
    }),
  ]);

  // Lindungi privasi nomor HP warga pada tampilan Buku Saku untuk sesama warga
  const sanitizedHouses = houses.map((h) => ({
    id: h.id,
    rtNumber: h.rtNumber,
    blok: h.blok,
    noRumah: h.noRumah,
    fullAddress: h.fullAddress,
    occupancyStatus: h.occupancyStatus,
    duesTier: h.duesTier,
    notes: h.notes,
    households: h.households.map((hh) => ({
      id: hh.id,
      noKkMasked: hh.noKkMasked,
      headOfFamilyName: hh.headOfFamilyName,
      moveInDate: hh.moveInDate ? hh.moveInDate.toISOString() : null,
      residents: hh.residents.map((r) => {
        const isOwnHouse = session.houseId === h.id;
        return {
          ...r,
          birthDate: r.birthDate ? r.birthDate.toISOString() : null,
          phone:
            isStaff || isOwnHouse || !r.hidePhoneInDirectory ? r.phone : null,
        };
      }),
    })),
  }));

  return NextResponse.json({
    houses: sanitizedHouses,
    blocks: blockGroups.map((b) => ({ blok: b.blok, count: b._count.id })),
  });
}

/** POST: Tambah Master Rumah baru */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageResidents(session.role)) {
    return NextResponse.json(
      { error: "Hanya Ketua RT atau Sekretaris yang dapat menambah Master Rumah." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createHouseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data rumah tidak valid." },
        { status: 400 }
      );
    }

    const blok = parsed.data.blok.trim().toUpperCase();
    const noRumah = parsed.data.noRumah.trim().padStart(2, "0");
    const fullAddress = formatHouseAddress(blok, noRumah);

    const existing = await prisma.house.findUnique({
      where: {
        rtNumber_blok_noRumah: { rtNumber: "27", blok, noRumah },
      },
    });
    if (existing) {
      return NextResponse.json(
        { error: `Rumah ${fullAddress} sudah terdaftar di RT 27.` },
        { status: 409 }
      );
    }

    const created = await prisma.house.create({
      data: {
        rtNumber: "27",
        blok,
        noRumah,
        fullAddress,
        occupancyStatus: parsed.data.occupancyStatus,
        duesTier:
          parsed.data.duesTier ?? defaultDuesTier(parsed.data.occupancyStatus),
        notes: parsed.data.notes ?? null,
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "CREATE_HOUSE",
      entityType: "house",
      entityId: created.id,
      metadata: { fullAddress },
      request,
    });

    return NextResponse.json({ house: created }, { status: 201 });
  } catch (error) {
    console.error("[API /houses POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal menambahkan data rumah." },
      { status: 500 }
    );
  }
}

/** PATCH: Ubah status hunian / tarif / catatan rumah */
export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session || !canManageResidents(session.role)) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = patchHouseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Input tidak valid." },
        { status: 400 }
      );
    }

    const updated = await prisma.house.update({
      where: { id: parsed.data.id },
      data: {
        occupancyStatus: parsed.data.occupancyStatus,
        duesTier:
          parsed.data.duesTier ?? defaultDuesTier(parsed.data.occupancyStatus),
        notes: parsed.data.notes ?? undefined,
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "UPDATE_HOUSE",
      entityType: "house",
      entityId: updated.id,
      metadata: {
        fullAddress: updated.fullAddress,
        occupancyStatus: updated.occupancyStatus,
      },
      request,
    });

    return NextResponse.json({ house: updated });
  } catch (error) {
    console.error("[API /houses PATCH] Error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data rumah." },
      { status: 500 }
    );
  }
}
