import { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@lib/api';
import { PageHeader } from '@components/ui/PageHeader';
import { Button } from '@components/ui/Button';
import { Card } from '@components/ui/Card';
import { Input } from '@components/ui/Input';
import { Badge } from '@components/ui/Badge';
import { Toggle } from '@components/ui/Toggle';
import { Table, THead, TBody, TR, TH, TD } from '@components/ui/Table';
import { Icon } from '@components/ui/Icon';
import { ProgressBar } from '@components/ui/ProgressBar';
import type { DriveFileInfo } from '@rinsytek_system/shared';

interface Company {
  id: string;
  razonSocial: string;
  nombreComercial: string;
  rut: string;
  giro: string;
  direccion: string;
  comuna: string;
  telefono: string;
  email: string;
  actividadEconomica: number;
}

const EMPTY: Company = {
  id: 'main',
  razonSocial: '',
  nombreComercial: '',
  rut: '',
  giro: '',
  direccion: '',
  comuna: '',
  telefono: '',
  email: '',
  actividadEconomica: 0,
};

interface FolderNode {
  name: string;
  path: string;
  files?: number;
  fileCount?: number;
  children?: FolderNode[];
}

interface DriveStatusData {
  connected: boolean;
  storage: { used: number; limit: number };
  folders: { total: number; byType: Record<string, number> };
  recent: DriveFileInfo[];
}

const fmtSize = (n: number) => (n / 1024).toFixed(1) + ' KB';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<Company>(EMPTY);
  const [saved, setSaved] = useState(false);
  const [rules, setRules] = useState({ pdfs: true, enlace: true, respaldo: false, versionado: true });

  const { isLoading, data: companyData } = useQuery<Company>({
    queryKey: ['company'],
    queryFn: () => api.get<Company>('/company'),
  });

  useEffect(() => {
    if (companyData) {
      setForm({ ...EMPTY, ...companyData });
      setSaved(false);
    }
  }, [companyData]);

  const mutation = useMutation({
    mutationFn: (body: Company) => api.put<Company>('/company', body),
    onSuccess: (data: Company) => {
      setForm((prev) => ({ ...prev, ...data }));
      setSaved(true);
      queryClient.invalidateQueries({ queryKey: ['company'] });
    },
  });

  const update = (key: keyof Company) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = key === 'actividadEconomica' ? Number(e.target.value) || 0 : e.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const save = () => {
    mutation.mutate(form);
  };

  const { data: root } = useQuery<{ url: string } | null>({
    queryKey: ['drive-root'],
    queryFn: async () => {
      try {
        return await api.get<{ url: string }>('/drive/root');
      } catch {
        return null;
      }
    },
  });

  const { data: tree } = useQuery<FolderNode | null>({
    queryKey: ['drive-tree'],
    queryFn: async () => {
      try {
        return await api.get<FolderNode | null>('/drive/tree');
      } catch {
        return null;
      }
    },
  });

  const folderTree = tree;

  const { data: status } = useQuery<DriveStatusData | null>({
    queryKey: ['drive-status'],
    queryFn: async () => {
      try {
        return await api.get<DriveStatusData>('/drive/status');
      } catch {
        return null;
      }
    },
  });

  const openFile = (f: DriveFileInfo) => {
    const url = f.url || (f.driveId ? `https://drive.google.com/file/d/${f.driveId}/view` : null);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  const openRoot = () => {
    const url = root?.url;
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  const storageUsed = status?.storage?.used ?? 0;
  const storageLimit = status?.storage?.limit ?? 0;
  const storagePct = storageLimit > 0 ? Math.round((storageUsed / storageLimit) * 100) : 0;
  const fileList = status?.recent ?? [];

  const renderNode = (node: FolderNode, depth: number) => {
    const count = node.fileCount ?? node.files ?? 0;
    const key = node.path || `${depth}-${node.name}`;
    return (
      <div key={key} className="flex flex-col">
        <div
          onClick={openRoot}
          className="flex items-center gap-2.5 px-2 py-1.5 rounded hover:bg-surface-low transition-colors cursor-pointer"
          style={{ paddingLeft: `${12 + depth * 20}px` }}
        >
          <Icon name="folder" className="text-[20px] text-amber-500" />
          <span className="text-body-md text-ink">{node.name}</span>
          <span className="text-body-sm text-ink-secondary tabular-nums">{count} archivos</span>
        </div>
        {node.children?.map((c) => renderNode(c, depth + 1))}
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        badge={<Badge tone="primary" icon="settings">Configuración</Badge>}
        title="Configuración e Integración Google Drive"
        subtitle="Datos de tu empresa y sincronización de documentos con la bóveda corporativa"
        actions={
          <Button variant="primary" icon="save" onClick={save} loading={mutation.isPending}>
            Guardar cambios
          </Button>
        }
      />

      {saved && (
        <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-body-md text-emerald-700">
          <span className="material-symbols-outlined text-[18px]">check_circle</span>
          Datos de la empresa actualizados correctamente.
        </div>
      )}

      {mutation.isError && (
        <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-body-md text-red-700">
          <span className="material-symbols-outlined text-[18px]">error</span>
          No se pudieron guardar los datos. Inténtalo nuevamente.
        </div>
      )}

      <div className="grid grid-cols-12 gap-space-lg">
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-space-lg">
          <Card title="Identificación de la empresa" subtitle="Nombre y RUT del emisor">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Razón Social"
                icon="business"
                placeholder="Rinsytek SA"
                value={form.razonSocial}
                onChange={update('razonSocial')}
              />
              <Input
                label="Nombre Comercial"
                icon="badge"
                placeholder="Rinsytek SA"
                value={form.nombreComercial}
                onChange={update('nombreComercial')}
                hint="Se muestra en el encabezado del documento"
              />
              <Input
                label="RUT"
                icon="pin"
                placeholder="76.123.456-7"
                value={form.rut}
                onChange={update('rut')}
              />
              <Input
                label="Actividad Económica (Código SII)"
                icon="tag"
                type="number"
                placeholder="726000"
                value={form.actividadEconomica ? String(form.actividadEconomica) : ''}
                onChange={update('actividadEconomica')}
              />
              <div className="md:col-span-2">
                <Input
                  label="Giro"
                  icon="work"
                  placeholder="Servicios de informática"
                  value={form.giro}
                  onChange={update('giro')}
                />
              </div>
            </div>
          </Card>

          <Card title="Contacto" subtitle="Información de contacto del emisor">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Email" icon="mail" type="email" value={form.email} onChange={update('email')} />
              <Input label="Teléfono" icon="call" value={form.telefono} onChange={update('telefono')} />
              <div className="md:col-span-2">
                <Input
                  label="Dirección Fiscal"
                  icon="map"
                  placeholder="Av. del Sol 1234"
                  value={form.direccion}
                  onChange={update('direccion')}
                />
              </div>
              <Input label="Comuna" icon="location_city" value={form.comuna} onChange={update('comuna')} />
            </div>
          </Card>
        </div>

        <div className="col-span-12 lg:col-span-4">
          <Card title="Vista en el documento" bodyClassName="flex flex-col gap-3">
            <div className="rounded-lg border border-border p-4 bg-surface-low">
              <p className="text-headline-sm text-ink font-headline">{form.nombreComercial || form.razonSocial || 'Rinsytek System'}</p>
              {form.rut && <p className="text-body-sm text-ink-secondary mt-1">RUT {form.rut}</p>}
              {form.giro && <p className="text-body-sm text-ink-secondary">{form.giro}</p>}
              {(form.direccion || form.comuna) && (
                <p className="text-body-sm text-ink-secondary">
                  {[form.direccion, form.comuna].filter(Boolean).join(', ')}
                </p>
              )}
              {(form.email || form.telefono) && (
                <p className="text-body-sm text-ink-secondary">
                  {[form.email, form.telefono].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            {!form.razonSocial && !form.nombreComercial && (
              <p className="text-body-sm text-ink-secondary">
                Completa los datos para que aparezcan en el encabezado de tus cotizaciones y facturas.
              </p>
            )}
            {isLoading && <p className="text-body-sm text-ink-secondary">Cargando configuración…</p>}
          </Card>
        </div>
      </div>

      <div className="bg-white border border-border rounded-lg p-5 flex flex-col md:flex-row md:items-center gap-5 shadow-level-2 mt-2">
        <div className="flex items-center gap-4 flex-1">
          <span className="flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600">
            <Icon name="cloud_done" className="text-[28px]" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-headline-sm text-ink font-headline">Google Drive {status?.connected ? 'Conectado' : 'Conectando…'}</span>
              <span className="relative flex h-2 w-2">
                <span className="animate-pulse-dot absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
            </div>
            <p className="text-body-md text-ink-secondary">
              {status ? `${status.folders.total ?? 0} tipo(s) de carpeta · ${(status.recent ?? []).length} archivos recientes · respaldo automático` : 'Sincronización continua activa · Copia de respaldo automática'}
            </p>
          </div>
        </div>
        <div className="md:w-64">
          <div className="flex items-center justify-between mb-1">
            <span className="text-body-sm text-ink-secondary">Almacenamiento</span>
            <span className="text-label-sm text-ink font-semibold tabular-nums">{storageUsed}GB / {storageLimit}GB</span>
          </div>
          <ProgressBar value={storagePct} color="bg-operational" size="sm" />
        </div>
      </div>

      <div className="grid grid-cols-12 gap-space-lg">
        <div className="col-span-12 lg:col-span-5">
          <Card title="Estructura de Carpetas" subtitle="Bóveda documental corporativa" bodyClassName="p-3">
            <button
              onClick={openRoot}
              className="mb-2 inline-flex items-center gap-1.5 text-body-sm text-secondary hover:underline"
            >
              <Icon name="open_in_new" className="text-[16px]" />
              Abrir bóveda en Google Drive
            </button>
            <div className="flex flex-col gap-0.5">
              {folderTree ? renderNode(folderTree, 0) : (
                <div className="px-3 py-6 text-center">
                  <Icon name="folder_open" className="text-[32px] text-ink-quaternary mx-auto" />
                  <p className="text-body-md text-ink-strong mt-2">No hay estructura sincronizada</p>
                  <p className="text-body-sm text-ink-secondary mt-0.5">
                    La jerarquía de carpetas de Google Drive aparecerá cuando haya conexión con la API.
                  </p>
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="col-span-12 lg:col-span-7 flex flex-col gap-space-lg">
          <Card title="Reglas de Automatización" subtitle="Comportamiento automático de la sincronización">
            <div className="flex flex-col divide-y divide-border">
              <div className="py-3 first:pt-0 last:pb-0">
                <Toggle
                  checked={rules.pdfs}
                  onChange={(v) => setRules((r) => ({ ...r, pdfs: v }))}
                  label="Auto-sincronizar PDFs"
                  description="Sube automáticamente todo documento aprobado a su carpeta correspondiente"
                />
              </div>
              <div className="py-3">
                <Toggle
                  checked={rules.enlace}
                  onChange={(v) => setRules((r) => ({ ...r, enlace: v }))}
                  label="Notificar enlace seguro"
                  description="Envía al cliente un enlace seguro de descarga"
                />
              </div>
              <div className="py-3">
                <Toggle
                  checked={rules.respaldo}
                  onChange={(v) => setRules((r) => ({ ...r, respaldo: v }))}
                  label="Generar respaldo local"
                  description="Crea una copia local junto a la versión en la nube"
                />
              </div>
              <div className="py-3">
                <Toggle
                  checked={rules.versionado}
                  onChange={(v) => setRules((r) => ({ ...r, versionado: v }))}
                  label="Versionado automático"
                  description="Conserva el historial de versiones de cada documento"
                />
              </div>
            </div>
          </Card>

          <Card title="Historial de Sincronización" bodyClassName="p-0">
            <Table>
              <THead>
                <TR>
                  <TH>Archivo</TH>
                  <TH>Carpeta</TH>
                  <TH className="text-right">Tamaño</TH>
                  <TH>Hora</TH>
                  <TH>Estado</TH>
                </TR>
              </THead>
              <TBody>
                {fileList.length === 0 ? (
                  <TR>
                    <TD colSpan={5} className="text-center py-8">
                      <Icon name="cloud_off" className="text-[32px] text-ink-quaternary mx-auto" />
                      <p className="text-body-md text-ink-strong mt-2">Sin archivos sincronizados</p>
                      <p className="text-body-sm text-ink-secondary mt-0.5">
                        El historial aparecerá cuando la API esté disponible y se suban documentos.
                      </p>
                    </TD>
                  </TR>
                ) : (
                  fileList.map((f) => (
                  <TR
                    key={f.id}
                    onClick={() => openFile(f)}
                    className={`hover:bg-surface-low transition-colors ${f.url || f.driveId ? 'cursor-pointer' : ''}`}
                  >
                    <TD>
                      <div className="flex items-center gap-2.5">
                        <Icon name="picture_as_pdf" className="text-[20px] text-red-500" />
                        <span className="text-ink">{f.name}</span>
                        {(f.url || f.driveId) && <span className="text-slate-400"><Icon name="open_in_new" className="text-[14px]" /></span>}
                      </div>
                    </TD>
                    <TD className="text-ink-secondary text-body-sm">/Rinsytek System/Cotizaciones</TD>
                    <TD numeric>{fmtSize(f.size || 0)}</TD>
                    <TD className="text-ink-secondary text-body-sm">{new Date(f.syncedAt || '').toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' })}</TD>
                    <TD>
                      {f.syncedAt ? (
                        <Badge tone="success" size="sm" icon="cloud_done">Sincronizado</Badge>
                      ) : (
                        <Badge tone="neutral" size="sm" icon="cloud_off">No sincronizado</Badge>
                      )}
                    </TD>
                  </TR>
                ))
                )}
              </TBody>
            </Table>
          </Card>

          <Card title="Casa de Google Cloud" subtitle="Configuración de permisos y credenciales" bodyClassName="flex flex-col gap-3">
            <div className="rounded border border-border p-4 flex items-start gap-3 bg-surface-low">
              <span className="text-secondary"><Icon name="settings_cloud" className="text-[24px]" /></span>
              <div className="flex-1">
                <p className="text-body-md font-medium text-ink">Credenciales OAuth configurables en Google Cloud Console</p>
                <p className="text-body-sm text-ink-secondary mt-0.5">
                  Cliente OAuth 2.0 · alcances Drive.file, Drive.metadata · URI de redirección registrada
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => window.open('https://developers.google.com/drive/api', '_blank', 'noopener,noreferrer')}>Documentación</Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}