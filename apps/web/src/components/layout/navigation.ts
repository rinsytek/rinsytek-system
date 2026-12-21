export interface NavItem {
  label: string;
  path: string;
  icon: string;
  exact?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Centro de Control', path: '/dashboard', icon: 'space_dashboard' },
  { label: 'Cotizaciones', path: '/quotes', icon: 'request_quote' },
  { label: 'Clientes', path: '/clients', icon: 'domain' },
  { label: 'Configuración', path: '/settings', icon: 'settings' },
];

export const BRAND = {
  name: 'Rinsytek System',
  shortName: 'Rinsytek',
  tagline: 'Gestión de Cotizaciones',
};
