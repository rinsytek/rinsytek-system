import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@lib/api';
import { formatCurrency } from '@lib/utils';
import { PageHeader } from '@components/ui/PageHeader';
import { Button } from '@components/ui/Button';
import { Card } from '@components/ui/Card';
import { KpiCard } from '@components/ui/KpiCard';
import { Badge } from '@components/ui/Badge';
import { Table, THead, TBody, TR, TH, TD } from '@components/ui/Table';
import { Icon } from '@components/ui/Icon';
import { ProgressBar } from '@components/ui/ProgressBar';
import { EmptyState } from '@components/ui/EmptyState';
import { LoadingSpinner } from '@components/ui/LoadingSpinner';
import type { DashboardMetrics, QuoteDoc } from '@rinsytek_system/shared';
import type { BadgeTone } from '@components/ui/Badge';

interface DocRow {
  id: string;
  folio: string;
  cliente: string;
  fecha: string;
  importe: number;
  estado: 'ENVIADA' | 'APROBADA' | 'PENDIENTE' | 'BORRADOR' | 'PAGADA' | 'FACTURADA' | 'CANCELADA' | 'VENCIDA';
  driveUrl?: string;
}

const statusTone = (estado: DocRow['estado']): BadgeTone => {
  if (estado === 'APROBADA' || estado === 'PAGADA') return 'success';
  if (estado === 'ENVIADA' || estado === 'FACTURADA') return 'info';
  if (estado === 'PENDIENTE') return 'warning';
  return 'neutral';
};

const DRIVE_FILE_URL = (fileId?: string) =>
  fileId ? `https://drive.google.com/file/d/${fileId}/view` : null;

