import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clearSessionCookie, requireAuthAndRole } from "@/lib/auth-server";
import { recordAuditLog } from "@/lib/audit";
import { computeUserPseudonymId } from "@/lib/pseudonym";
import { SOVEREIGNTY_ROLES } from "@/lib/types";

export async function DELETE() {
  const auth = await requireAuthAndRole(SOVEREIGNTY_ROLES, {
    resourceType: "CRYPTO_SHRED",
    endpointPath: "/api/sovereignty/shred",
  });
  if (!auth.ok) return auth.response;

  const userPseudonymId = computeUserPseudonymId(auth.user.id);

  const deletedCounts = await prisma.$transaction(async (tx) => {
    const registrations = await tx.kajianRegistration.findMany({
      where: { userPseudonymId },
      select: { id: true, kajianId: true },
    });

    if (registrations.length > 0) {
      const kajianCountMap = new Map<string, number>();
      for (const r of registrations) {
        kajianCountMap.set(
          r.kajianId,
          (kajianCountMap.get(r.kajianId) ?? 0) + 1
        );
      }
      await tx.kajianRegistration.deleteMany({
        where: { userPseudonymId },
      });
      for (const [kajianId, decrementBy] of kajianCountMap.entries()) {
        const kajian = await tx.kajian.findUnique({
          where: { id: kajianId },
          select: { participantCount: true },
        });
        if (kajian) {
          await tx.kajian.update({
            where: { id: kajianId },
            data: {
              participantCount: Math.max(
                0,
                kajian.participantCount - decrementBy
              ),
            },
          });
        }
      }
    }

    const deletedConsultations = await tx.consultation.deleteMany({
      where: {
        OR: [
          { senderId: auth.user.id },
          { ustadzId: auth.user.id },
          { authorId: auth.user.id },
        ],
      },
    });

    const deletedAssistances = await tx.socialAssistance.deleteMany({
      where: {
        OR: [
          { applicantId: auth.user.id },
          { assignedDkmId: auth.user.id },
        ],
      },
    });

    await tx.user.delete({
      where: { id: auth.user.id },
    });

    return {
      kajianRegistrations: registrations.length,
      consultations: deletedConsultations.count,
      socialAssistances: deletedAssistances.count,
      userAccounts: 1,
    };
  });

  const auditEntry = await recordAuditLog({
    targetUserId: null,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: "[CRYPTO_SHREDDED]",
    action: "CRYPTO_SHRED_EXECUTED",
    resourceType: "USER_DATA_SHRED",
    resourceId: auth.user.id,
    detail: `Crypto-shredding permanen selesai: ${deletedCounts.consultations} konsultasi, ${deletedCounts.socialAssistances} bantuan sosial, ${deletedCounts.kajianRegistrations} RSVP, dan kunci E2EE akun dimusnahkan.`,
  });

  const response = NextResponse.json({
    shredded: true,
    destroyedUserId: auth.user.id,
    deletedCounts,
    auditEntry,
  });
  clearSessionCookie(response);
  return response;
}
