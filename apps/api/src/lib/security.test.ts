import { describe, it, expect, beforeEach } from 'vitest';
import { decryptSecret, encryptSecret, isEncrypted } from './tokenCrypto';
import { clientScope, driveFileScope, jobScope, quoteScope, scoped } from '../middleware/tenant';

const USER_A = { userId: 'user-a', email: 'a@rinsytek.cl', name: 'A', role: 'USER' };
const USER_B = { userId: 'user-b', email: 'b@rinsytek.cl', name: 'B', role: 'USER' };

describe('tokenCrypto (P1-B)', () => {
  const originalKey = process.env.DRIVE_TOKEN_ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.DRIVE_TOKEN_ENCRYPTION_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString('hex');
  });

  it('cifra y descifra con AAD del usuario A2', () => {
    const cipher = encryptSecret('token-secreto', USER_A.userId);
    expect(isEncrypted(cipher)).toBe(true);
    expect(cipher).not.toContain('token-secreto');
    expect(decryptSecret(cipher, USER_A.userId)).toBe('token-secreto');
  });

  it('rechaza descifrar con el AAD de otro usuario', () => {
    const cipher = encryptSecret('token-secreto', USER_A.userId);
    expect(() => decryptSecret(cipher, USER_B.userId)).toThrow(/No se pudo descifrar/);
  });

  it('rechaza texto plano (sin compatibilidad)', () => {
    expect(() => decryptSecret('token-plano', USER_A.userId)).toThrow(/sin cifrar/);
  });

  it('exige clave de cifrado configurada', () => {
    delete process.env.DRIVE_TOKEN_ENCRYPTION_KEY;
    expect(() => encryptSecret('abc', USER_A.userId)).toThrow(/DRIVE_TOKEN_ENCRYPTION_KEY/);
  });

  it('rechaza clave de longitud incorrecta', () => {
    process.env.DRIVE_TOKEN_ENCRYPTION_KEY = 'corta';
    expect(() => encryptSecret('abc', USER_A.userId)).toThrow(/32 bytes/);
  });

  it('restaura la variable de entorno', () => {
    if (originalKey === undefined) delete process.env.DRIVE_TOKEN_ENCRYPTION_KEY;
    else process.env.DRIVE_TOKEN_ENCRYPTION_KEY = originalKey;
  });
});

describe('scopes de tenant (P1-C)', () => {
  it('limita quotes, clients, drive files y tareas al usuario autenticado', () => {
    expect(quoteScope(USER_A)).toEqual({ createdById: 'user-a' });
    expect(clientScope(USER_A)).toEqual({ userId: 'user-a' });
    expect(driveFileScope(USER_A)).toEqual({ ownerId: 'user-a' });
    expect(jobScope(USER_A)).toEqual({ userId: 'user-a' });
    expect(quoteScope(USER_A)).not.toEqual(quoteScope(USER_B));
  });

  it('combina scope con filtros propios sin sobrescribir la propiedad', () => {
    expect(scoped(clientScope(USER_A), { id: 'c1' })).toEqual({
      AND: [{ userId: 'user-a' }, { id: 'c1' }],
    });
  });

  it('no permite cruce de tenant aunque el usuario sea ADMIN (flag apagado)', () => {
    const admin = { ...USER_A, role: 'ADMIN' };
    expect(clientScope(admin)).toEqual({ userId: 'user-a' });
    expect(driveFileScope(admin)).toEqual({ ownerId: 'user-a' });
  });
});
