import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  setSessionCookie,
  signSessionToken,
  verifyAuthSecret,
} from "@/lib/auth-server";
import { loginSchema, validateStrictInput } from "@/lib/validation";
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

  const parsed = validateStrictInput(loginSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const secretMaterial = parsed.data.authSecret ?? parsed.data.password;
  if (!secretMaterial) {
    return NextResponse.json(
      { error: "Password wajib diisi." },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { alias: parsed.data.alias.trim() },
    select: {
      id: true,
      alias: true,
      displayName: true,
      role: true,
      status: true,
      mustChangePassword: true,
      passwordHash: true,
      publicKeyJwk: true,
      encryptedPrivateKey: true,
    },
  });

  if (!user) {
    return NextResponse.json(
      { error: "Username/alias atau password tidak sesuai." },
      { status: 401 }
    );
  }

  const valid = await verifyAuthSecret(secretMaterial, user.passwordHash);
  if (!valid) {
    return NextResponse.json(
      { error: "Username/alias atau password tidak sesuai." },
      { status: 401 }
    );
  }

  // Enforce Portal Separation
  if (parsed.data.portal === "JAMAAH" && user.role !== "JAMAAH") {
    return NextResponse.json(
      {
        error: "Akun pengurus/ustadz silakan masuk melalui Portal Pengurus.",
        code: "WRONG_PORTAL",
        redirectTo: "/pengurus/login",
      },
      { status: 403 }
    );
  }

  if (parsed.data.portal === "PENGURUS" && user.role === "JAMAAH") {
    return NextResponse.json(
      {
        error: "Akun jamaah silakan masuk melalui Portal Jamaah (/login).",
        code: "WRONG_PORTAL",
        redirectTo: "/login",
      },
      { status: 403 }
    );
  }

  const token = await signSessionToken({
    id: user.id,
    alias: user.alias,
    role: user.role as UserRole,
  });

  const requiresActivation =
    user.mustChangePassword || user.status === "PENDING_ACTIVATION";

  const response = NextResponse.json({
    user: {
      id: user.id,
      alias: user.alias,
      displayName: user.displayName,
      role: user.role,
      status: user.status,
      mustChangePassword: user.mustChangePassword,
      hasE2EEKeys: Boolean(user.publicKeyJwk && user.encryptedPrivateKey),
      publicKeyJwk: user.publicKeyJwk,
    },
    encryptedPrivateKey: user.encryptedPrivateKey,
    requiresActivation,
  });
  setSessionCookie(response, token);
  return response;
}
