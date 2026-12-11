import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { requireAuthAndRole } from "@/lib/auth-server";
import { consultationCreateSchema, validateStrictInput } from "@/lib/validation";

export async function GET() {
  const auth = await requireAuthAndRole(["JAMAAH", "USTADZ"], {
    resourceType: "CONSULTATION",
    endpointPath: "/api/consultations",
  });
  if (!auth.ok) return auth.response;

  const whereClause =
    auth.user.role === "JAMAAH"
      ? { senderId: auth.user.id }
      : { ustadzId: auth.user.id };

  const consultations = await prisma.consultation.findMany({
    where: whereClause,
    orderBy: { createdAt: "asc" },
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

  return NextResponse.json({ consultations });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthAndRole(["JAMAAH"], {
    resourceType: "CONSULTATION",
    endpointPath: "/api/consultations",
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

  const parsed = validateStrictInput(consultationCreateSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const ustadz = await prisma.user.findUnique({
    where: { id: parsed.data.ustadzId },
    select: { id: true, alias: true, role: true, publicKeyJwk: true },
  });
  if (!ustadz || ustadz.role !== "USTADZ" || !ustadz.publicKeyJwk) {
    return NextResponse.json(
      { error: "Ustadz konselor tujuan tidak ditemukan atau belum memiliki kunci E2EE." },
      { status: 404 }
    );
  }

  const created = await prisma.consultation.create({
    data: {
      senderId: auth.user.id,
      ustadzId: ustadz.id,
      authorId: auth.user.id,
      parentId: null,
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
    targetUserId: auth.user.id,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "CREATE_CONSULTATION",
    resourceType: "CONSULTATION",
    resourceId: created.id,
    detail: `Konsultasi E2EE baru dikirim ke ${ustadz.alias} (server hanya menerima ciphertext)`,
  });

  return NextResponse.json({ consultation: created }, { status: 201 });
}
