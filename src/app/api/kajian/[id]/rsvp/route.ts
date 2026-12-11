import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthAndRole } from "@/lib/auth-server";
import { computeUserPseudonymId } from "@/lib/pseudonym";
import { recordAuditLog } from "@/lib/audit";
import { rsvpSchema, validateStrictInput } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: kajianId } = await context.params;
  const auth = await requireAuthAndRole(["JAMAAH"], {
    resourceType: "KAJIAN_RSVP",
    resourceId: kajianId,
    endpointPath: `/api/kajian/${kajianId}/rsvp`,
  });
  if (!auth.ok) return auth.response;

  let rawBody: unknown = {};
  const text = await request.text();
  if (text.trim().length > 0) {
    try {
      rawBody = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { error: "Payload JSON tidak valid." },
        { status: 400 }
      );
    }
  }

  const parsed = validateStrictInput(rsvpSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json(
      {
        error: parsed.error,
        forbiddenFields: parsed.forbiddenFields,
        code: "DATA_MINIMIZATION_REJECTED",
      },
      { status: 400 }
    );
  }

  const kajian = await prisma.kajian.findUnique({
    where: { id: kajianId },
    select: { id: true, title: true, participantCount: true },
  });
  if (!kajian) {
    return NextResponse.json(
      { error: "Agenda kajian tidak ditemukan." },
      { status: 404 }
    );
  }

  const userPseudonymId = computeUserPseudonymId(auth.user.id);
  const existing = await prisma.kajianRegistration.findUnique({
    where: {
      kajianId_userPseudonymId: { kajianId, userPseudonymId },
    },
  });

  if (existing) {
    return NextResponse.json({
      alreadyRegistered: true,
      kajianId,
      userPseudonymId,
      participantCount: kajian.participantCount,
    });
  }

  const [, updatedKajian] = await prisma.$transaction([
    prisma.kajianRegistration.create({
      data: {
        kajianId,
        userPseudonymId,
      },
    }),
    prisma.kajian.update({
      where: { id: kajianId },
      data: { participantCount: { increment: 1 } },
    }),
  ]);

  await recordAuditLog({
    targetUserId: auth.user.id,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "KAJIAN_RSVP",
    resourceType: "KAJIAN_REGISTRATION",
    resourceId: kajianId,
    detail: `RSVP kajian tercatat memakai pseudonim HMAC (${userPseudonymId.slice(0, 12)}...)`,
  });

  return NextResponse.json(
    {
      alreadyRegistered: false,
      kajianId,
      userPseudonymId,
      participantCount: updatedKajian.participantCount,
    },
    { status: 201 }
  );
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: kajianId } = await context.params;
  const auth = await requireAuthAndRole(["JAMAAH"], {
    resourceType: "KAJIAN_RSVP",
    resourceId: kajianId,
    endpointPath: `/api/kajian/${kajianId}/rsvp`,
  });
  if (!auth.ok) return auth.response;

  const userPseudonymId = computeUserPseudonymId(auth.user.id);
  const existing = await prisma.kajianRegistration.findUnique({
    where: {
      kajianId_userPseudonymId: { kajianId, userPseudonymId },
    },
  });

  if (!existing) {
    return NextResponse.json({ ok: true, removed: false });
  }

  const [, updatedKajian] = await prisma.$transaction([
    prisma.kajianRegistration.delete({ where: { id: existing.id } }),
    prisma.kajian.update({
      where: { id: kajianId },
      data: { participantCount: { decrement: 1 } },
    }),
  ]);

  return NextResponse.json({
    ok: true,
    removed: true,
    participantCount: Math.max(0, updatedKajian.participantCount),
  });
}
