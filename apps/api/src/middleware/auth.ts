import { createServerAuth } from '@aws-amplifygen3/auth-js/server';
import { config } from '../config';
import { prisma } from '../lib/prisma';

/** Identidad de negocio derivada de la sesión A2 (Amplify Auth). */
export interface AuthPayload {
  userId: string;
  email: string;
  name: string;
  role: string;
}

export interface SessionIdentity {
  id: string;
  email: string;
  name: string;
}

/**
 * Valida la sesión en el servidor usando Amplify Auth (A2).
 * Nunca acepta JWT propio, tokens en URL ni `localStorage`.
 * Devuelve null si no hay sesión válida o si faltan las variables de backend.
 */
export async function getSessionIdentity(request: Request): Promise<SessionIdentity | null> {
  const baseUrl = config.amplifyBackendUrl;
  const publishableKey = config.amplifyPublishableKey;
  if (!baseUrl || !publishableKey) return null;

  try {
    const auth = createServerAuth({
      baseUrl: `${baseUrl.replace(/\/$/, '')}/auth`,
      publishableKey,
      headers: request.headers,
    });
    const { data, error } = await auth.getUser();
    if (error || !data?.user?.id || !data.user.email) return null;
    return {
      id: data.user.id,
      email: data.user.email.toLowerCase(),
      name: data.user.name || data.user.email.split('@')[0],
    };
  } catch {
    return null;
  }
}

/**
 * Resuelve el usuario de negocio y su rol desde la BD.
 * Crea el registro de aplicación en el primer acceso (el rol por defecto es USER;
 * ADMIN se asigna explícitamente en BD, nunca desde el cliente).
 */
export async function requireAuth(request: Request): Promise<AuthPayload> {
  const identity = await getSessionIdentity(request);
  if (!identity) {
    throw new UnauthorizedError('Sesión no válida o inexistente');
  }

  const user = await prisma.user.upsert({
    where: { id: identity.id },
    create: {
      id: identity.id,
      email: identity.email,
      name: identity.name,
      role: 'USER',
    },
    update: {
      email: identity.email,
      name: identity.name,
    },
  });

  return {
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  };
}

export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor(message = 'No autorizado') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends Error {
  readonly status = 403;
  constructor(message = 'Acceso denegado') {
    super(message);
    this.name = 'ForbiddenError';
  }
}

export class BadRequestError extends Error {
  readonly status = 400;
  constructor(message = 'Solicitud inválida') {
    super(message);
    this.name = 'BadRequestError';
  }
}

export class NotFoundError extends Error {
  readonly status = 404;
  constructor(message = 'Recurso no encontrado') {
    super(message);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends Error {
  readonly status = 409;
  constructor(message = 'Conflicto') {
    super(message);
    this.name = 'ConflictError';
  }
}
