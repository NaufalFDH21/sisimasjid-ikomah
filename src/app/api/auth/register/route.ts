import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  hashAuthSecret,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth-server";
import { recordAuditLog } from "@/lib/audit";
import {
  registerSchema,
  validateJamaahPasswordComplexity,
  validateStrictInput,
} from "@/lib/validation";
import type { UserRole } from "@/lib/types";

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  // Reject explicit role tampering cleanly even if sent alongside valid fields
  if (
    rawBody &&
    typeof rawBody === "object" &&
    !Array.isArray(rawBody) &&
    "role" in rawBody &&
    (rawBody as { role?: unknown }).role !== "JAMAAH"
  ) {
    return NextResponse.json(
      {
        error:
          "Registrasi mandiri hanya diperuntukkan bagi peran JAMAAH. Pembuatan akun pengurus dilakukan oleh Admin IT.",
        code: "ROLE_MANIPULATION_REJECTED",
      },
      { status: 400 }
    );
  }

  const parsed = validateStrictInput(registerSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json(
      {
        error: parsed.error,
        forbiddenFields: parsed.forbiddenFields,
        code: "DATA_MINIMIZATION_REJECTED",
      },
      { status: 400 }
    );
  }

  if (parsed.data.password) {
    const complexityErr = validateJamaahPasswordComplexity(parsed.data.password);
    if (complexityErr) {
      return NextResponse.json({ error: complexityErr }, { status: 400 });
    }
  }

  const secretMaterial = parsed.data.authSecret ?? parsed.data.password;
  if (!secretMaterial) {
    return NextResponse.json(
      { error: "Password atau authSecret wajib disertakan." },
      { status: 400 }
    );
  }

  const normalizedAlias = parsed.data.alias.trim();
  const existing = await prisma.user.findUnique({
    where: { alias: normalizedAlias },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      {
        error: `Nama samaran "${normalizedAlias}" sudah digunakan. Silakan pilih alias lain.`,
      },
      { status: 409 }
    );
  }

  const passwordHash = await hashAuthSecret(secretMaterial);
  const created = await prisma.user.create({
    data: {
      alias: normalizedAlias,
      displayName: null,
      passwordHash,
      role: "JAMAAH",
      status: "ACTIVE",
      mustChangePassword: false,
      publicKeyJwk: parsed.data.publicKeyJwk ?? null,
      encryptedPrivateKey: parsed.data.encryptedPrivateKey ?? null,
    },
    select: {
      id: true,
      alias: true,
      displayName: true,
      role: true,
      status: true,
      mustChangePassword: true,
      publicKeyJwk: true,
      encryptedPrivateKey: true,
    },
  });

  await recordAuditLog({
    targetUserId: created.id,
    actorId: created.id,
    actorRole: created.role,
    actorAlias: created.alias,
    action: "USER_REGISTERED",
    resourceType: "USER",
    resourceId: created.id,
    detail: "Registrasi akun Jamaah minim-data (hanya alias & kunci E2EE publik)",
  });

  const token = await signSessionToken({
    id: created.id,
    alias: created.alias,
    role: created.role as UserRole,
  });

  const response = NextResponse.json(
    {
      user: {
        id: created.id,
        alias: created.alias,
        displayName: created.displayName,
        role: created.role,
        status: created.status,
        mustChangePassword: created.mustChangePassword,
        hasE2EEKeys: Boolean(
          created.publicKeyJwk && created.encryptedPrivateKey
        ),
        publicKeyJwk: created.publicKeyJwk,
      },
      encryptedPrivateKey: created.encryptedPrivateKey,
    },
    { status: 201 }
  );
  setSessionCookie(response, token);
  return response;
}
