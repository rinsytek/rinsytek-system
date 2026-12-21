import { Router, type Response } from 'express';
import { prisma } from '../lib/prisma';
import { config } from '../config';
import { authenticate, signToken } from '../middleware/auth';
import { encryptSecret } from '../lib/tokenCrypto';

const authRouter = Router();

interface GoogleTokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
}

interface GoogleUserInfo {
  id?: string;
  email?: string;
  name?: string;
  picture?: string;
}

function webOrigin(): string {
  return config.corsOrigins[0];
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie(config.session.cookieName, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    maxAge: config.session.cookieMaxAgeMs,
    path: '/',
  });
}

function buildOAuthUrl(): string {
  const params = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: config.google.redirectUri,
    response_type: 'code',
    scope: config.google.scopes.join(' '),
    access_type: 'offline',
    prompt: 'consent',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

async function exchangeCodeForToken(code: string): Promise<GoogleTokenResponse> {
  const body = new URLSearchParams({
    code,
    client_id: config.google.clientId,
    client_secret: config.google.clientSecret,
    redirect_uri: config.google.redirectUri,
    grant_type: 'authorization_code',
  });
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  if (!res.ok) {
    throw new Error('Fallo al intercambiar el código de Google');
  }
  return (await res.json()) as GoogleTokenResponse;
}

async function getGoogleUser(accessToken: string): Promise<GoogleUserInfo> {
  const res = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error('Fallo al obtener el perfil de Google');
  }
  return (await res.json()) as GoogleUserInfo;
}

async function upsertUser(profile: GoogleUserInfo, tokens?: GoogleTokenResponse) {
  const email = (profile.email || '').trim().toLowerCase();
  if (!email) {
    throw new Error('No se pudo determinar el email del usuario de Google');
  }
  const aad = email;
  const tokenData = tokens
    ? {
        googleAccessToken: encryptSecret(tokens.access_token, aad),
        googleRefreshToken: tokens.refresh_token ? encryptSecret(tokens.refresh_token, aad) : null,
        googleTokenExpiry: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null,
      }
    : {};
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return prisma.user.update({
      where: { id: existing.id },
      data: {
        name: profile.name ?? existing.name,
        picture: profile.picture ?? existing.picture,
        googleId: profile.id ?? existing.googleId,
        ...tokenData,
      },
    });
  }
  return prisma.user.create({
    data: {
      email,
      name: profile.name || email,
      picture: profile.picture,
      googleId: profile.id,
      role: 'USER',
      ...tokenData,
    },
  });
}

/** Errores genéricos en la URL: el detalle se escribe en logs del servidor, nunca en el navegador. */
function redirectWithError(err: unknown): string {
  console.error('[auth] fallo de autenticación:', err instanceof Error ? err.message : 'desconocido');
  return `${webOrigin()}/login?error=auth_failed`;
}

authRouter.get('/google', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, data: { url: buildOAuthUrl() } });
});

authRouter.get('/google/callback', async (req, res) => {
  try {
    const code = req.query.code as string | undefined;
    const oauthError = req.query.error as string | undefined;
    if (oauthError) {
      console.error('[auth] Google devolvió error en el callback:', oauthError);
      res.redirect(`${webOrigin()}/login?error=auth_failed`);
      return;
    }
    if (!code) {
      res.redirect(`${webOrigin()}/login?error=auth_failed`);
      return;
    }
    const tokenData = await exchangeCodeForToken(code);
    const profile = await getGoogleUser(tokenData.access_token);
    const user = await upsertUser(profile, tokenData);
    const token = signToken({ userId: user.id, email: user.email, name: user.name, role: user.role });

    // Antes: /login?token=<JWT>&user=<JSON con PII>. Ahora la sesión viaja sólo en cookie HttpOnly.
    setSessionCookie(res, token);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.redirect(`${webOrigin()}/login?auth=success`);
  } catch (err) {
    res.redirect(redirectWithError(err));
  }
});

authRouter.post('/token', async (req, res, next) => {
  try {
    const { access_token } = (req.body || {}) as { access_token?: string };
    if (!access_token) {
      res.status(400).json({ success: false, error: 'access_token es requerido' });
      return;
    }
    const profile = await getGoogleUser(access_token);
    const user = await upsertUser(profile);
    const token = signToken({ userId: user.id, email: user.email, name: user.name, role: user.role });
    setSessionCookie(res, token);
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: { user: { id: user.id, email: user.email, name: user.name, role: user.role, picture: user.picture } },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user!.userId } });
    if (!user) {
      res.status(404).json({ success: false, error: 'Usuario no encontrado' });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        picture: user.picture,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(config.session.cookieName, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    path: '/',
  });
  res.json({ success: true, message: 'Sesión cerrada' });
});

export { authRouter };
