import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

interface AuditInput {
  userId?: number | null;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  metadata?: Record<string, unknown>;
  request?: Request;
}

/**
 * Mencatat aktivitas penting ke tabel audit_logs (login, ubah PIN, buka NIK,
 * verifikasi pembayaran, persetujuan surat). Sengaja tidak melempar error
 * agar kegagalan logging tidak memutus layanan warga.
 */
export async function recordAuditLog(input: AuditInput): Promise<void> {
  try {
    const ipAddress =
      input.request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      input.request?.headers.get("x-real-ip") ??
      null;
    const userAgent = input.request?.headers.get("user-agent")?.slice(0, 250) ?? null;

    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId != null ? String(input.entityId) : null,
        metadata: (input.metadata as Prisma.InputJsonValue | undefined) ?? undefined,
        ipAddress,
        userAgent,
      },
    });
  } catch (err) {
    console.error("[AuditLog] Gagal mencatat aktivitas:", err);
  }
}
