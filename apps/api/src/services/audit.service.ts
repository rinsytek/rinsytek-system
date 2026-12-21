import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

export function logAudit(
  action: string,
  entity: string,
  entityId: string | null | undefined,
  userId?: string | null,
  metadata?: Record<string, unknown>
): Promise<unknown> {
  return prisma.auditLog.create({
    data: {
      action,
      entity,
      entityId: entityId ?? null,
      userId: userId ?? null,
      metadata: metadata as Prisma.InputJsonValue,
    },
  });
}