export function DashboardPage() {
  const navigate = useNavigate();
  const { data: metrics, isPending, isError, refetch } = useQuery<DashboardMetrics>({
    queryKey: ['dashboard'],
    queryFn: () => api.get<DashboardMetrics>('/dashboard'),
  });
  const { data: rootFolder } = useQuery<{ url: string } | null>({
    queryKey: ['drive-root'],
    queryFn: async () => {
      try {
        return await api.get<{ url: string }>('/drive/root');
      } catch {
        return null;
      }
    },
  });
  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await refetch();
    } finally {
      setSyncing(false);
    }
  };

  if (isPending) {
    return (
      <LoadingSpinner label="Cargando el centro de control…" />
    );
  }

  if (isError || !metrics) {
    return (
      <div className="flex flex-col gap-space-lg">
        <PageHeader
          badge={<Badge tone="danger" icon="cloud_off">Sin conexión</Badge>}
          title="Centro de Control Financiero"
          subtitle="No se pudo conectar con el servidor de datos"
        />
        <EmptyState
          icon="cloud_off"
          title="No se pudieron cargar los datos"
          description="Verifica que la API esté disponible y vuelve a intentarlo."
          action={<Button variant="primary" icon="refresh" onClick={() => refetch()}>Reintentar</Button>}
        />
      </div>
    );
  }

  const m = metrics;
  const recentDocs = m.recentDocuments ?? [];
  const reminders = m.reminders ?? [];
  const pipeline = m.pipeline ?? [];
  const rows: DocRow[] = recentDocs.map((d) => {
    const doc = d as QuoteDoc & { client?: { razonSocial?: string } };
    return {
      id: doc.id,
      folio: doc.folio,
      cliente: doc.client?.razonSocial ?? '—',
      fecha: new Date(doc.issueDate).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }),
      importe: doc.total,
      estado: (doc.status as DocRow['estado']) || 'BORRADOR',
      driveUrl: doc.driveUrl || undefined,
    };
  });
  const priorityDoc = rows[0];

  const downloadPdf = (r: DocRow) => {
    const url = r.driveUrl || DRIVE_FILE_URL(r.id);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  const drivePct = m.driveTotal > 0 ? Math.round((m.driveSynced / m.driveTotal) * 100) : 0;
  const storagePct = m.storageLimit > 0 ? Math.round((m.storageUsed / m.storageLimit) * 100) : 0;

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        badge={
          <Badge tone="primary" icon="description">
            Rinsytek System
            <span className="flex items-center gap-1 ml-1 text-emerald-600">
              <span className="relative flex h-2 w-2">
                <span className="animate-pulse-dot absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              En Vivo
            </span>
          </Badge>
        }
        title="Centro de Control Financiero"
        subtitle="Ciclo de facturación, propuestas comerciales y bóveda en Google Drive"
        actions={
          <>
            <Button variant="operational" icon="cloud_sync" loading={syncing} onClick={handleSync}>
              Sincronizar
            </Button>
            <Button variant="primary" icon="add_circle" onClick={() => navigate('/quote')}>
              Nueva Cotización
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total Cotizado Este Mes"
          value={formatCurrency(m.totalCotizado)}
          icon="trending_up"
          subvalue="Cotizaciones del mes"
        />
        <KpiCard
          label="Cotizaciones Aprobadas"
          value={`${m.cotizacionesAprobadas} docs`}
          icon="task_alt"
          subvalue={`tasa de cierre ${m.tasaCierre}%`}
        />
        <KpiCard
          label="Pendientes de Envío/Firma"
          value={`${m.pendientes} docs`}
          subvalue={formatCurrency(m.pendientesMonto)}
          icon="schedule_send"
          iconTone="warning"
        />
        <KpiCard
          label="Google Drive Cloud Vault"
          value={`${drivePct}%`}
          subvalue={`${m.driveSynced} de ${m.driveTotal} documentos`}
          icon="cloud_done"
          iconTone="success"
        />
      </div>

      <div className="grid grid-cols-12 gap-space-lg">
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-space-lg">
          {priorityDoc && (
            <div className="bg-gradient-to-r from-primary to-secondary text-white rounded-lg p-5 shadow-level-3 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <span className="flex items-center justify-center w-12 h-12 rounded-xl bg-white/15">
                  <Icon name="priority_high" className="text-[26px]" />
                </span>
                <div>
                  <p className="text-label-sm uppercase tracking-wider text-white/70">Documento Reciente</p>
                  <p className="text-headline-sm font-headline mt-0.5">{priorityDoc.folio} · {priorityDoc.cliente}</p>
                  <p className="text-body-lg text-white/90 tabular-nums mt-0.5">{formatCurrency(priorityDoc.importe)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" icon="picture_as_pdf" onClick={() => navigate(`/preview/${priorityDoc.folio}`)}>
                  Ver PDF
                </Button>
                {priorityDoc.driveUrl ? (
                  <button className="p-2 rounded-lg text-white hover:bg-white/15 transition-colors" aria-label="Carpeta" onClick={() => window.open(priorityDoc.driveUrl!, '_blank', 'noopener,noreferrer')}>
                    <Icon name="folder" className="text-[22px]" />
                  </button>
                ) : null}
              </div>
            </div>
          )}

          <Card
            title="Cotizaciones & Facturas Recientes"
            subtitle="Últimos documentos del ciclo comercial"
            actions={
              <button className="text-label-sm font-semibold text-secondary hover:underline" onClick={() => navigate('/quotes')}>Ver todos</button>
            }
            bodyClassName={rows.length ? 'p-0' : undefined}
          >
            {rows.length === 0 ? (
              <EmptyState
                icon="description"
                title="Sin documentos recientes"
                description="Cuando crees cotizaciones y facturas aparecerán aquí."
              />
            ) : (
              <Table>
                <THead>
                  <TR>
                    <TH>Documento</TH>
                    <TH>Cliente</TH>
                    <TH>Fecha</TH>
                    <TH>Importe</TH>
                    <TH>Estado</TH>
                    <TH>Drive</TH>
                    <TH>Acciones</TH>
                  </TR>
                </THead>
                <TBody>
                  {rows.map((r) => (
                    <TR key={r.folio} className="hover:bg-surface-low transition-colors">
                      <TD className="font-medium">{r.folio}</TD>
                      <TD>{r.cliente}</TD>
                      <TD className="text-ink-secondary">{r.fecha}</TD>
                      <TD numeric>{formatCurrency(r.importe)}</TD>
                      <TD>
                        <Badge tone={statusTone(r.estado)} size="sm">{r.estado}</Badge>
                      </TD>
                      <TD>
                        {r.driveUrl ? (
                          <span className="inline-flex items-center gap-1 text-label-sm text-emerald-600">
                            <Icon name="cloud_done" className="text-[25px]" />
                            
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-label-sm text-ink-secondary">
                            <Icon name="cloud_off" className="text-[25px]" />
                            
                          </span>
                        )}
                      </TD>
                      <TD numeric>
                        <div className="inline-flex items-center gap-1 text-ink-secondary">
                          <button className="p-1.5 rounded hover:bg-surface-low" aria-label="Ver" onClick={() => navigate(`/preview/${r.folio}`)}>
                            <Icon name="visibility" className="text-[18px]" />
                          </button>
                          <button className="p-1.5 rounded hover:bg-surface-low" aria-label="Enviar" onClick={() => navigate(`/preview/${r.folio}`)}>
                            <Icon name="send" className="text-[18px]" />
                          </button>
                          <button className="p-1.5 rounded hover:bg-surface-low" aria-label="Descargar" onClick={() => downloadPdf(r)}>
                            <Icon name="download" className="text-[18px]" />
                          </button>
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
            <Card title="Estado De Documentos" subtitle="Conversión por etapa del pipeline">
              {pipeline.length === 0 ? (
                <EmptyState
                  icon="query_stats"
                  title="Sin datos de pipeline"
                  description="Las etapas del ciclo comercial aparecerán cuando haya documentos."
                />
              ) : (
                <div className="flex flex-col gap-4">
                  {pipeline.map((stage) => (
                    <div key={stage.name} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between">
                        <span className="text-body-sm text-ink-secondary">
                          {stage.name}
                          <span className="ml-1 text-ink font-semibold tabular-nums">{stage.count}</span>
                        </span>
                        <span className="text-label-sm text-ink font-semibold tabular-nums">{stage.percentage}%</span>
                      </div>
                      <ProgressBar value={stage.percentage} size="sm" color="bg-secondary" />
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card title="Organización Automática" subtitle="Estructura de carpetas en Google Drive">
              <div className="flex flex-col gap-1.5">
                {[
                  { name: 'Cotizaciones', path: '/Cotizaciones', files: m.driveTotal },
                  { name: 'Facturas', path: '/Facturas_Emitidas', files: 0 },
                ].map((f) => (
                  <div
                    key={f.path}
                    className="flex items-center gap-3 rounded border border-border px-3 py-2.5"
                  >
                    <span className="text-amber-500">
                      <Icon name="folder" className="text-[22px]" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-body-md font-medium text-ink truncate">{f.name}</p>
                      <p className="text-body-sm text-ink-secondary">{f.path}</p>
                    </div>
                    <span className="text-label-sm text-ink-secondary tabular-nums">{f.files} archivos</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-4 flex flex-col gap-space-lg">
  
          <Card title="Recordatorios & Vencimientos">
            {reminders.length === 0 ? (
              <EmptyState
                icon="alarm"
                title="Sin recordatorios"
                description="Los vencimientos pendientes aparecerán aquí."
              />
            ) : (
              <div className="flex flex-col gap-2">
                {reminders.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-start gap-3 rounded border border-border px-3 py-2.5"
                  >
                    <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-amber-50 text-amber-600 shrink-0">
                      <Icon name="alarm" className="text-[20px]" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-body-md font-medium text-ink truncate">{r.clientName}</p>
                      <p className="text-body-sm text-ink-secondary">{r.folio} · {r.message}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-label-md font-semibold text-ink tabular-nums">{formatCurrency(r.amount)}</p>
                      <Badge tone="warning" size="sm">{r.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}