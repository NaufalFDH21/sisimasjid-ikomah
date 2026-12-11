import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthAndRole } from "@/lib/auth-server";
import { verifyAuditLogChain } from "@/lib/audit";

export async function GET() {
  const auth = await requireAuthAndRole(["ADMIN_IT"], {
    resourceType: "ADMIN_INSPECTOR",
    endpointPath: "/api/admin/inspector",
  });
  if (!auth.ok) return auth.response;

  const [consultations, socialAssistances, auditLogs, chainStatus] =
    await Promise.all([
      prisma.consultation.findMany({
        orderBy: { createdAt: "desc" },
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
        },
      }),
      prisma.socialAssistance.findMany({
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
        },
      }),
      prisma.auditLog.findMany({
        orderBy: { sequence: "desc" },
        take: 100,
      }),
      verifyAuditLogChain(),
    ]);

  return NextResponse.json({
    zeroKnowledgeVerified: !auth.user.hasE2EEKeys,
    consultations,
    socialAssistances,
    auditLogs,
    chainStatus,
  });
}
