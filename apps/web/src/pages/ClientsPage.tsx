import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@lib/api';
import { formatCurrency } from '@lib/utils';
import { PageHeader } from '@components/ui/PageHeader';
import { Button } from '@components/ui/Button';
import { Card } from '@components/ui/Card';
import { KpiCard } from '@components/ui/KpiCard';
import { Badge } from '@components/ui/Badge';
import { Input } from '@components/ui/Input';
import { Select } from '@components/ui/Select';
import { Modal } from '@components/ui/Modal';
import { Toggle } from '@components/ui/Toggle';
import { Table, THead, TBody, TR, TH, TD } from '@components/ui/Table';
import { Icon } from '@components/ui/Icon';
import type { Client, PaginatedResult, QuoteDoc } from '@rinsytek_system/shared';
import type { BadgeTone } from '@components/ui/Badge';

interface ClientDetail extends Client {
  documents: QuoteDoc[];
}

interface DocRow {
  folio: string;
  fecha: string;
  monto: number;
  estado: string;
}

const DRIVE_FOLDER_URL = (folderId: string) =>
  `https://drive.google.com/drive/folders/${folderId}`;

const statusTone: Record<string, BadgeTone> = {
  ACTIVO: 'success',
  PROSPECTO: 'info',
  NEGOCIACION: 'warning',
  INACTIVO: 'neutral',
};

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

interface NewClientForm {
  razonSocial: string;
  rut: string;
  giro: string;
  direccion: string;
  contacto: string;
  telefono: string;
  email: string;
}

const EMPTY_FORM: NewClientForm = {
  razonSocial: '',
  rut: '',
  giro: '',
  direccion: '',
  contacto: '',
  telefono: '',
  email: '',
};

