import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getSessionUser,
  hashAuthSecret,
  setSessionCookie,
  signSessionToken,
  verifyAuthSecret,
} from "@/lib/auth-server";
import { recordAuditLog } from "@/lib/audit";
import { staffActivateSchema, validateStrictInput } from "@/lib/validation";
import { E2EE_ROLES, type UserRole } from "@/lib/types";

export async function POST(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json(
      { error: "Sesi autentikasi tidak ditemukan." },
      { status: 401 }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }

  const parsed = validateStrictInput(staffActivateSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.id },
    select: {
      id: true,
      alias: true,
      displayName: true,
      role: true,
      status: true,
      mustChangePassword: true,
      passwordHash: true,
    },
  });

  if (!user) {
    return NextResponse.json(
      { error: "Akun tidak ditemukan." },
      { status: 404 }
    );
  }

  if (!user.mustChangePassword && user.status === "ACTIVE") {
    return NextResponse.json(
      { error: "Akun ini sudah aktif sebelumnya." },
      { status: 400 }
    );
  }

  const validCurrent = await verifyAuthSecret(
    parsed.data.currentAuthSecret,
    user.passwordHash
  );
  if (!validCurrent) {
    return NextResponse.json(
      { error: "Password sementara tidak sesuai." },
      { status: 401 }
    );
  }

  const needsE2EE = E2EE_ROLES.includes(user.role as UserRole);
  if (
    needsE2EE &&
    (!parsed.data.publicKeyJwk || !parsed.data.encryptedPrivateKey)
  ) {
    return NextResponse.json(
      {
        error:
          "Peran ini wajib membangkitkan kunci enkripsi pribadi (E2EE) di browser saat aktivasi.",
      },
      { status: 400 }
    );
  }

  const newPasswordHash = await hashAuthSecret(parsed.data.newAuthSecret);

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: newPasswordHash,
      status: "ACTIVE",
      mustChangePassword: false,
      publicKeyJwk: needsE2EE ? parsed.data.publicKeyJwk! : null,
      encryptedPrivateKey: needsE2EE ? parsed.data.encryptedPrivateKey! : null,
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
    targetUserId: updated.id,
    actorId: updated.id,
    actorRole: updated.role,
    actorAlias: updated.alias,
    action: "STAFF_ACCOUNT_ACTIVATED",
    resourceType: "USER",
    resourceId: updated.id,
    detail: needsE2EE
      ? "Pengurus mengaktivasi akun dengan password pribadi baru & membangkitkan kunci E2EE secara Zero-Knowledge"
      : "Pengurus mengaktivasi akun dengan password pribadi baru",
  });

  const token = await signSessionToken({
    id: updated.id,
    alias: updated.alias,
    role: updated.role as UserRole,
  });

  const response = NextResponse.json({
    user: {
      id: updated.id,
      alias: updated.alias,
      displayName: updated.displayName,
      role: updated.role,
      status: updated.status,
      mustChangePassword: updated.mustChangePassword,
      hasE2EEKeys: Boolean(
        updated.publicKeyJwk && updated.encryptedPrivateKey
      ),
      publicKeyJwk: updated.publicKeyJwk,
    },
    encryptedPrivateKey: updated.encryptedPrivateKey,
  });
  setSessionCookie(response, token);
  return response;
}
