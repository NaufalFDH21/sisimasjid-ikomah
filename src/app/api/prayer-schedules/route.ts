import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuthAndRole } from "@/lib/auth-server";
import { recordAuditLog } from "@/lib/audit";
import { prayerUpdateSchema, validateStrictInput } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const schedules = await prisma.prayerSchedule.findMany({
    orderBy: { sortOrder: "asc" },
  });
  return NextResponse.json({ schedules });
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAuthAndRole(["TAKMIR"], {
    resourceType: "PRAYER_SCHEDULE",
    endpointPath: "/api/prayer-schedules",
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

  const parsed = validateStrictInput(prayerUpdateSchema, rawBody);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const existing = await prisma.prayerSchedule.findUnique({
    where: { prayerName: parsed.data.prayerName },
  });
  if (!existing) {
    return NextResponse.json(
      { error: `Jadwal salat "${parsed.data.prayerName}" tidak ditemukan.` },
      { status: 404 }
    );
  }

  const updated = await prisma.prayerSchedule.update({
    where: { prayerName: parsed.data.prayerName },
    data: {
      timeLabel: parsed.data.timeLabel,
      iqomahOffset: parsed.data.iqomahOffset,
      imamName: parsed.data.imamName,
    },
  });

  await recordAuditLog({
    targetUserId: null,
    actorId: auth.user.id,
    actorRole: auth.user.role,
    actorAlias: auth.user.alias,
    action: "UPDATE_PRAYER_SCHEDULE",
    resourceType: "PRAYER_SCHEDULE",
    resourceId: updated.id,
    detail: `Pembaruan jadwal ${updated.prayerName} (${updated.timeLabel})`,
  });

  return NextResponse.json({ schedule: updated });
}
