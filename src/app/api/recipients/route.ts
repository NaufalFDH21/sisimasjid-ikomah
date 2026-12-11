import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthAndRole } from "@/lib/auth-server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await requireAuthAndRole(["JAMAAH", "USTADZ", "SOSIAL_DKM"], {
    resourceType: "DIRECTORY",
    endpointPath: "/api/recipients",
  });
  if (!auth.ok) return auth.response;

  const roleParam = request.nextUrl.searchParams.get("role");
  const targetRoles =
    roleParam === "USTADZ" || roleParam === "SOSIAL_DKM"
      ? [roleParam]
      : ["USTADZ", "SOSIAL_DKM"];

  const recipients = await prisma.user.findMany({
    where: {
      role: { in: targetRoles },
      status: "ACTIVE",
      mustChangePassword: false,
      publicKeyJwk: { not: null },
    },
    orderBy: { alias: "asc" },
    select: {
      id: true,
      alias: true,
      displayName: true,
      role: true,
      publicKeyJwk: true,
    },
  });

  return NextResponse.json({ recipients });
}
