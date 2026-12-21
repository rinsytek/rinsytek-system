import { config } from '../../config';
import type {
  LibreDteEmitirResponse,
  LibreDteEstadoResponse,
  LibreDteGenerarResponse,
} from './types';
import { rutDigitsOnly } from './utils';

export class DteProviderError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 502) {
    super(message);
    this.statusCode = statusCode;
  }
}

interface RequestOptions {
  method: 'GET' | 'POST';
  path: string;
  query?: Record<string, string | number>;
  body?: unknown;
}

function baseCredentials(): string | null {
  const hash = config.dte.hash;
  if (!hash) return null;
  const re = /^[A-Za-z0-9+/=]{10,}$/;
  return re.test(hash) ? hash : Buffer.from(`X:${hash}`, 'utf8').toString('base64');
}

export class LibreDteClient {
  private baseUrl: string;
  private credentials: string | null;

  constructor(baseUrl = config.dte.baseUrl, credentials = baseCredentials()) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.credentials = credentials;
  }

  get configured(): boolean {
    return !!this.credentials && !!config.dte.emisor.rut;
  }

  private async request<T>(opts: RequestOptions): Promise<T> {
    if (!this.credentials) {
      throw new DteProviderError('LibreDTE no configurado: falta DTE_HASH o DTE_API_KEY', 503);
    }

    const query = opts.query
      ? '?' +
        Object.entries(opts.query)
          .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
          .join('&')
      : '';
    const res = await fetch(`${this.baseUrl}${opts.path}${query}`, {
      method: opts.method,
      headers: {
        Authorization: `Basic ${this.credentials}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });

    if (!res.ok) {
      const text = await res.text();
      throw new DteProviderError(
        `LibreDTE respondió ${res.status}: ${text.slice(0, 400)}`,
        res.status === 401 ? 502 : 502
      );
    }

    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      return (await res.json()) as T;
    }
    return (await res.text()) as unknown as T;
  }

  async emitirTemporal(payload: unknown): Promise<LibreDteEmitirResponse> {
    return this.request<LibreDteEmitirResponse>({
      method: 'POST',
      path: '/documentos/emitir',
      query: { normalizar: 1, formato: 'json', links: 0, email: 0 },
      body: payload,
    });
  }

  async generar(folioDte: {
    emisor: string;
    receptor: string;
    dte: number;
    codigo: string;
  }): Promise<LibreDteGenerarResponse> {
    return this.request<LibreDteGenerarResponse>({
      method: 'POST',
      path: '/documentos/generar',
      query: { getXML: 1, links: 1, email: 0, retry: 10, gzip: 0 },
      body: {
        emisor: rutDigitsOnly(folioDte.emisor),
        receptor: rutDigitsOnly(folioDte.receptor),
        dte: folioDte.dte,
        codigo: folioDte.codigo,
      },
    });
  }

  async estado(tipoDte: number, folio: number, emisorRut: string): Promise<LibreDteEstadoResponse> {
    return this.request<LibreDteEstadoResponse>({
      method: 'GET',
      path: `/dte_emitidos/estado/${tipoDte}/${folio}/${emisorRut}`,
      query: { formato: 'json' },
    });
  }

  async pdf(tipoDte: number, folio: number, emisorRut: string): Promise<Buffer> {
    const res = await fetch(
      `${this.baseUrl}/dte_emitidos/pdf/${tipoDte}/${folio}/${emisorRut}?formato=general&papelContinuo=0`,
      {
        method: 'GET',
        headers: {
          Authorization: `Basic ${this.credentials}`,
          Accept: 'application/pdf',
        },
      }
    );
    if (!res.ok) {
      const text = await res.text();
      throw new DteProviderError(`LibreDTE no generó PDF: ${text.slice(0, 200)}`, 502);
    }
    return Buffer.from(await res.arrayBuffer());
  }
}

export const libreDteClient = new LibreDteClient();