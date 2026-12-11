import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthAndRole } from "@/lib/auth-server";
import { generateDonorPseudonym } from "@/lib/pseudonym";
import { recordAuditLog } from "@/lib/audit";
import { kasCreateSchema, validateStrictInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const transactions = await prisma.kasTransaction.findMany({
    orderBy: { occurredAt: "desc" },
  });

  let totalIncome = 0;
  let totalExpense = 0;
  for (const tx of transactions) {
    if (tx.type === "INCOME") totalIncome += tx.amount;
    else if (tx.type === "EXPENSE") totalExpense += tx.amount;
  }

  return NextResponse.json({
    summary: {
      totalIncome,
      totalExpense,
      balance: totalIncome - totalExpense,
    },
    transactions,
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthAndRole(["SOSIAL_DKM"], {
    resourceType: "KAS_TRANSACTION",
    endpointPath: "/api/kas",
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

  const parsed = validateStrictInput(kasCreateSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const donorPseudonym =
    parsed.data.type === "INCOME"
      ? generateDonorPseudonym(parsed.data.donorAliasHint)
      : "Divisi Sosial / Operasional DKM";

  const created = await prisma.kasTransaction.create({
    data: {
      type: parsed.data.type,
      category: parsed.data.category,
      amount: parsed.data.amount,
      donorPseudonym,
      description: parsed.data.description,
      occurredAt: parsed.data.occurredAt
        ? new Date(parsed.data.occurredAt)
        : new Date(),
    },
  });

  await recordAuditLog({
    targetUserId: null,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "CREATE_KAS_TRANSACTION",
    resourceType: "KAS_TRANSACTION",
    resourceId: created.id,
    detail: `Pencatatan ${created.type} Rp ${created.amount.toLocaleString("id-ID")} (${created.donorPseudonym})`,
  });

  return NextResponse.json({ transaction: created }, { status: 201 });
}
