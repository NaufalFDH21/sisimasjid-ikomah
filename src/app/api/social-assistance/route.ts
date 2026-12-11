import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { requireAuthAndRole } from "@/lib/auth-server";
import { assistanceCreateSchema, validateStrictInput } from "@/lib/validation";

export async function GET() {
  const auth = await requireAuthAndRole(["JAMAAH", "SOSIAL_DKM"], {
    resourceType: "SOCIAL_ASSISTANCE",
    endpointPath: "/api/social-assistance",
  });
  if (!auth.ok) return auth.response;

  if (auth.user.role === "JAMAAH") {
    const items = await prisma.socialAssistance.findMany({
      where: { applicantId: auth.user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        applicantId: true,
        assignedDkmId: true,
        ciphertext: true,
        iv: true,
        wrappedKeyForApplicant: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        applicant: { select: { id: true, alias: true } },
        assignedDkm: { select: { id: true, alias: true } },
      },
    });
    return NextResponse.json({ items });
  }

  // For SOSIAL_DKM list view, withhold full wrappedKeyForDkm/ciphertext until
  // the officer explicitly opens GET /api/social-assistance/[id], which guarantees
  // READ_ASSISTANCE_FILE is written to the immutable AuditLog on every decryption.
  const rows = await prisma.socialAssistance.findMany({
    where: { assignedDkmId: auth.user.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      applicantId: true,
      assignedDkmId: true,
      ciphertext: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      applicant: { select: { id: true, alias: true } },
      assignedDkm: { select: { id: true, alias: true } },
    },
  });

  const items = rows.map((row) => ({
    id: row.id,
    applicantId: row.applicantId,
    assignedDkmId: row.assignedDkmId,
    ciphertextPreview: `${row.ciphertext.slice(0, 32)}...`,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    applicant: row.applicant,
    assignedDkm: row.assignedDkm,
  }));

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthAndRole(["JAMAAH"], {
    resourceType: "SOCIAL_ASSISTANCE",
    endpointPath: "/api/social-assistance",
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

  const parsed = validateStrictInput(assistanceCreateSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const dkm = await prisma.user.findUnique({
    where: { id: parsed.data.assignedDkmId },
    select: { id: true, alias: true, role: true, publicKeyJwk: true },
  });
  if (!dkm || dkm.role !== "SOSIAL_DKM" || !dkm.publicKeyJwk) {
    return NextResponse.json(
      { error: "Petugas Divisi Sosial DKM tujuan tidak ditemukan atau belum memiliki kunci E2EE." },
      { status: 404 }
    );
  }

  const created = await prisma.socialAssistance.create({
    data: {
      applicantId: auth.user.id,
      assignedDkmId: dkm.id,
      ciphertext: parsed.data.ciphertext,
      iv: parsed.data.iv,
      wrappedKeyForApplicant: parsed.data.wrappedKeyForApplicant,
      wrappedKeyForDkm: parsed.data.wrappedKeyForDkm,
      status: "SUBMITTED",
    },
    select: {
      id: true,
      applicantId: true,
      assignedDkmId: true,
      ciphertext: true,
      iv: true,
      wrappedKeyForApplicant: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      applicant: { select: { id: true, alias: true } },
      assignedDkm: { select: { id: true, alias: true } },
    },
  });

  await recordAuditLog({
    targetUserId: auth.user.id,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "CREATE_ASSISTANCE",
    resourceType: "SOCIAL_ASSISTANCE",
    resourceId: created.id,
    detail: `Pengajuan bantuan sosial E2EE dikirim ke ${dkm.alias}`,
  });

  return NextResponse.json({ item: created }, { status: 201 });
}
