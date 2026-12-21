export type DocumentType = 'COTIZACION' | 'FACTURA';

export type DocumentStatus =
  | 'BORRADOR'
  | 'PENDIENTE'
  | 'ENVIADA'
  | 'APROBADA'
  | 'FACTURADA'
  | 'PAGADA'
  | 'CANCELADA'
  | 'VENCIDA';

export type ClientStatus = 'ACTIVO' | 'PROSPECTO' | 'NEGOCIACION' | 'INACTIVO';

export type Currency = 'CLP' | 'USD' | 'EUR' | 'UF';

export interface Client {
  id: string;
  razonSocial: string;
  rut: string;
  giro?: string;
  direccionFiscal?: string;
  contactoPrincipal?: string;
  telefono?: string;
  emailFacturacion?: string;
  status: ClientStatus;
  driveFolderId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QuoteItem {
  id: string;
  description: string;
  detail?: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  discountPercent: number;
  taxPercent: number;
  total: number;
}

export interface QuoteDoc {
  id: string;
  type: DocumentType;
  folio: string;
  clientId: string;
  status: DocumentStatus;
  issueDate: string;
  validUntil?: string;
  currency: Currency;
  paymentTerms: string;
  items: QuoteItem[];
  subtotal: number;
  discountGlobal: number;
  taxBase: number;
  taxTotal: number;
  total: number;
  notes?: string;
  driveFileId?: string;
  driveUrl?: string;
  driveSynced: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DriveFileInfo {
  id: string;
  name: string;
  driveId?: string;
  url?: string;
  size?: number;
  syncedAt?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  picture?: string;
  roles: string[];
}

export interface AuthTokens {
  accessToken: string;
  expiresIn: number;
}

export interface DashboardMetrics {
  totalCotizado: number;
  cotizacionesAprobadas: number;
  pendientes: number;
  pendientesMonto: number;
  clientesTotales: number;
  clientesActivos: number;
  driveSynced: number;
  driveTotal: number;
  tasaCierre: number;
  facturadoYtd: number;
  storageUsed: number;
  storageLimit: number;
  recentDocuments: QuoteDoc[];
  reminders: Reminder[];
  pipeline: PipelineStage[];
}

export interface Reminder {
  id: string;
  documentId: string;
  clientName: string;
  folio: string;
  amount: number;
  dueIn: number;
  message: string;
  status: DocumentStatus;
}

export interface PipelineStage {
  name: string;
  count: number;
  percentage: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginationParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
