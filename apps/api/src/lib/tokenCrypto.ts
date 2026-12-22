import crypto from 'node:crypto';
import '../config'; // carga dotenv una vez

/**
 * Cifrado en reposo para tokens de Google Drive.
 * AES-256-GCM con IV aleatorio por valor y AAD ligado al id estable del usuario A2.
 * No hay compatibilidad con texto plano: todo valor debe tener el prefijo enc:v1:.
 *
 * Formato guardado en BD: enc:v1:<ivBase64>:<tagBase64>:<cipherBase64>
 */
const PREFIX = 'enc:v1:';

export function loadEncryptionKey(): Buffer {
  const raw = (process.env.DRIVE_TOKEN_ENCRYPTION_KEY || '').trim();
  if (!raw) {
    throw new Error('DRIVE_TOKEN_ENCRYPTION_KEY no está configurada; no se pueden guardar ni leer tokens de Drive');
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

/** AAD estable basado en el id inmutable del usuario de Amplify Auth (A2), no en su email. */
export function tokenAad(userId: string): string {
  if (!userId || userId.trim().length === 0) {
    throw new Error('Se requiere un userId estable para cifrar tokens de Drive');
  }
  return `rinsytek:drive-token:v1:${userId}`;
}

export function isEncrypted(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

export function encryptSecret(plaintext: string, userId: string): string {
  if (!plaintext) {
    throw new Error('No se puede cifrar un token vacío');
  }
  const key = loadEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(tokenAad(userId), 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSecret(stored: string | null | undefined, userId: string): string | null {
  if (stored === null || stored === undefined) return null;
  if (!isEncrypted(stored)) {
    throw new Error('Se rechazó un token de Drive sin cifrar; no existe compatibilidad con texto plano');
  }
  const key = loadEncryptionKey();
  const parts = stored.slice(PREFIX.length).split(':');
  if (parts.length !== 3) {
    throw new Error('Formato de token cifrado inválido');
  }
  const [ivB64, tagB64, cipherB64] = parts;
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(cipherB64, 'base64');
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
    throw new Error('Formato de token cifrado inválido');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(tokenAad(userId), 'utf8'));
  decipher.setAuthTag(tag);
  try {
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  } catch {
    // No incluir el token ni el plaintext en el error.
    throw new Error('No se pudo descifrar el token de Drive (clave o usuario incorrectos)');
  }
}
