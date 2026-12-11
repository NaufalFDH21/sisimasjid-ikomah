import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthAndRole } from "@/lib/auth-server";
import { verifyAuditLogChain } from "@/lib/audit";
import { computeUserPseudonymId } from "@/lib/pseudonym";
import { SOVEREIGNTY_ROLES } from "@/lib/types";

export async function GET() {
  const auth = await requireAuthAndRole(SOVEREIGNTY_ROLES, {
    resourceType: "SOVEREIGNTY",
    endpointPath: "/api/sovereignty/overview",
  });
  if (!auth.ok) return auth.response;

  const userPseudonymId = computeUserPseudonymId(auth.user.id);

  const [
    userRecord,
    consultationsCount,
    assistanceCount,
    kajianRsvpCount,
    auditLogs,
    chainStatus,
  ] = await Promise.all([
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
    prisma.consultation.count({
      where: {
        OR: [{ senderId: auth.user.id }, { ustadzId: auth.user.id }],
      },
    }),
    prisma.socialAssistance.count({
      where: {
        OR: [{ applicantId: auth.user.id }, { assignedDkmId: auth.user.id }],
      },
    }),
    prisma.kajianRegistration.count({
      where: { userPseudonymId },
    }),
    prisma.auditLog.findMany({
      where: {
        OR: [{ targetUserId: auth.user.id }, { actorId: auth.user.id }],
      },
      orderBy: { sequence: "desc" },
      take: 100,
    }),
    verifyAuditLogChain(),
  ]);

  return NextResponse.json({
    profile: userRecord,
    userPseudonymId,
    counts: {
      consultations: consultationsCount,
      socialAssistance: assistanceCount,
      kajianRsvp: kajianRsvpCount,
    },
    auditLogs,
    chainStatus,
  });
}
