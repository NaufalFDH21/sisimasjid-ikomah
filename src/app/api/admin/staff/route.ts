import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashAuthSecret, requireAuthAndRole } from "@/lib/auth-server";
import { recordAuditLog } from "@/lib/audit";
import { deriveAuthSecret } from "@/lib/crypto-client";
import { staffCreateSchema, validateStrictInput } from "@/lib/validation";
import { STAFF_ROLES } from "@/lib/types";

function generateTemporaryActivationPassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#%&*";
  const all = upper + lower + digits + symbols;

  const bytes = randomBytes(14);
  const chars: string[] = [
    upper[bytes[0] % upper.length],
    lower[bytes[1] % lower.length],
    digits[bytes[2] % digits.length],
    symbols[bytes[3] % symbols.length],
  ];
  for (let i = 4; i < 14; i++) {
    chars.push(all[bytes[i] % all.length]);
  }
  return chars.join("");
}

export async function GET() {
  const auth = await requireAuthAndRole(["ADMIN_IT"], {
    resourceType: "ADMIN_STAFF",
    endpointPath: "/api/admin/staff",
  });
  if (!auth.ok) return auth.response;

  const staff = await prisma.user.findMany({
    where: { role: { in: [...STAFF_ROLES] } },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      alias: true,
      displayName: true,
      role: true,
      status: true,
      mustChangePassword: true,
      publicKeyJwk: true,
      encryptedPrivateKey: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    staff: staff.map((s) => ({
      id: s.id,
      alias: s.alias,
      displayName: s.displayName,
      role: s.role,
      status: s.status,
      mustChangePassword: s.mustChangePassword,
      hasE2EEKeys: Boolean(s.publicKeyJwk && s.encryptedPrivateKey),
      createdAt: s.createdAt,
    })),
  });
}

export async function POST(request: NextRequest) {
  const auth = await requireAuthAndRole(["ADMIN_IT"], {
    resourceType: "ADMIN_STAFF",
    endpointPath: "/api/admin/staff",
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

  const parsed = validateStrictInput(staffCreateSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const normalizedAlias = parsed.data.alias.trim();
  const existing = await prisma.user.findUnique({
    where: { alias: normalizedAlias },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: `Username resmi "${normalizedAlias}" sudah terdaftar.` },
      { status: 409 }
    );
  }

  const temporaryPassword = generateTemporaryActivationPassword();
  const initialAuthSecret = await deriveAuthSecret(
    normalizedAlias,
    temporaryPassword
  );
  const passwordHash = await hashAuthSecret(initialAuthSecret);

  const created = await prisma.user.create({
    data: {
      alias: normalizedAlias,
      displayName: parsed.data.displayName.trim(),
      passwordHash,
      role: parsed.data.role,
      status: "PENDING_ACTIVATION",
      mustChangePassword: true,
      publicKeyJwk: null,
      encryptedPrivateKey: null,
    },
    select: {
      id: true,
      alias: true,
      displayName: true,
      role: true,
      status: true,
      mustChangePassword: true,
      createdAt: true,
    },
  });

  await recordAuditLog({
    targetUserId: created.id,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "CREATE_STAFF_ACCOUNT",
    resourceType: "USER",
    resourceId: created.id,
    detail: `Admin IT membuat akun pengurus ${created.alias} (${created.role}) dengan status PENDING_ACTIVATION tanpa kunci E2EE`,
  });

  return NextResponse.json(
    {
      staff: {
        ...created,
        hasE2EEKeys: false,
      },
      temporaryPassword,
    },
    { status: 201 }
  );
}
