import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '@lib/api';
import { formatCurrency } from '@lib/utils';
import { PageHeader } from '@components/ui/PageHeader';
import { Button } from '@components/ui/Button';
import { Card } from '@components/ui/Card';
import { Badge } from '@components/ui/Badge';
import { Input } from '@components/ui/Input';
import { Select } from '@components/ui/Select';
import { Table, THead, TBody, TR, TH, TD } from '@components/ui/Table';
import { Icon } from '@components/ui/Icon';
import { EmptyState } from '@components/ui/EmptyState';
import { LoadingSpinner } from '@components/ui/LoadingSpinner';
import type { PaginatedResult, QuoteDoc } from '@rinsytek_system/shared';
import type { BadgeTone } from '@components/ui/Badge';

type QuoteRow = QuoteDoc & { client?: { razonSocial?: string; rut?: string } };
type DocStatus = QuoteDoc['status'];

const statusTone = (estado: DocStatus): BadgeTone => {
  if (estado === 'APROBADA' || estado === 'PAGADA') return 'success';
  if (estado === 'ENVIADA' || estado === 'FACTURADA') return 'info';
  if (estado === 'PENDIENTE' || estado === 'VENCIDA') return 'warning';
  if (estado === 'CANCELADA') return 'danger';
  return 'neutral';
};

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' });

export function QuotesPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('TODOS');
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  if (statusFilter !== 'TODOS') params.set('status', statusFilter);
  params.set('page', String(page));
  params.set('pageSize', String(pageSize));

  const { data, isPending, isError } = useQuery<PaginatedResult<QuoteRow>>({
    queryKey: ['quotes', search.trim(), statusFilter, page],
    queryFn: () => api.get<PaginatedResult<QuoteRow>>(`/quotes?${params.toString()}`),
  });

  const rows = useMemo(() => data?.items ?? [], [data]);

  const goCreate = () => navigate('/quote');
  const goEdit = (q: QuoteRow) => navigate(`/quote/${q.id}`);
  const goPreview = (q: QuoteRow) => navigate(`/preview/${q.folio}`);

  const driveState = useMemo(
    () => ({
      synced: rows.filter((q) => q.driveSynced).length,
      total: rows.length,
    }),
    [rows]
  );

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        badge={<Badge tone="primary" icon="request_quote">Ciclo comercial</Badge>}
        title="Cotizaciones & Facturas"
        subtitle="Todas las cotizaciones y facturas emitidas por la empresa"
        actions={
          <Button variant="primary" icon="add_circle" onClick={() => navigate('/quote')}>
              Nueva Cotización
            </Button>
        }
      />

      <Card bodyClassName="p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1">
            <Input
              placeholder="Buscar por folio, cliente o notas…"
              icon="search"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="md:w-56"
          >
            <option value="TODOS">Todos los estados</option>
            <option value="BORRADOR">Borrador</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="ENVIADA">Enviada</option>
            <option value="APROBADA">Aprobada</option>
            <option value="FACTURADA">Facturada</option>
            <option value="PAGADA">Pagada</option>
            <option value="CANCELADA">Cancelada</option>
            <option value="VENCIDA">Vencida</option>
          </Select>
        </div>
        {!data && !isPending && (
          <p className="mt-3 text-body-sm text-error flex items-center gap-1.5">
            <Icon name="error" className="text-[18px]" />
            No se pudo cargar el listado desde el servidor.{' '}
            {isError ? 'Verifica la sesión y que la API esté disponible.' : ''}
          </p>
        )}
      </Card>

      {isPending ? (
        <LoadingSpinner label="Cargando cotizaciones…" />
      ) : (
        <Card
          title={`Documentos (${data?.total ?? rows.length})`}
          subtitle={
            driveState.total
              ? `${driveState.synced} de ${driveState.total} sincronizados a Google Drive`
              : 'Repositorio de documentos emitidos'
          }
          bodyClassName={rows.length ? 'p-0' : undefined}
        >
          {rows.length === 0 ? (
            <EmptyState
              icon="request_quote"
              title="Sin cotizaciones"
              description="Cuando crees una cotización o factura aparecerá aquí."
              action={<Button variant="primary" icon="add" onClick={goCreate}>Crear la primera</Button>}
            />
          ) : (
            <>
              <Table>
                <THead>
                  <TR>
                    <TH>N° Documento</TH>
                    <TH>Tipo</TH>
                    <TH>Cliente</TH>
                    <TH>Fecha</TH>
                    <TH>Importe</TH>
                    <TH>Estado</TH>
                    <TH>Drive</TH>
                    <TH className="text-right">Acciones</TH>
                  </TR>
                </THead>
                <TBody>
                  {rows.map((q) => (
                    <TR key={q.id} className="hover:bg-surface-low transition-colors">
                      <TD className="font-medium">{q.folio}</TD>
                      <TD>
                        <span className="inline-flex items-center gap-1.5 text-label-sm text-ink-secondary">
                          <Icon name={q.type === 'FACTURA' ? 'receipt_long' : 'request_quote'} className="text-[16px]" />
                          {q.type === 'FACTURA' ? 'Factura' : 'Cotización'}
                        </span>
                      </TD>
                      <TD>
                        <p className="text-ink">{q.client?.razonSocial || '—'}</p>
                        {q.client?.rut && <p className="text-body-sm text-ink-secondary">{q.client.rut}</p>}
                      </TD>
                      <TD className="text-ink-secondary">{fmtDate(q.issueDate)}</TD>
                      <TD numeric>{formatCurrency(q.total, q.currency)}</TD>
                      <TD>
                        <Badge tone={statusTone(q.status)} size="sm">{q.status}</Badge>
                      </TD>
                      <TD>
                        {q.driveSynced ? (
                          <span className="inline-flex items-center gap-1 text-label-sm text-emerald-600">
                            <Icon name="cloud_done" className="text-[16px]" />
                            Sincronizado
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-label-sm text-ink-secondary">
                            <Icon name="cloud_off" className="text-[16px]" />
                            No sincronizado
                          </span>
                        )}
                      </TD>
                      <TD numeric>
                        <div className="inline-flex items-center gap-0.5 text-ink-secondary">
                          <button className="p-1.5 rounded hover:bg-surface-low" aria-label="Ver PDF" onClick={() => goPreview(q)}>
                            <Icon name="visibility" className="text-[18px]" />
                          </button>
                          <button className="p-1.5 rounded hover:bg-surface-low" aria-label="Editar" onClick={() => goEdit(q)}>
                            <Icon name="edit" className="text-[18px]" />
                          </button>
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
              <div className="flex items-center justify-between px-4 py-3 border-t border-border">
                <span className="text-body-sm text-ink-secondary tabular-nums">
                  Mostrando {(data?.page ?? 1) * pageSize - pageSize + 1}–{Math.min((data?.page ?? 1) * pageSize, data?.total ?? 0)} de {data?.total ?? 0}
                </span>
                <div className="flex items-center gap-2">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                    Anterior
                  </Button>
                  <span className="text-label-sm text-ink-secondary tabular-nums">
                    Página {data?.page ?? 1} de {data?.totalPages ?? 1}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={page >= (data?.totalPages ?? 1)}
                    onClick={() => setPage((p) => Math.min(data?.totalPages ?? 1, p + 1))}
                  >
                    Siguiente
                  </Button>
                </div>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}