import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

export const GENESIS_HASH =
  "0000000000000000000000000000000000000000000000000000000000000000";

let auditQueue: Promise<void> = Promise.resolve();

export interface AuditInput {
  targetUserId?: string | null;
  actorId: string;
  actorRole: string;
  actorAlias: string;
  action: string;
  resourceType: string;
  resourceId: string;
  detail?: string | null;
}

export function computeAuditHash(params: {
  sequence: number;
  targetUserId: string | null;
  actorId: string;
  actorRole: string;
  actorAlias: string;
  action: string;
  resourceType: string;
  resourceId: string;
  detail: string | null;
  timestampISO: string;
  prevHash: string;
}): string {
  const canonical = JSON.stringify({
    sequence: params.sequence,
    targetUserId: params.targetUserId,
    actorId: params.actorId,
    actorRole: params.actorRole,
    actorAlias: params.actorAlias,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    detail: params.detail,
    timestampISO: params.timestampISO,
    prevHash: params.prevHash,
  });
  return createHash("sha256").update(canonical).digest("hex");
}

export function recordAuditLog(input: AuditInput): Promise<{
  id: string;
  sequence: number;
  entryHash: string;
  prevHash: string;
  timestamp: Date;
}> {
  const task = auditQueue.then(async () => {
    const latest = await prisma.auditLog.findFirst({
      orderBy: { sequence: "desc" },
      select: { sequence: true, entryHash: true },
    });

    const sequence = (latest?.sequence ?? 0) + 1;
    const prevHash = latest?.entryHash ?? GENESIS_HASH;
    const timestamp = new Date();
    const targetUserId = input.targetUserId ?? null;
    const detail = input.detail ?? null;

    const entryHash = computeAuditHash({
      sequence,
      targetUserId,
      actorId: input.actorId,
      actorRole: input.actorRole,
      actorAlias: input.actorAlias,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      detail,
      timestampISO: timestamp.toISOString(),
      prevHash,
    });

    const created = await prisma.auditLog.create({
      data: {
        sequence,
        targetUserId,
        actorId: input.actorId,
        actorRole: input.actorRole,
        actorAlias: input.actorAlias,
        action: input.action,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        detail,
        timestamp,
        prevHash,
        entryHash,
      },
      select: {
        id: true,
        sequence: true,
        entryHash: true,
        prevHash: true,
        timestamp: true,
      },
    });

    return created;
  });

  auditQueue = task.then(
    () => undefined,
    () => undefined
  );
  return task;
}

export async function verifyAuditLogChain(): Promise<{
  valid: boolean;
  totalEntries: number;
  brokenAtSequence: number | null;
  latestHash: string;
}> {
  const logs = await prisma.auditLog.findMany({
    orderBy: { sequence: "asc" },
  });

  let expectedPrevHash = GENESIS_HASH;
  for (let i = 0; i < logs.length; i++) {
    const row = logs[i];
    if (row.sequence !== i + 1 || row.prevHash !== expectedPrevHash) {
      return {
        valid: false,
        totalEntries: logs.length,
        brokenAtSequence: row.sequence,
        latestHash: expectedPrevHash,
      };
    }

    const recomputed = computeAuditHash({
      sequence: row.sequence,
      targetUserId: row.targetUserId,
      actorId: row.actorId,
      actorRole: row.actorRole,
      actorAlias: row.actorAlias,
      action: row.action,
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      detail: row.detail,
      timestampISO: row.timestamp.toISOString(),
      prevHash: row.prevHash,
    });

    if (recomputed !== row.entryHash) {
      return {
        valid: false,
        totalEntries: logs.length,
        brokenAtSequence: row.sequence,
        latestHash: expectedPrevHash,
      };
    }

    expectedPrevHash = row.entryHash;
  }

  return {
    valid: true,
    totalEntries: logs.length,
    brokenAtSequence: null,
    latestHash: expectedPrevHash,
  };
}
