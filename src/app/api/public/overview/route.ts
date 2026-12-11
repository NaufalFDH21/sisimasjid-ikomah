import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth-server";
import { computeUserPseudonymId } from "@/lib/pseudonym";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionUser();
  const [prayerSchedules, kajians, kasTransactions, articles] = await Promise.all([
    prisma.prayerSchedule.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.kajian.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.kasTransaction.findMany({ orderBy: { occurredAt: "desc" } }),
    prisma.article.findMany({
      where: { isPublished: true },
      orderBy: { publishedAt: "desc" },
      take: 3,
    }),
  ]);

  let registeredKajianIds = new Set<string>();
  if (session?.role === "JAMAAH") {
    const pseudonym = computeUserPseudonymId(session.id);
    const regs = await prisma.kajianRegistration.findMany({
      where: { userPseudonymId: pseudonym },
      select: { kajianId: true },
    });
    registeredKajianIds = new Set(regs.map((r) => r.kajianId));
  }

  let unrepliedConsultationsCount = 0;
  if (session?.role === "USTADZ") {
    const rows = await prisma.consultation.findMany({
      where: { ustadzId: session.id },
      orderBy: { createdAt: "asc" },
      select: { id: true, parentId: true, authorId: true },
    });
    const latestAuthorByThread = new Map<string, string>();
    for (const row of rows) {
      latestAuthorByThread.set(row.parentId ?? row.id, row.authorId);
    }
    for (const lastAuthorId of latestAuthorByThread.values()) {
      if (lastAuthorId !== session.id) {
        unrepliedConsultationsCount++;
      }
    }
  }

  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of kasTransactions) {
    if (tx.type === "INCOME") totalIncome += tx.amount;
    else if (tx.type === "EXPENSE") totalExpense += tx.amount;
  }

  return NextResponse.json({
    prayerSchedules,
    kajians: kajians.map((k) => ({
      ...k,
      isRegisteredByMe: registeredKajianIds.has(k.id),
    })),
    kasSummary: {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
    },
    kasTransactions,
    articles,
    roleMetrics: {
      unrepliedConsultationsCount,
    },
  });
}
