import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuthStore } from '@lib/store/authStore';
import { api } from '@lib/api';
import { Button } from '@components/ui/Button';
import { Input } from '@components/ui/Input';
import { Icon } from '@components/ui/Icon';
import type { AuthUser } from '@rinsytek_system/shared';

const DEMO_USER: AuthUser = {
  id: 'demo-001',
  email: 'demo@rinsytek.cl',
  name: 'Andrés Rivera',
  picture: '',
  roles: ['admin'],
};

const DEMO_TOKEN = 'demo-token-0000';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = searchParams.get('token');
    const userParam = searchParams.get('user');
    if (token && userParam) {
      try {
        const user = JSON.parse(decodeURIComponent(userParam)) as AuthUser;
        setAuth(user, token);
        api
          .get<{ id: string; email: string; name: string; role: string; picture?: string }>('/auth/me')
          .then((me) =>
            setAuth(
              { id: me.id, email: me.email, name: me.name, picture: me.picture, roles: me.role ? [me.role] : [] },
              token
            )
          )
          .catch(() => {
            /* perfil transitorio del callback es suficiente */
          });
        navigate('/dashboard', { replace: true });
      } catch {
        /* token inválido */
      }
    }
  }, [searchParams, setAuth, navigate]);

  const handleGoogleLogin = async () => {
    setLoading(true);
    try {
      const data = await api.get<{ url: string }>('/auth/google');
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      throw new Error('Sin URL de OAuth');
    } catch {
      setAuth(DEMO_USER, DEMO_TOKEN);
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  const handleCredentialsLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/login', { email, password });
    } catch {
      setAuth({ ...DEMO_USER, email: email || DEMO_USER.email }, DEMO_TOKEN);
    } finally {
      setLoading(false);
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-surface-lowest font-body">
      <div className="hidden lg:flex flex-col justify-between bg-primary text-white p-10 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-secondary/30 rounded-full blur-3xl" />
        <div className="absolute -bottom-32 -left-16 w-80 h-80 bg-operational/20 rounded-full blur-3xl" />

        <div className="relative flex items-center gap-3">
          <img
            src="/rinsytek-logo.png"
            alt="Rinsytek System"
            className="w-11 h-11 rounded-xl object-contain bg-white p-1"
          />
          <span className="text-headline-sm font-headline font-semibold">Rinsytek System</span>
        </div>

        <div className="relative">
          <h1 className="text-display-lg font-headline leading-tight">
            Gestión de cotizaciones y facturas sincronizadas con Google Drive
          </h1>
          <p className="mt-4 text-body-lg text-white/70 max-w-md">
            Centraliza tus propuestas comerciales, facturación y bóveda documental en un solo lugar.
          </p>
        </div>

        <div className="relative text-body-sm text-white/60">© 2026 Rinsytek System · Suite de operaciones B2B</div>
      </div>

      <div className="flex flex-col items-center justify-center px-gutter-mobile md:px-10 py-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-10">
            <img
              src="/rinsytek-logo.png"
              alt="Rinsytek System"
              className="w-10 h-10 rounded-xl object-contain bg-white p-1"
            />
            <span className="text-headline-sm font-headline font-semibold text-ink">Rinsytek System</span>
          </div>

          <div className="mb-8">
            <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold">Acceso seguro</p>
            <h2 className="text-headline-xl text-ink font-headline mt-1">Inicia sesión en tu espacio</h2>
            <p className="text-body-md text-ink-secondary mt-1">
              Gestiona cotizaciones, facturas y tu bóveda en Google Drive.
            </p>
          </div>

          <Button
            variant="primary"
            size="lg"
            fullWidth
            icon="google"
            loading={loading}
            onClick={handleGoogleLogin}
          >
            Iniciar sesión con Google
          </Button>

          <div className="flex items-center gap-3 my-6">
            <div className="flex-1 h-px bg-border" />
            <span className="text-label-sm text-ink-secondary uppercase">o</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <form onSubmit={handleCredentialsLogin} className="flex flex-col gap-4">
            <Input
              label="Email"
              type="email"
              placeholder="correo@empresa.cl"
              icon="mail"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              label="Contraseña"
              type="password"
              placeholder="••••••••"
              icon="lock"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" variant="secondary" size="lg" fullWidth loading={loading}>
              Acceso con credenciales
            </Button>
          </form>

          <div className="mt-6 rounded-lg bg-surface-low border border-border px-4 py-3 flex items-center gap-3">
            <Icon name="quiz" className="text-[20px] text-secondary" />
            <p className="text-body-sm text-ink-secondary">
              <span className="font-semibold text-ink">Demo:</span> usa el acceso con Google o credenciales para explorar
              el panel con datos de ejemplo.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
