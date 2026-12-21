import type { Prisma } from '@prisma/client';
import { config } from '../config';
import type { AuthPayload } from './auth';

/**
 * Filtro de propiedad (tenant) para conexión directa a PostgreSQL.
 * Con `amplify_admin`, RLS no aplica: el filtro debe ponerse en cada consulta.
 * El cruce entre usuarios sólo se permite con TENANT_ADMIN_CROSS_ACCESS=true (apagado por defecto).
 */
export function canCrossTenant(user: AuthPayload): boolean {
  return config.allowCrossTenantAdmin && user.role === 'ADMIN';
}

export function quoteScope(user: AuthPayload): Prisma.QuoteWhereInput {
  return canCrossTenant(user) ? {} : { createdById: user.userId };
}

export function clientScope(user: AuthPayload): Prisma.ClientWhereInput {
  return canCrossTenant(user) ? {} : { userId: user.userId };
}

export function dteScope(user: AuthPayload): Prisma.DteRecordWhereInput {
  return canCrossTenant(user) ? {} : { quote: { createdById: user.userId } };
}

export function driveFileScope(user: AuthPayload): Prisma.DriveFileWhereInput {
  return canCrossTenant(user) ? {} : { quote: { createdById: user.userId } };
}

/** Combina el filtro de propiedad con un filtro propio sin sobrescribirlo. */
export function scoped<T extends object>(scope: T, other: object) {
  return { AND: [scope, other] };
}
