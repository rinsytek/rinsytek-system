export const DOCUMENT_STATUS_LABELS: Record<string, string> = {
  BORRADOR: 'Borrador',
  PENDIENTE: 'Pendiente',
  ENVIADA: 'Enviada',
  APROBADA: 'Aprobada',
  FACTURADA: 'Facturada',
  PAGADA: 'Pagada',
  CANCELADA: 'Cancelada',
  VENCIDA: 'Vencida',
};

export const CLIENT_STATUS_LABELS: Record<string, string> = {
  ACTIVO: 'Cliente Activo',
  PROSPECTO: 'Prospecto',
  NEGOCIACION: 'En Negociación',
  INACTIVO: 'Inactivo',
};

export const CURRENCY_SYMBOLS: Record<string, string> = {
  CLP: '$',
  USD: 'US$',
  EUR: '€',
  UF: 'UF',
};

export const DEFAULT_TAX_RATE = 19;

export const DEFAULT_UNITS = ['hrs', 'ud', 'días', 'meses', 'kg', 'm2', 'proyecto'];

export const PAYMENT_TERMS = [
  'Transferencia 30d',
  'Al contado',
  '50/50',
  'Domiciliación SEPA',
  'Credito 60d',
];

export const DRIVE_BASE_FOLDER = 'Rinsytek System';
export const DRIVE_CLIENTS_FOLDER = 'Clientes';
export const DRIVE_STRUCTURE = {
  root: DRIVE_BASE_FOLDER,
  clients: `${DRIVE_BASE_FOLDER}/${DRIVE_CLIENTS_FOLDER}`,
  cotizaciones: `${DRIVE_BASE_FOLDER}/Cotizaciones`,
  facturas: `${DRIVE_BASE_FOLDER}/Facturas`,
};

export const MIN_SIDEBAR_WIDTH = 260;
export const SIDEBAR_COLLAPSED_WIDTH = 68;
export const PANEL_MAX_WIDTH = 1200;
