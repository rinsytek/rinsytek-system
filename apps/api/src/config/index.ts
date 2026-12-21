import dotenv from 'dotenv';

dotenv.config();

/** Scopes permitidos. Cualquier otro valor en GOOGLE_DRIVE_SCOPES hace fallar el arranque. */
const ALLOWED_GOOGLE_SCOPES = new Set([
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/drive.file',
]);

const DEFAULT_GOOGLE_SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/drive.file',
];

function parseGoogleScopes(): string[] {
  const raw = process.env.GOOGLE_DRIVE_SCOPES;
  const scopes = (raw ? raw.split(',') : DEFAULT_GOOGLE_SCOPES)
    .map((s) => s.trim())
    .filter(Boolean);
  const notAllowed = scopes.filter((s) => !ALLOWED_GOOGLE_SCOPES.has(s));
  if (notAllowed.length > 0) {
    throw new Error(`GOOGLE_DRIVE_SCOPES contiene scopes no permitidos: ${notAllowed.join(', ')}`);
  }
  if (!scopes.includes('https://www.googleapis.com/auth/drive.file')) {
    throw new Error('GOOGLE_DRIVE_SCOPES debe incluir https://www.googleapis.com/auth/drive.file');
  }
  return scopes;
}

function parseCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN || 'http://localhost:5173';
  const origins = raw.split(',').map((s) => s.trim()).filter(Boolean);
  if (origins.includes('*')) {
    throw new Error('CORS_ORIGIN no puede ser "*"');
  }
  return origins;
}

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || 'dev-secret-change-me';

if (nodeEnv === 'production' && jwtSecret === 'dev-secret-change-me') {
  throw new Error('JWT_SECRET debe configurarse en producción (valor por defecto rechazado)');
}

export const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv,
  isProduction: nodeEnv === 'production',
  databaseUrl: process.env.DATABASE_URL || '',
  jwt: {
    secret: jwtSecret,
    // Antes: 7d. Una cookie de larga vida aumenta el impacto de un robo de sesión.
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    cookieName: 'rinsytek_session',
    cookieMaxAgeMs: 24 * 60 * 60 * 1000,
  },
  session: {
    cookieName: 'rinsytek_session',
    cookieMaxAgeMs: 24 * 60 * 60 * 1000,
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID || '',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    redirectUri: process.env.GOOGLE_REDIRECT_URI || '',
    scopes: parseGoogleScopes(),
  },
  drive: {
    rootFolder: process.env.DRIVE_ROOT_FOLDER || 'Rinsytek System',
    // Base64 de 32 bytes o hex de 64 caracteres. NUNCA un valor por defecto en producción.
    tokenEncryptionKey: process.env.DRIVE_TOKEN_ENCRYPTION_KEY || '',
  },
  corsOrigins: parseCorsOrigins(),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  pdfOutputDir: process.env.PDF_OUTPUT_DIR || './generated',
  // Apagado por defecto: ADMIN también queda limitado a sus propios registros.
  allowCrossTenantAdmin: process.env.TENANT_ADMIN_CROSS_ACCESS === 'true',
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    fromName: process.env.SMTP_FROM_NAME || 'Rinsytek System',
    fromEmail: process.env.SMTP_FROM_EMAIL || '',
  },
  dte: {
    enabled: process.env.DTE_ENABLED === 'true',
    baseUrl: process.env.DTE_BASE_URL || 'https://libredte.cl/api',
    hash: process.env.DTE_HASH || '',
    emisor: {
      rut: process.env.DTE_EMISOR_RUT || '',
      razonSocial: process.env.DTE_EMISOR_RAZON_SOCIAL || '',
      giro: process.env.DTE_EMISOR_GIRO || '',
      direccion: process.env.DTE_EMISOR_DIRECCION || '',
      comuna: process.env.DTE_EMISOR_COMUNA || '',
      actividadEconomica: Number(process.env.DTE_EMISOR_ACTIVIDAD || 0),
    },
  },
};

export function requireEnv(...keys: string[]): void {
  const missing = keys.filter((k) => !process.env[k]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}
