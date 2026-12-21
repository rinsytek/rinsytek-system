import { PrismaClient } from '@prisma/client';

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 500;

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
      if (!isRetriable(error) || attempt === MAX_RETRIES) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, BASE_DELAY_MS * 2 ** attempt));
    }
  }
  throw lastError;
}

type ExtendedPrismaClient = ReturnType<typeof createPrismaClient>;

declare global {
  // eslint-disable-next-line no-var
  var __prisma: ExtendedPrismaClient | undefined;
}

function createPrismaClient() {
  return new PrismaClient().$extends({
    query: {
      $allOperations({ query, args }) {
        return retry(() => query(args));
      },
    },
  });
}

export const prisma: ExtendedPrismaClient = global.__prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  global.__prisma = prisma;
}