import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { requireAuthAndRole } from "@/lib/auth-server";
import { assistanceStatusSchema, validateStrictInput } from "@/lib/validation";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireAuthAndRole(["JAMAAH", "SOSIAL_DKM"], {
    resourceType: "SOCIAL_ASSISTANCE",
    resourceId: id,
    endpointPath: `/api/social-assistance/${id}`,
  });
  if (!auth.ok) return auth.response;

  const item = await prisma.socialAssistance.findUnique({
    where: { id },
    select: {
      id: true,
      applicantId: true,
      assignedDkmId: true,
      ciphertext: true,
      iv: true,
      wrappedKeyForApplicant: true,
      wrappedKeyForDkm: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      applicant: { select: { id: true, alias: true } },
      assignedDkm: { select: { id: true, alias: true } },
    },
  });

  if (!item) {
    return NextResponse.json(
      { error: "Berkas bantuan sosial tidak ditemukan." },
      { status: 404 }
    );
  }

  const isApplicantOwner =
    auth.user.role === "JAMAAH" && item.applicantId === auth.user.id;
  const isAssignedDkm =
    auth.user.role === "SOSIAL_DKM" && item.assignedDkmId === auth.user.id;

  if (!isApplicantOwner && !isAssignedDkm) {
    await recordAuditLog({
      targetUserId: null,
      actorId: auth.user.id,
      actorRole: auth.user.role,
      actorAlias: auth.user.alias,
      action: "RBAC_FORBIDDEN_ATTEMPT",
      resourceType: "SOCIAL_ASSISTANCE",
      resourceId: item.id,
      detail: `Akses tidak sah ke berkas bantuan sosial milik pengguna lain`,
    });
    return NextResponse.json(
      {
        error: "Anda tidak memiliki hak akses pada berkas bantuan sosial ini.",
        code: "RBAC_FORBIDDEN",
      },
      { status: 403 }
    );
  }

  let auditEntry = null;
  if (isAssignedDkm) {
    auditEntry = await recordAuditLog({
      targetUserId: item.applicantId,
      actorId: auth.user.id,
      actorRole: auth.user.role,
      actorAlias: auth.user.alias,
      action: "READ_ASSISTANCE_FILE",
      resourceType: "SOCIAL_ASSISTANCE",
      resourceId: item.id,
      detail: `Divisi Sosial DKM (${auth.user.alias}) membuka berkas bantuan sosial milik ${item.applicant.alias}`,
    });
  }

  return NextResponse.json({
    item: {
      id: item.id,
      applicantId: item.applicantId,
      assignedDkmId: item.assignedDkmId,
      ciphertext: item.ciphertext,
      iv: item.iv,
      wrappedKeyForApplicant: isApplicantOwner
        ? item.wrappedKeyForApplicant
        : undefined,
      wrappedKeyForDkm: isAssignedDkm ? item.wrappedKeyForDkm : undefined,
      status: item.status,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
      applicant: item.applicant,
      assignedDkm: item.assignedDkm,
    },
    auditEntry,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const auth = await requireAuthAndRole(["SOSIAL_DKM"], {
    resourceType: "SOCIAL_ASSISTANCE",
    resourceId: id,
    endpointPath: `/api/social-assistance/${id}`,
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

  const parsed = validateStrictInput(assistanceStatusSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const existing = await prisma.socialAssistance.findUnique({
    where: { id },
    select: { id: true, applicantId: true, assignedDkmId: true, status: true },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Berkas bantuan sosial tidak ditemukan." },
      { status: 404 }
    );
  }

  if (existing.assignedDkmId !== auth.user.id) {
    await recordAuditLog({
      targetUserId: null,
      actorId: auth.user.id,
      actorRole: auth.user.role,
      actorAlias: auth.user.alias,
      action: "RBAC_FORBIDDEN_ATTEMPT",
      resourceType: "SOCIAL_ASSISTANCE",
      resourceId: existing.id,
      detail: `DKM lain mencoba mengubah status berkas yang bukan tugasnya`,
    });
    return NextResponse.json(
      { error: "Anda bukan petugas yang ditugaskan untuk berkas ini." },
      { status: 403 }
    );
  }

  const updated = await prisma.socialAssistance.update({
    where: { id },
    data: { status: parsed.data.status },
    select: {
      id: true,
      applicantId: true,
      assignedDkmId: true,
      status: true,
      updatedAt: true,
    },
  });

  const auditEntry = await recordAuditLog({
    targetUserId: updated.applicantId,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "UPDATE_ASSISTANCE_STATUS",
    resourceType: "SOCIAL_ASSISTANCE",
    resourceId: updated.id,
    detail: `Status berkas diubah dari ${existing.status} menjadi ${updated.status}`,
  });

  return NextResponse.json({ item: updated, auditEntry });
}
