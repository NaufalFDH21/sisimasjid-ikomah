import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthAndRole } from "@/lib/auth-server";
import { recordAuditLog } from "@/lib/audit";
import { computeUserPseudonymId } from "@/lib/pseudonym";
import { SOVEREIGNTY_ROLES } from "@/lib/types";

export async function GET() {
  const auth = await requireAuthAndRole(SOVEREIGNTY_ROLES, {
    resourceType: "SOVEREIGNTY_EXPORT",
    endpointPath: "/api/sovereignty/export",
  });
  if (!auth.ok) return auth.response;

  const userPseudonymId = computeUserPseudonymId(auth.user.id);

  const [profile, kajianRegistrations, consultations, socialAssistances, auditLogs] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: auth.user.id },
        select: {
          id: true,
          alias: true,
          role: true,
          publicKeyJwk: true,
          createdAt: true,
        },
      }),
      prisma.kajianRegistration.findMany({
        where: { userPseudonymId },
        include: {
          kajian: {
            select: {
              id: true,
              title: true,
              speaker: true,
              schedule: true,
              location: true,
            },
          },
        },
      }),
      prisma.consultation.findMany({
        where: {
          OR: [{ senderId: auth.user.id }, { ustadzId: auth.user.id }],
        },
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
          sender: { select: { alias: true } },
          ustadz: { select: { alias: true } },
          author: { select: { alias: true, role: true } },
        },
      }),
      prisma.socialAssistance.findMany({
        where: {
          OR: [{ applicantId: auth.user.id }, { assignedDkmId: auth.user.id }],
        },
        orderBy: { createdAt: "desc" },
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
          applicant: { select: { alias: true } },
          assignedDkm: { select: { alias: true } },
        },
      }),
      prisma.auditLog.findMany({
        where: {
          OR: [{ targetUserId: auth.user.id }, { actorId: auth.user.id }],
        },
        orderBy: { sequence: "asc" },
      }),
    ]);

  await recordAuditLog({
    targetUserId: auth.user.id,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "EXPORT_SOVEREIGNTY_DATA",
    resourceType: "USER_DATA_EXPORT",
    resourceId: auth.user.id,
    detail: `Ekspor portabilitas data JSON (server mengirim ciphertext untuk didekripsi di browser)`,
  });

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    zeroKnowledgeNote:
      "Payload konsultasi dan bantuan sosial masih terenkripsi E2EE saat dikirim dari server dan didekripsi lokal di browser sebelum diunduh.",
    profile,
    userPseudonymId,
    kajianRegistrations: kajianRegistrations.map((reg) => ({
      id: reg.id,
      kajianId: reg.kajianId,
      userPseudonymId: reg.userPseudonymId,
      registeredAt: reg.createdAt,
      kajian: reg.kajian,
    })),
    consultations: consultations.map((c) => ({
      id: c.id,
      parentId: c.parentId,
      senderAlias: c.sender.alias,
      ustadzAlias: c.ustadz.alias,
      authorAlias: c.author.alias,
      authorRole: c.author.role,
      ciphertext: c.ciphertext,
      iv: c.iv,
      wrappedKeyForMe:
        c.senderId === auth.user.id
          ? c.wrappedKeyForSender
          : c.wrappedKeyForUstadz,
      createdAt: c.createdAt,
    })),
    socialAssistances: socialAssistances.map((a) => ({
      id: a.id,
      applicantAlias: a.applicant.alias,
      assignedDkmAlias: a.assignedDkm.alias,
      status: a.status,
      ciphertext: a.ciphertext,
      iv: a.iv,
      wrappedKeyForMe:
        a.applicantId === auth.user.id
          ? a.wrappedKeyForApplicant
          : a.wrappedKeyForDkm,
      createdAt: a.createdAt,
      updatedAt: a.updatedAt,
    })),
    auditLogs,
  });
}
