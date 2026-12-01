import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { UserRole } from "@prisma/client";
import { prisma } from "./prisma";
import { ROLE_LABELS, type SessionUser } from "./roles";

export { ROLE_LABELS, type SessionUser };

export const SESSION_COOKIE_NAME = "shoji_session";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 hari (ramah warga/lansia agar tidak sering login ulang)

function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("JWT_SECRET belum dikonfigurasi dengan benar di .env");
  }
  return new TextEncoder().encode(secret);
}

/**
 * Normalisasi nomor HP Indonesia agar warga/lansia bebas mengetik
 * format "0812-3456-7890", "+62 812...", atau "62812..." -> selalu jadi "0812..."
 */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.startsWith("62")) {
    return "0" + digits.slice(2);
  }
  if (digits.startsWith("8")) {
    return "0" + digits;
  }
  return digits;
}

export async function hashPin(pin: string): Promise<string> {
  return bcrypt.hash(pin, 10);
}

export async function verifyPin(pin: string, hash: string): Promise<boolean> {
  return bcrypt.compare(pin, hash);
}

export async function createSessionToken(payload: {
  userId: number;
  role: UserRole;
}): Promise<string> {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(payload.userId))
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getJwtSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: number; role: UserRole } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (!payload.sub || !payload.role) return null;
    return {
      userId: Number(payload.sub),
      role: payload.role as UserRole,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Ambil sesi pengguna aktif langsung terverifikasi terhadap database
 * (memastikan akun nonaktif langsung tertolak).
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const decoded = await verifySessionToken(token);
  if (!decoded) return null;

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: {
      id: true,
      fullName: true,
      phone: true,
      role: true,
      isActive: true,
      elderlyMode: true,
      residentId: true,
      resident: {
        select: {
          household: {
            select: {
              house: {
                select: {
                  id: true,
                  fullAddress: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!user || !user.isActive) return null;

  return {
    id: user.id,
    fullName: user.fullName,
    phone: user.phone,
    role: user.role,
    elderlyMode: user.elderlyMode,
    residentId: user.residentId,
    houseId: user.resident?.household?.house?.id ?? null,
    houseAddress: user.resident?.household?.house?.fullAddress ?? null,
  };
}

/** Helper pembatasan hak akses (RBAC) */
export function hasRole(role: UserRole, allowed: UserRole[]): boolean {
  return allowed.includes(role);
}

export function isManagementRole(role: UserRole): boolean {
  return role !== "warga";
}

export function canManageResidents(role: UserRole): boolean {
  return hasRole(role, ["ketua_rt", "sekretaris"]);
}

export function canManageDues(role: UserRole): boolean {
  return hasRole(role, ["bendahara", "ketua_rt"]);
}

export function canApproveLetterRt(role: UserRole): boolean {
  return hasRole(role, ["ketua_rt", "sekretaris"]);
}

export function canApproveLetterRw(role: UserRole): boolean {
  return hasRole(role, ["admin_rw"]);
}
