import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hasRole } from "@/lib/auth";
import { decryptSensitive } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

/**
 * POST /api/residents/[id]/decrypt
 * Mendekripsi NIK dan No. KK asli khusus peran berwenang (Admin RW, Ketua RT,
 * Sekretaris) atau keluarga warga yang bersangkutan. Setiap akses WAJIB dicatat di audit_logs.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });
  }

  const { id } = await context.params;
  const residentId = Number(id);
  if (!Number.isInteger(residentId) || residentId <= 0) {
    return NextResponse.json({ error: "ID warga tidak valid." }, { status: 400 });
  }

  const resident = await prisma.resident.findUnique({
    where: { id: residentId },
    include: {
      household: {
        include: { house: true },
      },
    },
  });

  if (!resident) {
    return NextResponse.json({ error: "Warga tidak ditemukan." }, { status: 404 });
  }

  const isAuthorizedStaff = hasRole(session.role, [
    "admin_rw",
    "ketua_rt",
    "sekretaris",
  ]);
  const isOwnFamily =
    session.houseId !== null && session.houseId === resident.household.houseId;

  if (!isAuthorizedStaff && !isOwnFamily) {
    return NextResponse.json(
      { error: "Anda tidak memiliki izin membuka NIK & No. KK warga ini." },
      { status: 403 }
    );
  }

  try {
    const nik = decryptSensitive(resident.nikEncrypted);
    const noKk = decryptSensitive(resident.household.noKkEncrypted);

    await recordAuditLog({
      userId: session.id,
      action: "VIEW_DECRYPTED_IDENTITY",
      entityType: "resident",
      entityId: resident.id,
      metadata: {
        houseAddress: resident.household.house.fullAddress,
        residentName: resident.fullName,
      },
      request,
    });

    return NextResponse.json({ nik, noKk });
  } catch (error) {
    console.error("[API /residents/decrypt] Error:", error);
    return NextResponse.json(
      { error: "Gagal mendekripsi data identitas." },
      { status: 500 }
    );
  }
}
