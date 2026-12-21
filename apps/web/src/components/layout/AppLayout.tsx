import { Outlet } from 'react-router-dom';
import { useUiStore } from '@lib/store/uiStore';
import { Sidebar } from './Sidebar';
import { Header } from './Header';

export function AppLayout() {
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const mobileMenuOpen = useUiStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useUiStore((s) => s.setMobileMenuOpen);

  return (
    <div className="flex h-screen bg-canvas font-body">
      <div className="hidden lg:block shrink-0">
        <Sidebar collapsed={sidebarCollapsed} />
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-ink/40 animate-fade-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 max-w-[85vw] animate-slide-up">
            <Sidebar onClose={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex flex-col flex-1 min-w-0">
        <Header onMenuClick={() => setMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-panel-max-width mx-auto w-full px-4 py-space-lg">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
