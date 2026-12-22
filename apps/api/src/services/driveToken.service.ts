import { prisma } from '../lib/prisma';
import { decryptSecret, encryptSecret } from '../lib/tokenCrypto';

export interface DriveTokens {
  accessToken: string;
  refreshToken: string | null;
  expiry: Date | null;
}

/** Guarda tokens cifrados con AAD = id estable A2, en una tabla dedicada. */
export async function saveDriveTokens(userId: string, tokens: DriveTokens): Promise<void> {
  await prisma.driveToken.upsert({
    where: { userId },
    create: {
      userId,
      accessTokenEnc: encryptSecret(tokens.accessToken, userId),
      refreshTokenEnc: tokens.refreshToken ? encryptSecret(tokens.refreshToken, userId) : null,
      expiresAt: tokens.expiry,
    },
    update: {
      accessTokenEnc: encryptSecret(tokens.accessToken, userId),
      refreshTokenEnc: tokens.refreshToken ? encryptSecret(tokens.refreshToken, userId) : null,
      expiresAt: tokens.expiry,
    },
  });
}

/** Devuelve tokens descifrados o null si el usuario no ha conectado Drive. */
export async function loadDriveTokens(userId: string): Promise<DriveTokens | null> {
  const row = await prisma.driveToken.findUnique({ where: { userId } });
  if (!row) return null;
  const accessToken = decryptSecret(row.accessTokenEnc, userId);
  const refreshToken = decryptSecret(row.refreshTokenEnc, userId);
  if (!accessToken) return null;
  return { accessToken, refreshToken, expiry: row.expiresAt };
}

export async function deleteDriveTokens(userId: string): Promise<void> {
  await prisma.driveToken.deleteMany({ where: { userId } });
}
