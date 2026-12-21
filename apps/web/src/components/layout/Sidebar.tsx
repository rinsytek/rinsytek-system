import { NavLink } from 'react-router-dom';
import { NAV_ITEMS, BRAND } from './navigation';
import { Icon } from '@components/ui/Icon';

interface SidebarProps {
  collapsed?: boolean;
  onClose?: () => void;
}

export function Sidebar({ collapsed = false, onClose }: SidebarProps) {
  return (
    <aside
      className={[
        'flex flex-col bg-surface-lowest border-r border-border transition-[width] duration-200 ease-in-out',
        collapsed ? 'w-sidebar-collapsed' : 'w-sidebar-width',
      ].join(' ')}
    >
      <div className="flex items-center justify-between h-16 px-4 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/rinsytek-logo.png"
            alt={`${BRAND.name} logo`}
            className="w-9 h-9 rounded-lg object-contain shrink-0"
          />
          {!collapsed && (
            <div className="min-w-0">
              <span className="block text-headline-sm text-ink font-headline truncate">{BRAND.name}</span>
              <span className="block text-body-sm text-ink-secondary truncate">{BRAND.tagline}</span>
            </div>
          )}
        </div>
        {!collapsed && onClose && (
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded text-ink-secondary hover:bg-surface-low hover:text-ink transition-colors"
            aria-label="Cerrar menú"
          >
            <Icon name="close" className="text-[20px]" />
          </button>
        )}
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.exact}
            onClick={onClose}
            className={({ isActive }) => [
              'flex items-center rounded-lg transition-colors',
              collapsed ? 'justify-center px-3 py-2.5' : 'px-3 py-2.5 gap-3',
              isActive
                ? 'bg-secondary text-white'
                : 'text-ink-secondary hover:bg-surface-low hover:text-ink',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <Icon
              name={item.icon}
              className={collapsed ? 'text-[22px] shrink-0' : 'text-[22px] shrink-0'}
            />
            {!collapsed && <span className="text-label-md truncate">{item.label}</span>}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
