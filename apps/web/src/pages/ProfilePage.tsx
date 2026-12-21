import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@lib/api';
import { useAuthStore } from '@lib/store/authStore';
import { PageHeader } from '@components/ui/PageHeader';
import { Button } from '@components/ui/Button';
import { Card } from '@components/ui/Card';
import { Badge } from '@components/ui/Badge';

interface MeResponse {
  id: string;
  email: string;
  name: string;
  role: string;
  picture?: string;
}

export function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);

  const { data: me } = useQuery<MeResponse>({
    queryKey: ['me'],
    queryFn: () => api.get<MeResponse>('/auth/me'),
  });

  const name = me?.name ?? user?.name ?? 'Usuario';
  const email = me?.email ?? user?.email ?? '—';
  const picture = me?.picture ?? user?.picture;
  const role = me?.role ?? (user?.roles?.[0] ?? 'USUARIO');
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

  const logout = () => {
    clearAuth();
    navigate('/login');
  };

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        badge={<Badge tone="primary" icon="person">Mi Cuenta</Badge>}
        title="Perfil"
        subtitle="Información de tu cuenta y sesión activa"
        actions={
          <Button variant="secondary" icon="logout" onClick={logout}>Cerrar sesión</Button>
        }
      />

      <div className="grid grid-cols-12 gap-space-lg">
        <div className="col-span-12 lg:col-span-4">
          <Card bodyClassName="flex flex-col items-center text-center gap-2">
            <div className="relative w-20 h-20 rounded-full bg-primary text-white flex items-center justify-center overflow-hidden">
              <span className="text-headline-md font-bold">{initials}</span>
              {picture ? (
                <img
                  src={picture}
                  alt={name}
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => e.currentTarget.classList.add('hidden')}
                />
              ) : null}
            </div>
            <h2 className="text-headline-sm text-ink font-headline">{name}</h2>
            <p className="text-body-sm text-ink-secondary break-all">{email}</p>
            <Badge tone="success" icon="verified_user" size="sm">
              {role === 'ADMIN' || role === 'admin' ? 'Administrador' : 'Usuario'}
            </Badge>
          </Card>
        </div>

        <div className="col-span-12 lg:col-span-8 flex flex-col gap-space-lg">
          <Card title="Sesión" subtitle="Detalles de tu cuenta autenticada con Google">
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-lg border border-border p-3.5">
                  <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold">Nombre</p>
                  <p className="text-body-md text-ink mt-0.5">{name}</p>
                </div>
                <div className="rounded-lg border border-border p-3.5">
                  <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold">Correo</p>
                  <p className="text-body-md text-ink mt-0.5 break-all">{email}</p>
                </div>
                <div className="rounded-lg border border-border p-3.5">
                  <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold">Rol</p>
                  <p className="text-body-md text-ink mt-0.5">{role}</p>
                </div>
                <div className="rounded-lg border border-border p-3.5">
                  <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold">ID de usuario</p>
                  <p className="text-body-md text-ink mt-0.5 break-all">{me?.id ?? user?.id ?? '—'}</p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}