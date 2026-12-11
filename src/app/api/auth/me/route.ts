import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth-server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ user: null });
  }

  const userRecord = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      encryptedPrivateKey: true,
    },
  });

  return NextResponse.json({
    user: session,
    encryptedPrivateKey: userRecord?.encryptedPrivateKey ?? null,
  });
}
