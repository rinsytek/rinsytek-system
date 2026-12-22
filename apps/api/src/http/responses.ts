import { z } from 'zod';
import { config } from '../config';
import {
  BadRequestError,
  ForbiddenError,
  requireAuth,
  type AuthPayload,
} from '../middleware/auth';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
};

export function jsonOk<T>(data: T, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return Response.json(
    { success: true, data },
    { status, headers: { ...NO_STORE_HEADERS, ...extraHeaders } }
  );
}

export function jsonError(message: string, status = 400, code?: string): Response {
  return Response.json(
    { success: false, error: message, ...(code ? { code } : {}) },
    { status, headers: NO_STORE_HEADERS }
  );
}

/** Verifica el Origin en mutaciones para reducir riesgo CSRF en modo cookie. */
export function assertOrigin(request: Request): void {
  if (request.method === 'GET' || request.method === 'HEAD' || request.method === 'OPTIONS') return;
  const origin = request.headers.get('origin');
  if (origin) {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new ForbiddenError('Origen inválido');
    }
    const allowed = config.corsOrigins.some((item) => {
      try {
        const expected = new URL(item);
        return expected.origin === parsed.origin;
      } catch {
        return false;
      }
    });
    if (!allowed) {
      throw new ForbiddenError('Origen no permitido');
    }
    return;
  }
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    throw new ForbiddenError('Solicitud cross-site rechazada');
  }
}

export async function parseJson<S extends z.ZodTypeAny>(
  request: Request,
  schema: S
): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new BadRequestError('El cuerpo debe ser JSON válido');
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new BadRequestError(first ? `${first.path.join('.') || 'cuerpo'}: ${first.message}` : 'Payload inválido');
  }
  return result.data;
}

export function handleRouteError(error: unknown): Response {
  if (
    error &&
    typeof error === 'object' &&
    'status' in error &&
    typeof (error as { status: unknown }).status === 'number'
  ) {
    const status = (error as { status: number }).status;
    const message = error instanceof Error ? error.message : 'Error de solicitud';
    return jsonError(message, status);
  }
  if (error instanceof z.ZodError) {
    return jsonError(error.issues[0]?.message || 'Payload inválido', 400, 'VALIDATION_ERROR');
  }
  // No loguear tokens, cookies ni PII en producción.
  console.error('[api] error no controlado:', error instanceof Error ? error.name : 'unknown');
  return jsonError('Error interno del servidor', 500, 'INTERNAL_ERROR');
}

/** Envuelve un route handler con sesión A2, control de origen y formato {success, data}. */
export function withAuth(
  handler: (request: Request, user: AuthPayload, params: Record<string, string>) => Promise<Response>
) {
  return async (request: Request, context?: { params?: Promise<Record<string, string>> }): Promise<Response> => {
    try {
      assertOrigin(request);
      const user = await requireAuth(request);
      const params = context?.params ? await context.params : {};
      return await handler(request, user, params);
    } catch (error) {
      return handleRouteError(error);
    }
  };
}

/** Variante pública (health, OAuth callback): mantiene manejo de errores y cabeceras. */
export function withPublic(handler: (request: Request, params: Record<string, string>) => Promise<Response>) {
  return async (request: Request, context?: { params?: Promise<Record<string, string>> }): Promise<Response> => {
    try {
      const params = context?.params ? await context.params : {};
      return await handler(request, params);
    } catch (error) {
      return handleRouteError(error);
    }
  };
}
