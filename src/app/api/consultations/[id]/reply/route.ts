import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { requireAuthAndRole } from "@/lib/auth-server";
import { consultationReplySchema, validateStrictInput } from "@/lib/validation";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: threadId } = await context.params;
  const auth = await requireAuthAndRole(["JAMAAH", "USTADZ"], {
    resourceType: "CONSULTATION",
    resourceId: threadId,
    endpointPath: `/api/consultations/${threadId}/reply`,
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

  const parsed = validateStrictInput(consultationReplySchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const parent = await prisma.consultation.findUnique({
    where: { id: threadId },
    select: {
      id: true,
      senderId: true,
      ustadzId: true,
      parentId: true,
    },
  });

  if (!parent) {
    return NextResponse.json(
      { error: "Utas konsultasi tidak ditemukan." },
      { status: 404 }
    );
  }

  const rootId = parent.parentId ?? parent.id;
  if (parent.senderId !== auth.user.id && parent.ustadzId !== auth.user.id) {
    await recordAuditLog({
      targetUserId: null,
      actorId: auth.user.id,
      actorRole: auth.user.role,
      actorAlias: auth.user.alias,
      action: "RBAC_FORBIDDEN_ATTEMPT",
      resourceType: "CONSULTATION",
      resourceId: rootId,
      detail: `Akses silang antar pengguna ditolak: ${auth.user.alias} mencoba membalas konsultasi pihak lain`,
    });
    return NextResponse.json(
      {
        error: "Anda tidak memiliki akses pada utas konsultasi ini.",
        code: "RBAC_FORBIDDEN",
      },
      { status: 403 }
    );
  }

  const reply = await prisma.consultation.create({
    data: {
      senderId: parent.senderId,
      ustadzId: parent.ustadzId,
      authorId: auth.user.id,
      parentId: rootId,
      ciphertext: parsed.data.ciphertext,
      iv: parsed.data.iv,
      wrappedKeyForSender: parsed.data.wrappedKeyForSender,
      wrappedKeyForUstadz: parsed.data.wrappedKeyForUstadz,
    },
    select: {
      id: true,
      senderId: true,
      ustadzId: true,
      authorId: true,
      parentId: true,
      ciphertext: true,
      iv: true,
      wrappedKeyForSender: true,
      wrappedKeyForUstadz: true,
      createdAt: true,
      sender: { select: { id: true, alias: true, publicKeyJwk: true } },
      ustadz: { select: { id: true, alias: true, publicKeyJwk: true } },
      author: { select: { id: true, alias: true, role: true } },
    },
  });

  await recordAuditLog({
    targetUserId: parent.senderId,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "REPLY_CONSULTATION",
    resourceType: "CONSULTATION",
    resourceId: reply.id,
    detail: `Balasan konsultasi E2EE ditambahkan pada utas ${rootId.slice(0, 8)}...`,
  });

  return NextResponse.json({ consultation: reply }, { status: 201 });
}