export function ClientsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('TODOS');
  const [view, setView] = useState<'tabla' | 'tarjetas'>('tabla');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Client | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [form, setForm] = useState<NewClientForm>(EMPTY_FORM);
  const [rules, setRules] = useState({ sync: true, notify: true });

  const { data: page } = useQuery<PaginatedResult<Client>>({
    queryKey: ['clients'],
    queryFn: async () => {
      const res = await api.get<PaginatedResult<Client>>('/clients', {
        headers: {},
      });
      return res;
    },
  });

  const clients = page?.items ?? [];
  const clientList = clients;

  const filtered = useMemo(() => {
    let list = clientList;
    if (statusFilter !== 'TODOS') {
      list = list.filter((c) => c.status === statusFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (c) =>
          c.razonSocial.toLowerCase().includes(q) ||
          c.rut.toLowerCase().includes(q)
      );
    }
    return list;
  }, [clientList, search, statusFilter]);

  const { data: detail } = useQuery<ClientDetail | null>({
    queryKey: ['client-detail', selectedId],
    queryFn: async () => {
      if (!selectedId) return null;
      return await api.get<ClientDetail>(`/clients/${selectedId}`);
    },
    enabled: !!selectedId,
  });

  const selected: Client | undefined =
    clientList.find((c) => c.id === selectedId) ?? clientList[0];
  const selectedDetail = detail && detail.id === selected?.id ? detail : undefined;

  const docs: DocRow[] = (selectedDetail?.documents ?? []).slice(0, 5).map((d) => ({
    folio: d.folio,
    fecha: new Date(d.issueDate).toLocaleDateString('es-CL', { day: '2-digit', month: 'short', year: 'numeric' }),
    monto: d.total,
    estado: d.status,
  }));

  const totalDriveFolders = clientList.filter((c) => c.driveFolderId).length;

  const openClientDrive = async (client: Client) => {
    let folderId = client.driveFolderId ?? null;
    if (!folderId) {
      try {
        const res = await api.post<{ driveFolderId: string }>(`/drive/setup/${client.id}`);
        folderId = res.driveFolderId ?? null;
        queryClient.invalidateQueries({ queryKey: ['clients'] });
      } catch {
        window.open('https://drive.google.com', '_blank', 'noopener,noreferrer');
        return;
      }
    }
    if (folderId) {
      window.open(DRIVE_FOLDER_URL(folderId), '_blank', 'noopener,noreferrer');
    }
  };

  const exportCsv = () => {
    const header = ['Razón Social', 'RUT', 'Giro', 'Contacto', 'Email', 'Teléfono', 'Estado', 'Carpeta Drive'];
    const rows = filtered.map((c) => [
      c.razonSocial,
      c.rut,
      c.giro || '',
      c.contactoPrincipal || '',
      c.emailFacturacion || '',
      c.telefono || '',
      c.status,
      c.driveFolderId || '',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(["\uFEFF" + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'clientes_rinsytek.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const openCreateModal = () => {
    setEditingClient(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (client: Client) => {
    setEditingClient(client);
    setForm({
      razonSocial: client.razonSocial,
      rut: client.rut,
      giro: client.giro || '',
      direccion: client.direccionFiscal || '',
      contacto: client.contactoPrincipal || '',
      telefono: client.telefono || '',
      email: client.emailFacturacion || '',
    });
    setModalOpen(true);
  };

  const saveClient = async () => {
    if (!form.razonSocial.trim() || !form.rut.trim()) return;
    setCreating(true);
    try {
      const payload = {
        razonSocial: form.razonSocial.trim(),
        rut: form.rut.trim(),
        giro: form.giro.trim() || null,
        direccionFiscal: form.direccion.trim() || null,
        contactoPrincipal: form.contacto.trim() || null,
        telefono: form.telefono.trim() || null,
        emailFacturacion: form.email.trim() || null,
        status: editingClient?.status ?? 'ACTIVO',
      };
      if (editingClient) {
        await api.put<Client>(`/clients/${editingClient.id}`, payload);
      } else {
        const created = await api.post<Client>('/clients', payload);
        try {
          const res = await api.post<{ driveFolderId: string }>(`/drive/setup/${created.id}`);
          await api.patch(`/clients/${created.id}/drive`, {
            driveFolderId: res.driveFolderId,
          });
        } catch {
          // carpeta Drive opcional
        }
        setSelectedId(created.id);
      }
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
      if (editingClient) {
        queryClient.invalidateQueries({ queryKey: ['client-detail', editingClient.id] });
      }
      setModalOpen(false);
      setForm(EMPTY_FORM);
      setEditingClient(null);
    } finally {
      setCreating(false);
    }
  };

  const deleteClient = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api.delete(`/clients/${confirmDelete.id}`);
      if (selectedId === confirmDelete.id) setSelectedId(null);
      await queryClient.invalidateQueries({ queryKey: ['clients'] });
      requestDelete(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'No se pudo eliminar el cliente');
    } finally {
      setDeleting(false);
    }
  };

  const requestDelete = (client: Client | null) => {
    setDeleteError(null);
    setConfirmDelete(client);
  };

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        badge={
          <>
            <Badge tone="primary" icon="business">Directorio B2B</Badge>
            {page ? (
              <Badge tone="info" icon="verified">SII & Drive Conectados</Badge>
            ) : (
              <Badge tone="warning" icon="cloud_off">Sin conexión con el servidor</Badge>
            )}
          </>
        }
        title="Directorio de Clientes"
        subtitle="Ficha tributaria, expediente Drive y automatización por cliente"
        actions={
          <>
            <Button variant="secondary" icon="download" onClick={exportCsv}>Exportar Clientes</Button>
            <Button variant="primary" icon="add_circle" onClick={openCreateModal}>
              Nuevo Cliente
            </Button>
            
          </>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard label="Clientes Totales" value={String(page?.total ?? clients.length)} trend="registrados" icon="groups" subvalue="en directorio" />
        <KpiCard label="Clientes Activos" value={String(clientList.filter((c) => c.status === 'ACTIVO').length)} icon="task_alt" iconTone="info" subvalue="estado ACTIVO" />
        <KpiCard label="Total Facturado" value={formatCurrency(0)} subvalue="ver dashboard" icon="payments" iconTone="success" />
        <KpiCard label="Carpetas Drive" value={`${totalDriveFolders}/${clientList.length}`} subvalue="carpetas creadas" progress={clientList.length ? Math.round((totalDriveFolders / clientList.length) * 100) : 0} icon="folder_shared" iconTone="warning" />
      </div>

      <Card bodyClassName="p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="flex-1">
            <Input
              placeholder="Buscar por razón social o RUT…"
              icon="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="md:w-52"
          >
            <option value="TODOS">Todos los estados</option>
            <option value="ACTIVO">Activo</option>
            <option value="PROSPECTO">Prospecto</option>
            <option value="NEGOCIACION">En Negociación</option>
            <option value="INACTIVO">Inactivo</option>
          </Select>
          <div className="flex items-center gap-3">
            <span className="text-label-sm text-ink-secondary whitespace-nowrap">
              Mostrando {filtered.length} de {clientList.length}
            </span>
            <div className="flex p-0.5 rounded-lg border border-border bg-surface-lowest">
              <button
                onClick={() => setView('tabla')}
                className={`px-2.5 py-1.5 rounded text-label-md transition-colors ${view === 'tabla' ? 'bg-secondary text-white' : 'text-ink-secondary'}`}
              >
                <Icon name="table_rows" className="text-[18px]" />
              </button>
              <button
                onClick={() => setView('tarjetas')}
                className={`px-2.5 py-1.5 rounded text-label-md transition-colors ${view === 'tarjetas' ? 'bg-secondary text-white' : 'text-ink-secondary'}`}
              >
                <Icon name="view_module" className="text-[18px]" />
              </button>
            </div>
          </div>
        </div>
        {!page && (
          <p className="mt-3 text-body-sm text-error flex items-center gap-1.5">
            <Icon name="error" className="text-[18px]" />
            No se pudo cargar el directorio desde el servidor. Revisa la sesión y la API con `npm run dev` en `apps/api`.
          </p>
        )}
      </Card>

      <div className="grid grid-cols-12 gap-space-lg">
        <div className="col-span-12 xl:col-span-8">
          <Card title="Clientes" subtitle="Directorio de empresas" bodyClassName="p-0">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-ink-secondary text-body-md">
                No hay clientes que coincidan con el filtro.
              </div>
            ) : view === 'tabla' ? (
              <Table>
                <THead>
                  <TR>
                    <TH>Empresa</TH>
                    <TH>Contacto</TH>
                    <TH>Estado</TH>
                    <TH className="text-right">Acciones</TH>
                  </TR>
                </THead>
                <TBody>
                  {filtered.map((c) => {
                    const isSel = selected?.id === c.id;
                    return (
                      <TR
                        key={c.id}
                        onClick={() => setSelectedId(c.id)}
                        className={`cursor-pointer transition-colors ${isSel ? 'bg-blue-50/60' : 'hover:bg-surface-low'}`}
                      >
                        <TD>
                          <div className="flex items-center gap-3">
                            <span className="flex items-center justify-center w-9 h-9 rounded-full bg-primary text-white text-label-sm font-semibold shrink-0">
                              {initials(c.razonSocial)}
                            </span>
                            <div className="min-w-0">
                              <p className="font-medium text-ink truncate">{c.razonSocial}</p>
                              <p className="text-body-sm text-ink-secondary">{c.rut}</p>
                            </div>
                          </div>
                        </TD>
                        <TD>
                          <p className="text-ink">{c.contactoPrincipal || '—'}</p>
                          <p className="text-body-sm text-ink-secondary">{c.telefono || ''} {c.emailFacturacion ? `· ${c.emailFacturacion}` : ''}</p>
                        </TD>
                        <TD>
                          <Badge tone={statusTone[c.status] || 'neutral'}>{c.status}</Badge>
                        </TD>
                        <TD numeric>
                          <div className="inline-flex items-center gap-0.5 text-ink-secondary">
                            <button
                              className="p-1.5 rounded hover:bg-surface-low"
                              aria-label="Nueva cotización"
                              onClick={() => setSelectedId(c.id)}
                            >
                              <Icon name="post_add" className="text-[18px]" />
                            </button>
                            <button
                              className="p-1.5 rounded hover:bg-surface-low"
                              aria-label="Abrir carpeta Drive"
                              onClick={() => openClientDrive(c)}
                            >
                              <Icon name="open_in_new" className="text-[18px]" />
                            </button>
                            <button
                              className="p-1.5 rounded hover:bg-surface-low"
                              aria-label="Editar cliente"
                              onClick={() => openEditModal(c)}
                            >
                              <Icon name="edit" className="text-[18px]" />
                            </button>
                            <button
                              className="p-1.5 rounded hover:bg-red-50 hover:text-red-600"
                              aria-label="Eliminar cliente"
                              onClick={() => requestDelete(c)}
                            >
                              <Icon name="delete" className="text-[18px]" />
                            </button>
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-5">
                {filtered.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className="rounded-lg border border-border p-4 cursor-pointer hover:shadow-level-2 transition-shadow"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex items-center justify-center w-10 h-10 rounded-full bg-primary text-white text-label-sm font-semibold">
                        {initials(c.razonSocial)}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-ink truncate">{c.razonSocial}</p>
                        <p className="text-body-sm text-ink-secondary">{c.rut}</p>
                      </div>
                      <Badge tone={statusTone[c.status] || 'neutral'} size="sm">{c.status}</Badge>
                    </div>
                    <div className="flex items-center justify-between mt-3">
                      <button
                        className="inline-flex items-center gap-1.5 text-body-sm text-secondary"
                        onClick={(e) => {
                          e.stopPropagation();
                          openClientDrive(c);
                        }}
                      >
                        <Icon name="folder_shared" className="text-[16px]" />
                        Abrir carpeta Google Drive
                      </button>
                      <div className="inline-flex items-center gap-0.5 text-ink-secondary">
                        <button
                          className="p-1.5 rounded hover:bg-surface-low"
                          aria-label="Editar cliente"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(c);
                          }}
                        >
                          <Icon name="edit" className="text-[18px]" />
                        </button>
                        <button
                          className="p-1.5 rounded hover:bg-red-50 hover:text-red-600"
                          aria-label="Eliminar cliente"
                          onClick={(e) => {
                            e.stopPropagation();
                            requestDelete(c);
                          }}
                        >
                          <Icon name="delete" className="text-[18px]" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="col-span-12 xl:col-span-4">
          <div className="flex flex-col gap-space-lg lg:sticky lg:top-0">
            {selected ? (
              <Card title="Ficha del Cliente" bodyClassName="flex flex-col gap-4">
                <div className="flex items-center gap-3">
                  <span className="flex items-center justify-center w-12 h-12 rounded-full bg-primary text-white text-label-md font-semibold">
                    {initials(selected.razonSocial)}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-headline-sm text-ink font-headline truncate">{selected.razonSocial}</p>
                    <p className="text-body-sm text-ink-secondary">{selected.rut}</p>
                  </div>
                  <Badge tone="success" dot>Activo</Badge>
                </div>

                <div>
                  <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold mb-1.5">Expediente Google Drive</p>
                  <div className="rounded border border-border px-3 py-2.5 bg-surface-low text-body-sm text-ink-secondary">
                    <div className="flex items-center gap-1.5">
                      <Icon name="folder" className="text-[16px] text-amber-500" />
                      Mi Unidad &gt; Rinsytek System &gt; Clientes &gt;
                      <span className="text-ink font-medium truncate">{selected.razonSocial}</span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon="open_in_new"
                    className="mt-2"
                    onClick={() => openClientDrive(selected)}
                  >
                    Abrir Google Drive
                  </Button>
                </div>

                <div>
                  <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold mb-1.5">Ficha Técnica & Tributaria</p>
                  <div className="flex flex-col gap-1.5 text-body-md">
                    <div className="flex justify-between"><span className="text-ink-secondary">Giro</span><span className="text-ink text-right">{selected.giro || '—'}</span></div>
                    <div className="flex justify-between"><span className="text-ink-secondary">Dirección</span><span className="text-ink text-right max-w-[60%]">{selected.direccionFiscal || '—'}</span></div>
                    <div className="flex justify-between"><span className="text-ink-secondary">Contacto</span><span className="text-ink text-right max-w-[60%] break-all">{selected.contactoPrincipal || '—'}</span></div>
                    <div className="flex justify-between"><span className="text-ink-secondary">Email</span>{selected.emailFacturacion ? <a href={`mailto:${selected.emailFacturacion}`} className="text-secondary hover:underline">{selected.emailFacturacion}</a> : <span className="text-ink">—</span>}</div>
                    <div className="flex justify-between"><span className="text-ink-secondary">Teléfono</span><span className="text-ink">{selected.telefono || '—'}</span></div>
                  </div>
                </div>

                <div>
                  <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold mb-1.5">Documentos Emitidos</p>
                  {docs.length === 0 ? (
                    <p className="text-body-sm text-ink-secondary">Sin documentos registrados.</p>
                  ) : (
                    <div className="flex flex-col gap-1.5">
                      {docs.map((d) => (
                        <button
                          key={d.folio}
                          onClick={() => navigate(`/preview/${d.folio}`)}
                          className="flex items-center justify-between rounded border border-border px-3 py-2 hover:bg-surface-low transition-colors text-left"
                        >
                          <div>
                            <p className="text-body-md font-medium text-ink">{d.folio}</p>
                            <p className="text-body-sm text-ink-secondary">{d.fecha}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-label-md font-medium text-ink tabular-nums">{formatCurrency(d.monto)}</p>
                            <Badge tone="info" size="sm">{d.estado}</Badge>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold mb-2">Reglas de Automatización</p>
                  <div className="flex flex-col gap-3">
                    <Toggle checked={rules.sync} onChange={(v) => setRules((r) => ({ ...r, sync: v }))} label="Auto-sincronizar PDFs a Drive" description="Cada documento se respalda automáticamente" />
                    <Toggle checked={rules.notify} onChange={(v) => setRules((r) => ({ ...r, notify: v }))} label="Notificar al contacto" description="Envía correo con enlace seguro" />
                  </div>
                </div>
              </Card>
            ) : (
              <Card title="Ficha del Cliente" bodyClassName="p-6 text-center text-ink-secondary">
                Selecciona una empresa del directorio para ver su ficha.
              </Card>
            )}

            <div className="flex gap-2">
              <Button variant="primary" fullWidth icon="note_add" onClick={() => navigate('/quote')}>
                Nueva Cotización
              </Button>
              <Button
                variant="secondary"
                icon="edit"
                aria-label="Editar cliente"
                onClick={() => selected && openEditModal(selected)}
              />
              <Button
                variant="secondary"
                icon="delete"
                aria-label="Eliminar cliente"
                onClick={() => selected && requestDelete(selected)}
              />
            </div>
          </div>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingClient(null);
        }}
        title={editingClient ? `Editar Cliente — ${editingClient.razonSocial}` : 'Registrar Nuevo Cliente B2B'}
        size="lg"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setModalOpen(false);
                setEditingClient(null);
              }}
            >
              Cancelar
            </Button>
            <Button variant="primary" icon="save" loading={creating} onClick={saveClient}>
              {editingClient ? 'Guardar Cambios' : 'Crear Empresa & Sincronizar Drive'}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label="Razón Social *" icon="business" placeholder="Empresa Ltda." value={form.razonSocial} onChange={(e) => setForm((f) => ({ ...f, razonSocial: e.target.value }))} />
          <Input label="RUT *" placeholder="76.123.456-7" value={form.rut} onChange={(e) => setForm((f) => ({ ...f, rut: e.target.value }))} />
          <Input label="Giro" placeholder="Actividad económica" value={form.giro} onChange={(e) => setForm((f) => ({ ...f, giro: e.target.value }))} />
          <Input label="Dirección" placeholder="Calle, ciudad" value={form.direccion} onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))} />
          <Input label="Contacto" placeholder="Nombre de contacto" value={form.contacto} onChange={(e) => setForm((f) => ({ ...f, contacto: e.target.value }))} />
          <Input label="Teléfono" placeholder="+56 9 ..." value={form.telefono} onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))} />
          <div className="md:col-span-2">
            <Input label="Email" type="email" icon="mail" placeholder="correo@empresa.cl" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          </div>
        </div>
        {!editingClient && (
          <div className="mt-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-body-sm p-3.5 flex items-start gap-2.5">
            <Icon name="cloud_done" className="text-[20px] text-emerald-600 shrink-0" />
            <span>
              <span className="font-semibold">Aprovisionar Carpeta en Google Drive:</span> se creará automáticamente la
              estructura <code className="font-mono bg-white px-1.5 py-0.5 rounded">/Rinsytek System/Clientes/[RazonSocial]/</code> al guardar.
            </span>
          </div>
        )}
      </Modal>

      <Modal
        open={!!confirmDelete}
        onClose={() => requestDelete(null)}
        title="Eliminar Cliente"
        footer={
          <>
            <Button variant="ghost" onClick={() => requestDelete(null)} disabled={deleting}>Cancelar</Button>
            <Button variant="danger" icon="delete" loading={deleting} onClick={deleteClient}>Eliminar</Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5 rounded-lg bg-red-50 border border-red-200 p-3.5 text-body-sm text-red-700">
            <Icon name="warning" className="text-[20px] text-red-500 shrink-0" />
            Esta acción no se puede deshacer.
          </div>
          <p className="text-body-md text-ink">
            ¿Seguro que deseas eliminar a <span className="font-semibold">{confirmDelete?.razonSocial}</span> ({confirmDelete?.rut})?
          </p>
          <p className="text-body-sm text-ink-secondary">
            Se eliminará su ficha y registro del directorio. Los documentos asociados se conservarán en Google Drive.
          </p>
          {deleteError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-body-sm text-red-700">
              {deleteError}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
