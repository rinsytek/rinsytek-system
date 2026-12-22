import pg from 'pg';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { createDatabaseConnector } from '@aws-amplifygen3/db-js';
import { config } from '../config';

const MAX_RETRIES = 2;
const BASE_DELAY_MS = 300;
const POOL_MAX = 5; // Serverless: pocas conexiones por instancia (límite del backend).

const RETRIABLE_CODES = new Set(['P1001', 'P1008', 'P1009', 'P1017', 'P2024']);
const RETRIABLE_MESSAGES = [
  "can't reach database server",
  'timed out fetching a new connection',
  'server has closed the connection',
  'connection pool timeout',
  'connection terminated',
];

function isRetriable(error: unknown): boolean {
  if (error && typeof error === 'object') {
    const { code, message } = error as { code?: string; message?: string };
    if (code && RETRIABLE_CODES.has(code)) return true;
    if (message) {
      const normalized = message.toLowerCase();
      return RETRIABLE_MESSAGES.some((marker) => normalized.includes(marker));
    }
  }
  return false;
}

async function retry<T>(operation: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (!isRetriable(error) || attempt === MAX_RETRIES) break;
      await new Promise((resolve) => setTimeout(resolve, BASE_DELAY_MS * (attempt + 1)));
    }
  }
  throw lastError;
}

let poolPromise: Promise<pg.Pool> | undefined;
let clientPromise: Promise<PrismaClient> | undefined;

/**
 * Pool compartido de `pg`.
 * En Amplify usa `createDatabaseConnector()` + `db.pgConfig()` (token IAM de corta duración).
 * En desarrollo local sin Amplify usa `DATABASE_URL` (nunca se define en el deploy).
 */
export function getPool(): Promise<pg.Pool> {
  if (!poolPromise) {
    poolPromise = (async () => {
      const hasAmplifyVars = Boolean(
        process.env.AMPLIFY_BACKEND_BRANCH_ARN ||
          process.env.AMPLIFY_DATABASE_HOST ||
          (process.env.AMPLIFY_BACKEND_URL && !config.databaseUrl)
      );
      if (hasAmplifyVars) {
        const connector = createDatabaseConnector();
        const pgConfig = await connector.pgConfig();
        return new pg.Pool({ ...pgConfig, max: Math.min(POOL_MAX, pgConfig.max) });
      }
      if (!config.databaseUrl) {
        throw new Error(
          'Sin conexión a BD: en Amplify se requieren las variables AMPLIFY_*; en local DATABASE_URL'
        );
      }
      return new pg.Pool({ connectionString: config.databaseUrl, max: POOL_MAX });
    })().catch((error) => {
      poolPromise = undefined;
      throw error;
    });
  }
  return poolPromise;
}

async function createClient(): Promise<PrismaClient> {
  const pool = await getPool();
  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({ adapter });
  // Reintentos acotados solo para errores transitorios de conexión.
  return new Proxy(client, {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (value && typeof value === 'object') {
        return new Proxy(value as object, {
          get(model, method, modelReceiver) {
            const fn = Reflect.get(model, method, modelReceiver);
            if (typeof fn !== 'function') return fn;
            return (...args: unknown[]) => retry(() => (fn as (...a: unknown[]) => Promise<unknown>).apply(model, args));
          },
        });
      }
      return value;
    },
  });
}

export function getPrisma(): Promise<PrismaClient> {
  if (!clientPromise) {
    clientPromise = createClient().catch((error) => {
      clientPromise = undefined;
      throw error;
    });
  }
  return clientPromise;
}

/**
 * Proxy lazy para conservar la API `prisma.user.findMany(...)` sin abrir conexión
 * durante el build ni al importar módulos en tests.
 */
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    if (prop === 'then') return undefined;
    return new Proxy({}, {
      get(_delegateTarget, method) {
        if (typeof method !== 'string') return undefined;
        return (...args: unknown[]) =>
          getPrisma().then((client) => {
            const delegate = (client as unknown as Record<string | symbol, unknown>)[prop] as
              | Record<string, unknown>
              | undefined;
            const fn = delegate?.[method];
            if (typeof fn !== 'function') {
              throw new Error(`Método Prisma no disponible: ${String(prop)}.${method}`);
            }
            return (fn as (...a: unknown[]) => Promise<unknown>).apply(delegate, args);
          });
      },
    });
  },
});

/** Cierra el pool compartido (útil en scripts y tests). */
export async function closeDatabase(): Promise<void> {
  if (poolPromise) {
    const pool = await poolPromise;
    await pool.end();
    poolPromise = undefined;
    clientPromise = undefined;
  }
}
