import crypto from 'node:crypto';
import { config } from '../config';

/**
 * Cifrado en reposo para los tokens de Google Drive.
 * AES-256-GCM con IV aleatorio por valor y AAD = email del usuario,
 * para que un ciphertext no pueda copiarse de un usuario a otro.
 *
 * Formato guardado en BD: enc:v1:<ivBase64>:<tagBase64>:<cipherBase64>
 */
const PREFIX = 'enc:v1:';

function loadKey(): Buffer {
  const raw = config.drive.tokenEncryptionKey.trim();
  if (!raw) {
    throw new Error('DRIVE_TOKEN_ENCRYPTION_KEY no está configurada; no se pueden guardar tokens de Drive');
  }
  let key: Buffer;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) {
    key = Buffer.from(raw, 'hex');
  } else {
    key = Buffer.from(raw, 'base64');
  }
  if (key.length !== 32) {
    throw new Error('DRIVE_TOKEN_ENCRYPTION_KEY debe ser base64 de 32 bytes o hex de 64 caracteres');
  }
  return key;
}

export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

export function encryptSecret(plaintext: string, aad: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', loadKey(), iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSecret(value: string | null | undefined, aad: string): string | null {
  if (!value) return null;
  // Compatibilidad con datos existentes en texto plano: se devuelve tal cual
  // y se vuelve a cifrar al siguiente refresco. Migración pendiente antes de deployed.
  if (!isEncrypted(value)) return value;
  const parts = value.slice(PREFIX.length).split(':');
  if (parts.length !== 3) {
    throw new Error('Token cifrado con formato inválido');
  }
  const [ivB64, tagB64, cipherB64] = parts;
  const decipher = crypto.createDecipheriv('aes-256-gcm', loadKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAAD(Buffer.from(aad, 'utf8'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  return Buffer.concat([decipher.update(Buffer.from(cipherB64, 'base64')), decipher.final()]).toString('utf8');
}
