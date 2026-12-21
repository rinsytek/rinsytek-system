import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { NAV_ITEMS, BRAND } from './navigation';
import { Icon } from '@components/ui/Icon';
import { SyncIndicator } from './SyncIndicator';
import { useAuthStore } from '@lib/store/authStore';
import { api } from '@lib/api';
import type { Reminder } from '@rinsytek_system/shared';

interface DashboardData {
  reminders: Reminder[];
  recentDocuments: unknown[];
}

interface HeaderProps {
  onMenuClick?: () => void;
}

export function Header({ onMenuClick }: HeaderProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const current = NAV_ITEMS.find((item) =>
    item.exact ? pathname === item.path : pathname.startsWith(item.path)
  );

  const { data: dashboard } = useQuery<DashboardData>({
    queryKey: ['dashboard'],
    queryFn: async () => {
      try {
        return await api.get<DashboardData>('/dashboard');
      } catch {
        return { reminders: [], recentDocuments: [] };
      }
    },
  });

  const reminders: Reminder[] = dashboard?.reminders ?? [];

  const initials = (user?.name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || '?';

  const handleLogout = () => {
    clearAuth();
    setUserMenuOpen(false);
    navigate('/login');
  };

  return (
    <header className="flex items-center justify-between h-16 px-gutter-mobile md:px-gutter-desktop bg-surface-lowest border-b border-border shrink-0">
      <div className="flex items-center gap-2 min-w-0">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded text-ink-secondary hover:bg-surface-low hover:text-ink transition-colors"
          aria-label="Abrir menú"
        >
          <Icon name="menu" className="text-[22px]" />
        </button>
        <div className="min-w-0">
          <h1 className="text-headline-sm text-ink font-headline truncate">
            {current?.label ?? BRAND.name}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-1 md:gap-2">
        <SyncIndicator />

        <button
          className="p-2 rounded text-ink-secondary hover:bg-surface-low hover:text-ink transition-colors"
          aria-label="Buscar"
          onClick={() => navigate('/clients')}
        >
          <Icon name="search" className="text-[22px]" />
        </button>
        
        <div className="relative">
          <button
            className="relative p-2 rounded text-ink-secondary hover:bg-surface-low hover:text-ink transition-colors"
            aria-label="Notificaciones"
            onClick={() => {
              setNotificationsOpen((v) => !v);
              setUserMenuOpen(false);
            }}
          >
            <Icon name="notifications" className="text-[22px]" />
            {reminders.length > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-operational rounded-full ring-2 ring-surface-lowest" />
            )}
          </button>

          {notificationsOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNotificationsOpen(false)} />
              <div className="absolute right-0 top-12 z-50 w-80 bg-surface-lowest border border-border rounded-lg shadow-level-3 py-1.5 animate-fade-in">
                <div className="px-3.5 py-2 border-b border-border mb-1.5">
                  <p className="text-body-md font-medium text-ink">Notificaciones</p>
                  <p className="text-body-sm text-ink-secondary">
                    {reminders.length > 0 ? `Tienes ${reminders.length} documento${reminders.length === 1 ? '' : 's'} pendiente${reminders.length === 1 ? '' : 's'} de atención` : 'Todo al día'}
                  </p>
                </div>
                {reminders.length === 0 ? (
                  <div className="px-3.5 py-3 text-body-sm text-ink-secondary flex items-center gap-2">
                    <Icon name="notifications_off" className="text-[18px] text-ink-secondary" />
                    Sin alertas por ahora.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto">
                    {reminders.map((r) => (
                      <button
                        key={r.id}
                        className="w-full flex items-start gap-2.5 px-3.5 py-2.5 text-left hover:bg-surface-low transition-colors"
                        onClick={() => {
                          setNotificationsOpen(false);
                          navigate(`/preview/${r.documentId}`);
                        }}
                      >
                        <span className="mt-0.5 flex items-center justify-center w-7 h-7 rounded-lg bg-amber-50 text-amber-600 shrink-0">
                          <Icon name="schedule" className="text-[18px]" />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-body-md text-ink truncate">{r.folio} · {r.clientName}</span>
                          <span className="block text-body-sm text-ink-secondary">{r.message}</span>
                          <span className="block text-body-sm font-semibold text-ink mt-0.5">
                            {new Intl.NumberFormat('es-CL').format(Math.round(r.amount)).replace(/,/g, '.')} CLP
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="my-1.5 border-t border-border" />
                <button
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-body-md text-ink hover:bg-surface-low transition-colors text-left"
                  onClick={() => {
                    setNotificationsOpen(false);
                    navigate('/dashboard');
                  }}
                >
                  <Icon name="space_dashboard" className="text-[20px] text-ink-secondary" />
                  Ver tablero
                </button>
              </div>
            </>
          )}
        </div>

        <div className="relative ml-1 md:ml-2">
          <button
            onClick={() => setUserMenuOpen((v) => !v)}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-surface-low transition-colors"
            aria-label="Cuenta de usuario"
          >
            <div className="relative w-8 h-8 rounded-full bg-primary text-white flex items-center justify-center overflow-hidden">
              <span className="text-label-sm font-semibold">{initials}</span>
              {user?.picture ? (
                <img
                  src={user.picture}
                  alt={user.name || 'Usuario'}
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => e.currentTarget.classList.add('hidden')}
                />
              ) : null}
            </div>
            <Icon
              name="expand_more"
              className="hidden md:inline-block text-[18px] text-ink-secondary"
            />
          </button>

          {userMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} />
              <div className="absolute right-0 top-12 z-50 w-56 bg-surface-lowest border border-border rounded-lg shadow-level-3 py-1.5 animate-fade-in">
                <div className="px-3.5 py-2 border-b border-border mb-1.5">
                  <p className="text-body-md font-medium text-ink truncate">{user?.name || 'Usuario'}</p>
                  <p className="text-body-sm text-ink-secondary truncate">{user?.email}</p>
                </div>
                <button
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-body-md text-ink hover:bg-surface-low transition-colors text-left"
                  onClick={() => {
                    setUserMenuOpen(false);
                    navigate('/profile');
                  }}
                >
                  <Icon name="person" className="text-[20px] text-ink-secondary" />
                  Perfil
                </button>
                <div className="my-1.5 border-t border-border" />
                <button
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-body-md text-red-600 hover:bg-red-50 transition-colors text-left"
                  onClick={handleLogout}
                >
                  <Icon name="logout" className="text-[20px]" />
                  Cerrar sesión
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
