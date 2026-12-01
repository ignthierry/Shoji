import { NextResponse } from "next/server";
import { z } from "zod";
import { GuestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canManageResidents, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

const createGuestSchema = z.object({
  hostHouseId: z.number().int().positive(),
  guestName: z.string().min(2, "Nama tamu wajib diisi").max(120),
  guestIdLast4: z.string().max(4).optional(),
  guestPhone: z.string().max(20).optional(),
  originAddress: z.string().min(2, "Asal kota/alamat tamu wajib diisi").max(200),
  arrivalDate: z.string().min(4),
  expectedDepartureDate: z.string().nullable().optional(),
  purpose: z.string().min(2, "Keperluan berkunjung wajib diisi").max(200),
});

const patchGuestSchema = z.object({
  id: z.number().int().positive(),
  status: z.enum(["menginap", "sudah_pulang"]),
});

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const isStaff = session.role !== "warga";
  const guests = await prisma.guestReport.findMany({
    where: isStaff
      ? undefined
      : session.houseId
      ? { hostHouseId: session.houseId }
      : { reportedById: session.id },
    orderBy: [{ status: "asc" }, { arrivalDate: "desc" }],
    take: 50,
    include: {
      hostHouse: { select: { fullAddress: true } },
      reportedBy: { select: { fullName: true } },
    },
  });

  return NextResponse.json({
    guests: guests.map((g) => ({
      id: g.id,
      hostHouseId: g.hostHouseId,
      hostHouseAddress: g.hostHouse.fullAddress,
      guestName: g.guestName,
      guestIdLast4: g.guestIdLast4,
      guestPhone: g.guestPhone,
      originAddress: g.originAddress,
      arrivalDate: g.arrivalDate.toISOString(),
      expectedDepartureDate: g.expectedDepartureDate
        ? g.expectedDepartureDate.toISOString()
        : null,
      purpose: g.purpose,
      status: g.status,
      reportedByName: g.reportedBy.fullName,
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
    const parsed = createGuestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Data tamu tidak valid." },
        { status: 400 }
      );
    }

    const isRtStaff = canManageResidents(session.role);
    if (!isRtStaff && session.houseId !== parsed.data.hostHouseId) {
      return NextResponse.json(
        { error: "Anda hanya dapat melaporkan tamu untuk alamat rumah Anda sendiri." },
        { status: 403 }
      );
    }

    const d = parsed.data;
    const created = await prisma.guestReport.create({
      data: {
        hostHouseId: d.hostHouseId,
        reportedById: session.id,
        guestName: d.guestName.trim(),
        guestIdLast4: d.guestIdLast4?.replace(/\D/g, "").slice(-4) || null,
        guestPhone: d.guestPhone?.trim() || null,
        originAddress: d.originAddress.trim(),
        arrivalDate: new Date(d.arrivalDate),
        expectedDepartureDate: d.expectedDepartureDate
          ? new Date(d.expectedDepartureDate)
          : null,
        purpose: d.purpose.trim(),
        status: "menginap",
      },
      include: {
        hostHouse: { select: { fullAddress: true } },
        reportedBy: { select: { fullName: true } },
      },
    });

    await recordAuditLog({
      userId: session.id,
      action: "CREATE_GUEST_REPORT",
      entityType: "guest_report",
      entityId: created.id,
      metadata: {
        hostHouseAddress: created.hostHouse.fullAddress,
        guestName: created.guestName,
      },
      request,
    });

    return NextResponse.json(
      {
        guest: {
          id: created.id,
          hostHouseId: created.hostHouseId,
          hostHouseAddress: created.hostHouse.fullAddress,
          guestName: created.guestName,
          guestIdLast4: created.guestIdLast4,
          guestPhone: created.guestPhone,
          originAddress: created.originAddress,
          arrivalDate: created.arrivalDate.toISOString(),
          expectedDepartureDate: created.expectedDepartureDate
            ? created.expectedDepartureDate.toISOString()
            : null,
          purpose: created.purpose,
          status: created.status,
          reportedByName: created.reportedBy.fullName,
        },
        message: "Laporan tamu menginap 1×24 jam berhasil dicatat!",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("[API /security/guests POST] Error:", error);
    return NextResponse.json(
      { error: "Gagal mencatat laporan tamu." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const body = await request.json();
  const parsed = patchGuestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Input tidak valid." }, { status: 400 });
  }

  const existing = await prisma.guestReport.findUnique({
    where: { id: parsed.data.id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Data tamu tidak ditemukan." }, { status: 404 });
  }

  if (
    !canManageResidents(session.role) &&
    session.houseId !== existing.hostHouseId
  ) {
    return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  }

  const updated = await prisma.guestReport.update({
    where: { id: parsed.data.id },
    data: { status: parsed.data.status as GuestStatus },
  });

  return NextResponse.json({ guest: updated });
}
