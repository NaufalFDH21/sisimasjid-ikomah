import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthAndRole } from "@/lib/auth-server";
import { recordAuditLog } from "@/lib/audit";
import { adminRoleUpdateSchema, validateStrictInput } from "@/lib/validation";

export async function GET() {
  const auth = await requireAuthAndRole(["ADMIN_IT"], {
    resourceType: "ADMIN_USERS",
    endpointPath: "/api/admin/users",
  });
  if (!auth.ok) return auth.response;

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      alias: true,
      displayName: true,
      role: true,
      status: true,
      publicKeyJwk: true,
      encryptedPrivateKey: true,
      createdAt: true,
    },
  });

  return NextResponse.json({
    users: users.map((u) => ({
      id: u.id,
      alias: u.alias,
      displayName: u.displayName,
      role: u.role,
      status: u.status,
      hasE2EEKeys: Boolean(u.publicKeyJwk && u.encryptedPrivateKey),
      createdAt: u.createdAt,
    })),
  });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuthAndRole(["ADMIN_IT"], {
    resourceType: "ADMIN_USERS",
    endpointPath: "/api/admin/users",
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

  if (
    !rawBody ||
    typeof rawBody !== "object" ||
    !("userId" in rawBody) ||
    typeof (rawBody as { userId: unknown }).userId !== "string"
  ) {
    return NextResponse.json(
      { error: "userId wajib diisi." },
      { status: 400 }
    );
  }

  const { userId, role } = rawBody as { userId: string; role: unknown };
  const parsed = validateStrictInput(adminRoleUpdateSchema, { role });
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  if (userId === auth.user.id && parsed.data.role !== "ADMIN_IT") {
    return NextResponse.json(
      { error: "Admin IT tidak dapat menurunkan perannya sendiri selama sesi aktif." },
      { status: 400 }
    );
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, alias: true, role: true },
  });
  if (!target) {
    return NextResponse.json(
      { error: "Akun pengguna tidak ditemukan." },
      { status: 404 }
    );
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: { role: parsed.data.role },
    select: {
      id: true,
      alias: true,
      displayName: true,
      role: true,
      status: true,
      createdAt: true,
    },
  });

  await recordAuditLog({
    targetUserId: updated.id,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "UPDATE_USER_ROLE",
    resourceType: "USER",
    resourceId: updated.id,
    detail: `Role ${updated.alias} diubah dari ${target.role} menjadi ${updated.role}`,
  });

  return NextResponse.json({ user: updated });
}
