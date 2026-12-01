import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  elderlyMode: z.boolean(),
});

export async function PATCH(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Belum login" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Input tidak valid" }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: session.id },
    data: { elderlyMode: parsed.data.elderlyMode },
  });

  return NextResponse.json({ elderlyMode: parsed.data.elderlyMode });
}
