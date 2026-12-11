import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthAndRole } from "@/lib/auth-server";
import { recordAuditLog } from "@/lib/audit";
import { kajianCreateSchema, validateStrictInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const kajians = await prisma.kajian.findMany({
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ kajians });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthAndRole(["TAKMIR"], {
    resourceType: "KAJIAN",
    endpointPath: "/api/kajian",
  });
  if (!auth.ok) return auth.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = validateStrictInput(kajianCreateSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const created = await prisma.kajian.create({
    data: {
      title: parsed.data.title,
      speaker: parsed.data.speaker,
      schedule: parsed.data.schedule,
      location: parsed.data.location,
      category: parsed.data.category,
      participantCount: 0,
    },
  });

  await recordAuditLog({
    targetUserId: null,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "CREATE_KAJIAN",
    resourceType: "KAJIAN",
    resourceId: created.id,
    detail: `Publikasi kajian baru: ${created.title}`,
  });

  return NextResponse.json({ kajian: created }, { status: 201 });
}
