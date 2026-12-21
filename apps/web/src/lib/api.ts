import type { ApiResponse } from '@rinsytek_system/shared';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

function resolvePath(path: string): string {
  // Anteponer /api si no viene incluido en la ruta
  return path.startsWith('/api') ? path : `/api${path}`;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  auth?: boolean;
}

export class ApiClientError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function getToken(): string | null {
  try {
    const raw = localStorage.getItem('rinsytek_system-auth');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.state?.accessToken || null;
  } catch {
    return null;
  }
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, headers = {}, auth = true } = options;

  const finalHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...headers,
  };

  if (auth) {
    const token = getToken();
    if (token) {
      finalHeaders['Authorization'] = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_URL}${resolvePath(path)}`, {
    method,
    headers: finalHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const contentType = response.headers.get('content-type') || '';
  let data: ApiResponse<T>;

  try {
    data = contentType.includes('application/json')
      ? await response.json()
      : ({ success: response.ok, data: (await response.text()) as unknown as T } as ApiResponse<T>);
  } catch {
    data = { success: false, error: 'Respuesta no válida del servidor' };
  }

  if (!response.ok) {
    throw new ApiClientError(data.error || 'Error en la solicitud', response.status);
  }

  return (data.data ?? data) as T;
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) => request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: RequestOptions) => request<T>(path, { ...options, method: 'DELETE' }),
  getBlob: async (path: string, options?: RequestOptions): Promise<Blob> => {
    const { method = 'GET', headers = {} } = options ?? {};
    const finalHeaders: Record<string, string> = { ...headers };
    const token = getToken();
    if (token) {
      finalHeaders['Authorization'] = `Bearer ${token}`;
    }
    const response = await fetch(`${API_URL}${resolvePath(path)}`, {
      method,
      headers: finalHeaders,
    });
    if (!response.ok) {
      let message: string | undefined;
      try {
        const body = (await response.json()) as { error?: string };
        message = body?.error;
      } catch {
        /* sin cuerpo JSON */
      }
      throw new ApiClientError(message || 'Error en la solicitud', response.status);
    }
    return response.blob();
  },
};

export { API_URL };
