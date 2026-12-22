import crypto from 'crypto';
import { config } from '@rinsytek_system/api/config';
import { BadRequestError, ForbiddenError } from '@rinsytek_system/api/middleware/auth';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutos

function getKey(): Buffer {
  const raw = config.drive.tokenEncryptionKey;
  if (!raw) {
    throw new BadRequestError('DRIVE_TOKEN_ENCRYPTION_KEY no está configurada');
  }
  // Acepta base64 (32 bytes) o hex (64 chars), igual que tokenCrypto.
  const b64 = Buffer.from(raw, 'base64');
  if (b64.length === 32) return b64;
  const hex = Buffer.from(raw, 'hex');
  if (hex.length === 32) return hex;
  // Fallback: derivar un hash estable de 32 bytes (no ideal, pero evita bloqueo en dev).
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

function b64url(input: Buffer | string): string {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input, 'utf8');
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromB64url(input: string): Buffer {
  const pad = input.length % 4 === 0 ? '' : '='.repeat(4 - (input.length % 4));
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64');
}

export function createDriveOAuthState(userId: string): string {
  const nonce = crypto.randomBytes(16).toString('hex');
  const ts = Date.now().toString();
  const payload = `${userId}.${ts}.${nonce}`;
  const sig = crypto.createHmac('sha256', getKey()).update(payload).digest();
  return b64url(`${payload}.${b64url(sig)}`);
}

/** Valida el estado y devuelve el userId esperado. */
export function verifyDriveOAuthState(state: string | null | undefined): { userId: string } {
  if (!state) throw new BadRequestError('Falta el parámetro state');
  const decoded = fromB64url(state).toString('utf8');
  // payload: userId.ts.nonce.sigB64
  const parts = decoded.split('.');
  if (parts.length !== 4) throw new BadRequestError('Estado OAuth inválido');
  const [userId, tsStr, nonce, sigB64] = parts;
  if (!userId || !tsStr || !nonce || !sigB64) throw new BadRequestError('Estado OAuth inválido');
  const ts = Number(tsStr);
  if (!Number.isFinite(ts) || Date.now() - ts > STATE_TTL_MS) {
    throw new BadRequestError('El estado OAuth expiró, intenta conectar de nuevo');
  }
  const payload = `${userId}.${tsStr}.${nonce}`;
  const expected = crypto.createHmac('sha256', getKey()).update(payload).digest();
  const got = fromB64url(sigB64);
  if (got.length !== expected.length || !crypto.timingSafeEqual(got, expected)) {
    throw new ForbiddenError('Estado OAuth inválido');
  }
  return { userId };
}

export function buildDriveAuthUrl(state: string): string {
  const { google } = config;
  const params = new URLSearchParams({
    client_id: google.clientId,
    redirect_uri: google.redirectUri,
    response_type: 'code',
    scope: google.scopes.join(' '),
    access_type: 'offline',
    prompt: 'consent',
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}
