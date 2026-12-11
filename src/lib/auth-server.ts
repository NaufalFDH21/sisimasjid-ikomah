import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { ROLES, type SessionUser, type UserRole } from "@/lib/types";

const scryptAsync = promisify(scrypt);
export const SESSION_COOKIE_NAME = "sisimasjid_session";

function getJwtSecretBytes(): Uint8Array {
  const secret =
    process.env.JWT_SECRET ||
    "sisimasjid-iqomah-uin-sgd-dev-session-secret-change-in-prod-2026";
  return new TextEncoder().encode(secret);
}

export async function hashAuthSecret(secret: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = (await scryptAsync(secret, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString("hex")}`;
}

export async function verifyAuthSecret(
  secret: string,
  storedHash: string
): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const [, salt, hexDigest] = parts;
  const derived = (await scryptAsync(secret, salt, 64)) as Buffer;
  const expected = Buffer.from(hexDigest, "hex");
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

export async function signSessionToken(user: {
  id: string;
  alias: string;
  role: UserRole;
}): Promise<string> {
  return new SignJWT({
    sub: user.id,
    alias: user.alias,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getJwtSecretBytes());
}

export function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set({
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }

  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes());
    const userId = payload.sub;
    if (!userId || typeof userId !== "string") {
      return null;
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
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

    if (!dbUser || !ROLES.includes(dbUser.role as UserRole)) {
      return null;
    }

    return {
      id: dbUser.id,
      alias: dbUser.alias,
      displayName: dbUser.displayName,
      role: dbUser.role as UserRole,
      status:
        dbUser.status === "PENDING_ACTIVATION"
          ? "PENDING_ACTIVATION"
          : "ACTIVE",
      mustChangePassword: dbUser.mustChangePassword,
      hasE2EEKeys: Boolean(dbUser.publicKeyJwk && dbUser.encryptedPrivateKey),
      publicKeyJwk: dbUser.publicKeyJwk,
    };
  } catch {
    return null;
  }
}

export async function requireAuthAndRole(
  allowedRoles: readonly UserRole[],
  resourceContext: {
    resourceType: string;
    resourceId?: string;
    endpointPath: string;
  }
): Promise<
  | { ok: true; user: SessionUser }
  | { ok: false; response: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Sesi tidak ditemukan atau sudah berakhir. Silakan masuk terlebih dahulu.",
          code: "UNAUTHORIZED",
        },
        { status: 401 }
      ),
    };
  }

  if (user.mustChangePassword || user.status === "PENDING_ACTIVATION") {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Akun Anda menunggu aktivasi. Silakan buat password pribadi baru terlebih dahulu.",
          code: "ACTIVATION_REQUIRED",
        },
        { status: 403 }
      ),
    };
  }

  if (!allowedRoles.includes(user.role)) {
    await recordAuditLog({
      targetUserId: null,
      actorId: user.id,
      actorRole: user.role,
      actorAlias: user.alias,
      action: "RBAC_FORBIDDEN_ATTEMPT",
      resourceType: resourceContext.resourceType,
      resourceId: resourceContext.resourceId ?? resourceContext.endpointPath,
      detail: `Akses lintas peran ditolak (HTTP 403): peran ${user.role} mencoba mengakses ${resourceContext.endpointPath}`,
    });

    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Akses Ditolak (Anti-Tajassus RBAC): Peran ${user.role} tidak memiliki kewenangan mengakses ${resourceContext.endpointPath}. Upaya akses telah dicatat ke Audit Log.`,
          code: "RBAC_FORBIDDEN",
          actorRole: user.role,
          allowedRoles,
        },
        { status: 403 }
      ),
    };
  }

  return { ok: true, user };
}
