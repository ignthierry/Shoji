import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (user) {
    await recordAuditLog({
      userId: user.id,
      action: "LOGOUT",
      entityType: "user",
      entityId: user.id,
      request,
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ success: true });
}
