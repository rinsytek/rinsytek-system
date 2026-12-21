export interface DteEmisor {
  rut: string;
  razonSocial: string;
  giro: string;
  direccion: string;
  comuna: string;
  actividadEconomica: number;
}

export interface DteReceptor {
  rut: string;
  razonSocial: string;
  giro?: string | null;
  direccion?: string | null;
  comuna?: string | null;
  email?: string | null;
  telefono?: string | null;
}

export interface DteDetalleItem {
  description: string;
  detail?: string | null;
  quantity: number;
  unit?: string;
  unitPrice: number;
  discountPercent?: number;
  total: number;
}

export interface Dte33Totals {
  subtotal: number;
  discountGlobal: number;
  taxBase: number;
  taxTotal: number;
  total: number;
}

export interface Dte33PayloadInput {
  emisor: DteEmisor;
  receptor: DteReceptor;
  issueDate: string;
  paymentTerms?: string | null;
  currency: string;
  items: DteDetalleItem[];
  totals: Dte33Totals;
}

export interface Dte33Payload {
  Encabezado: {
    IdDoc: {
      TipoDTE: number;
      FchEmis: string;
      IndServicio: number;
      FmaPago: number;
      TermPagoGlosa?: string;
    };
    Emisor: {
      RUTEmisor: string;
      RznSocEmisor: string;
      GiroEmisor: string;
      CdgSIISucur: number;
      DirOrigen: string;
      CmnaOrigen: string;
      Acteco: number;
    };
    Receptor: {
      RUTRecep: string;
      RznSocRecep: string;
      GiroRecep: string;
      DirRecep: string;
      CmnaRecep: string;
      Contacto?: string;
      CorreoRecep?: string;
      Telefono?: string;
    };
    Totales?: {
      MontoNeto: number;
      DesctoGlobal?: number;
      IVA?: number;
      Total: number;
    };
  };
  Detalle: Array<{
    NmbItem: string;
    DscItem?: string;
    QtyItem?: number;
    UnmdItem?: string;
    PrcItem: number;
    DescuentoPct?: number;
    MontoItem: number;
  }>;
}

export type LibreDteEstado = 'PENDIENTE' | 'RECIBIDA' | 'ACEPTADA' | 'RECHAZADA' | 'OBSERVADA';

export interface LibreDteEmitirResponse {
  codigo: string;
}

export interface LibreDteGenerarResponse {
  folio: number;
  trackId?: number;
  estado?: string;
  dte?: string;
  emisor?: string;
  receptor?: string;
}

export interface LibreDteEstadoResponse {
  estado: string;
  codigo?: string;
  glosa?: string;
  fchEnvio?: string;
}