import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '@lib/api';
import { uid } from '@lib/utils';
import { PageHeader } from '@components/ui/PageHeader';
import { Button } from '@components/ui/Button';
import { Card } from '@components/ui/Card';
import { Badge } from '@components/ui/Badge';
import { Input } from '@components/ui/Input';
import { Select } from '@components/ui/Select';
import { Toggle } from '@components/ui/Toggle';
import { Table, THead, TBody, TR, TH, TD } from '@components/ui/Table';
import { Icon } from '@components/ui/Icon';
import { Modal } from '@components/ui/Modal';
import { useQuery } from '@tanstack/react-query';
import type { QuoteDoc, QuoteItem, Currency, Client } from '@rinsytek_system/shared';
import { DEFAULT_TAX_RATE, DEFAULT_UNITS, PAYMENT_TERMS, calculateQuoteTotals, round2 } from '@rinsytek_system/shared';

interface EditorLine extends QuoteItem {
  key: string;
}

const mkVoidItem = (): EditorLine => ({
  key: uid('line_'),
  id: uid(),
  description: '',
  detail: '',
  quantity: 1,
  unit: 'hrs',
  unitPrice: 0,
  discountPercent: 0,
  taxPercent: DEFAULT_TAX_RATE,
  total: 0,
});

export function QuoteEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialType = searchParams.get('type') === 'FACTURA' ? 'FACTURA' : 'COTIZACION';

  const [docType, setDocType] = useState<'COTIZACION' | 'FACTURA'>(initialType);
  const [items, setItems] = useState<EditorLine[]>([mkVoidItem()]);
  const [cliente, setCliente] = useState('');
  const [rut, setRut] = useState('');
  const [contacto, setContacto] = useState('');
  const [email, setEmail] = useState('');
  const [direccion, setDireccion] = useState('');
  const [estadoInicial, setEstadoInicial] = useState('BORRADOR');
  const [fechaEmision, setFechaEmision] = useState(new Date().toISOString().slice(0, 10));
  const [validez, setValidez] = useState('30 días');
  const [moneda, setMoneda] = useState<Currency>('CLP');
  const [pago, setPago] = useState(PAYMENT_TERMS[0]);
  const [autoPdf, setAutoPdf] = useState(true);
  const [notificar, setNotificar] = useState(true);
  const [descuentoGlobal, setDescuentoGlobal] = useState(0);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [notas, setNotas] = useState(
    `Validez de la oferta: 30 días corridos desde la fecha de emisión.\n\nForma de pago: ${pago}.\n\nGarantía y soporte: 12 meses desde la fecha de entrega.\n\nLos precios incluyen IVA y están sujetos a reajuste según IPC antes de la facturación final.\n\nEntrega: dentro de 15 días hábiles tras la aprobación del pedido.`
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const { data: clients } = useQuery<Client[]>({
    queryKey: ['clients', 'all'],
    queryFn: async () => {
      const res = await api.get<{ items: Client[] }>('/clients');
      return res?.items ?? [];
    },
  });

  const applyClient = (clientId: string) => {
    const c = clients?.find((x) => x.id === clientId);
    if (!c) return;
    setCliente(c.razonSocial);
    setRut(c.rut);
    setContacto(c.contactoPrincipal || '');
    setEmail(c.emailFacturacion || '');
    setDireccion(c.direccionFiscal || '');
  };

  const { data: doc } = useQuery<QuoteDoc | null>({
    queryKey: ['quote', id],
    queryFn: async () => {
      if (!id) return null;
      try {
        return await api.get<QuoteDoc | null>(`/quotes/${id}`);
      } catch {
        return null;
      }
    },
    enabled: !!id,
  });

  useEffect(() => {
    if (!doc) return;
    const d = doc as QuoteDoc & { items?: QuoteItem[]; client?: Client };
    if (d.items?.length) {
      setItems(
        d.items.map((it) => ({
          ...it,
          key: uid('line_'),
          total: calcTotal(it),
        }))
      );
    }
    if (d.type === 'COTIZACION' || d.type === 'FACTURA') setDocType(d.type);
    if (d.issueDate) setFechaEmision(d.issueDate.slice(0, 10));
    if (d.client) {
      setCliente(d.client.razonSocial || '');
      setRut(d.client.rut || '');
      setContacto(d.client.contactoPrincipal || '');
      setEmail(d.client.emailFacturacion || '');
      setDireccion(d.client.direccionFiscal || '');
    }
    if (d.status) setEstadoInicial(d.status);
    if (d.paymentTerms) setPago(d.paymentTerms);
    if (d.currency) setMoneda(d.currency);
    if (d.notes) setNotas(d.notes);
  }, [doc]);

  const folio = doc ? doc.folio : '';

function calcTotal(item: Pick<QuoteItem, 'quantity' | 'unitPrice' | 'discountPercent' | 'taxPercent'>): number {
  return calculateQuoteTotals({
    items: [item],
    discountGlobal: 0,
  }).items[0].total;
}

const totals = useMemo(() => {
  const mapItems = (its: EditorLine[]) =>
    its.map((it) => ({
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      discountPercent: it.discountPercent,
      taxPercent: it.taxPercent,
    }));

  const base = calculateQuoteTotals({ items: mapItems(items) });
  const globalDiscount = round2(Math.max(0, descuentoGlobal) * (base.subtotal / 100));
  const calc =
    globalDiscount > 0
      ? calculateQuoteTotals({ items: mapItems(items), discountGlobal: globalDiscount })
      : base;

  return { subtotal: calc.subtotal, globalDiscount: calc.discountGlobal, taxBase: calc.taxBase, iva: calc.taxTotal, total: calc.total };
}, [items, descuentoGlobal]);

  const updateItem = (key: string, patch: Partial<EditorLine>) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it;
        const next = { ...it, ...patch };
        next.total = calcTotal(next);
        return next;
      })
    );
  };

  const addItem = () => setItems((prev) => [...prev, mkVoidItem()]);

  const removeItem = (key: string) => setItems((prev) => prev.filter((it) => it.key !== key));

  const switchType = (t: 'COTIZACION' | 'FACTURA') => {
    setDocType(t);
  };

  const handleDiscard = () => {
    if (id) {
      navigate(`/preview/${id}`);
      return;
    }
    setConfirmDiscard(true);
  };

  const computeValidUntil = (): string => {
    const days = parseInt(validez, 10) || 30;
    const d = new Date(fechaEmision);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const resolveClientId = async (): Promise<string> => {
    const name = cliente.trim();
    if (!name) {
      throw new Error('Selecciona o escribe un cliente antes de guardar.');
    }
    const existing = clients?.find(
      (c) => c.razonSocial.trim().toLowerCase() === name.toLowerCase()
    );
    if (existing) return existing.id;
    if (!rut.trim()) {
      throw new Error('El cliente no está registrado. Escribe su RUT para crearlo automáticamente al guardar.');
    }
    const created = await api.post<Client>('/clients', {
      razonSocial: name,
      rut: rut.trim(),
      giro: null,
      direccionFiscal: direccion.trim() || null,
      contactoPrincipal: contacto.trim() || null,
      telefono: null,
      emailFacturacion: email.trim() ? email.trim() : null,
      status: 'ACTIVO',
    });
    return created.id;
  };

  const buildPayload = (clientId: string) => ({
    type: docType,
    clientId,
    status: estadoInicial,
    issueDate: fechaEmision,
    validUntil: computeValidUntil(),
    currency: moneda,
    paymentTerms: pago,
    items: items
      .filter((it) => it.description.trim())
      .map((it) => ({
        description: it.description.trim(),
        detail: it.detail,
        quantity: it.quantity,
        unit: it.unit,
        unitPrice: it.unitPrice,
        discountPercent: it.discountPercent,
        taxPercent: it.taxPercent,
      })),
    notes: notas.trim() || null,
    discountGlobal: totals.globalDiscount,
  });

  const guardar = async (): Promise<QuoteDoc> => {
    if (items.filter((it) => it.description.trim()).length === 0) {
      throw new Error('Agrega al menos una partida con descripción.');
    }
    if (items.some((it) => it.description.trim() && it.quantity <= 0)) {
      throw new Error('Las cantidades deben ser mayores que 0.');
    }
    const clientId = await resolveClientId();
    const payload = buildPayload(clientId);
    return id
      ? await api.put<QuoteDoc>(`/quotes/${id}`, payload)
      : await api.post<QuoteDoc>('/quotes', payload);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      await guardar();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'No se pudo guardar la cotización.');
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = async () => {
    setSaving(true);
    setSaveError(null);
    try {
      const saved = await guardar();
      navigate(`/preview/${saved.folio}`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'No se pudo guardar la cotización.');
    } finally {
      setSaving(false);
    }
  };

  const monedaSymbol: Record<Currency, string> = { CLP: '$', USD: 'US$', EUR: '€', UF: 'UF' };
  const money = (n: number) => `${monedaSymbol[moneda]}${n.toLocaleString('es-CL', {
    minimumFractionDigits: moneda === 'CLP' ? 0 : 2,
    maximumFractionDigits: moneda === 'CLP' ? 0 : 2,
  })}`;

  const numericInput = (v: string) => {
    const n = parseFloat(v.replace(/[^\d.-]/g, ''));
    return Number.isNaN(n) ? 0 : n;
  };

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        badge={<Badge tone="primary" icon={docType === 'FACTURA' ? 'receipt_long' : 'note_add'}>{id ? 'Editar Operación' : 'Nueva Operación'}</Badge>}
        title={docType === 'FACTURA' ? 'Nueva Factura' : 'Nueva Cotización'}
        subtitle={`Documento ${docType === 'FACTURA' ? 'de facturación' : 'comercial'} · Folio ${folio || 'por asignar'}`}
        actions={
          <div className="flex items-center gap-1 p-1 rounded-lg border border-border bg-surface-lowest">
            <button
              onClick={() => switchType('COTIZACION')}
              className={`px-3 py-1.5 rounded text-label-md font-medium transition-colors ${
                docType === 'COTIZACION' ? 'bg-secondary text-white' : 'text-ink-secondary hover:bg-surface-low'
              }`}
            >
              Cotización
            </button>
            <button
              onClick={() => switchType('FACTURA')}
              className={`px-3 py-1.5 rounded text-label-md font-medium transition-colors ${
                docType === 'FACTURA' ? 'bg-secondary text-white' : 'text-ink-secondary hover:bg-surface-low'
              }`}
            >
              Factura
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-space-lg">
        <Card title="Datos del Cliente" bodyClassName="flex flex-col gap-3.5">
          <Select
            label="Cliente"
            icon="business"
            value={clients?.find((c) => c.razonSocial === cliente)?.id ?? ''}
            onChange={(e) => applyClient(e.target.value)}
          >
            <option value="">— Seleccionar cliente —</option>
            {clients?.map((c) => (
              <option key={c.id} value={c.id}>{c.razonSocial}</option>
            ))}
          </Select>
          <Input
            label="Empresa"
            icon="business"
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="RUT" value={rut} onChange={(e) => setRut(e.target.value)} />
            <Input label="Contacto" value={contacto} onChange={(e) => setContacto(e.target.value)} />
          </div>
          <Input
            label="Email Facturación"
            type="email"
            icon="mail"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Input label="Dirección Fiscal" icon="location_on" value={direccion} onChange={(e) => setDireccion(e.target.value)} />
        </Card>

        <Card title="Parámetros del Documento" bodyClassName="flex flex-col gap-3.5">
          <div className="flex items-center gap-2">
            <span className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold shrink-0">Folio</span>
            <span className="text-body-md text-ink font-mono bg-surface-low rounded px-2 py-1">{folio || '—'}</span>
          </div>
          <Select
            label="Estado Inicial"
            value={estadoInicial}
            onChange={(e) => setEstadoInicial(e.target.value)}
          >
            <option value="BORRADOR">Borrador Interno</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="LISTA_ENVIO">Lista para Envío</option>
          </Select>
          <Input label="Fecha Emisión" type="date" value={fechaEmision} onChange={(e) => setFechaEmision(e.target.value)} />
          <Select label="Validez Oferta" value={validez} onChange={(e) => setValidez(e.target.value)}>
            <option value="30 días">30 días</option>
            <option value="60 días">60 días</option>
            <option value="90 días">90 días</option>
          </Select>
          <Select label="Moneda" value={moneda} onChange={(e) => setMoneda(e.target.value as Currency)}>
            <option value="CLP">CLP - Peso chileno</option>
            <option value="USD">USD - Dólar</option>
            <option value="EUR">EUR - Euro</option>
            <option value="UF">UF - Unidad de fomento</option>
          </Select>
          <Select label="Forma de Pago" value={pago} onChange={(e) => setPago(e.target.value)}>
            {PAYMENT_TERMS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </Select>
        </Card>

        <Card title="Destino Google Drive" bodyClassName="flex flex-col gap-3.5">
          <div>
            <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold mb-1.5">Ruta en la unidad</p>
            <div className="flex items-center gap-1.5 rounded border border-border px-3 py-2 bg-surface-low text-body-sm text-ink-secondary">
              <Icon name="folder" className="text-[18px] text-amber-500" />
              <span>Rinsytek System/Clientes/</span>
              <span className="text-ink font-medium">[{cliente}]</span>
            </div>
          </div>
          <div>
            <p className="text-label-sm uppercase tracking-wider text-ink-secondary font-semibold mb-1.5">Estructura del nombre PDF</p>
            <div className="rounded border border-border px-3 py-2 font-mono text-body-sm text-ink bg-surface-lowest">
              {folio ? `${docType === 'FACTURA' ? 'FAC' : 'COT'}-${folio}_${cliente.split(' ')[0] || 'cliente'}.pdf` : `${docType === 'FACTURA' ? 'FAC' : 'COT'}-XXXX_${cliente.split(' ')[0] || 'cliente'}.pdf`}
            </div>
          </div>
          <div className="h-px bg-border" />
          <Toggle
            checked={autoPdf}
            onChange={setAutoPdf}
            label="Auto-generar y respaldar PDF"
            description="Genera el PDF y lo sube a Google Drive automáticamente"
          />
          <Toggle
            checked={notificar}
            onChange={setNotificar}
            label="Notificar al cliente enlace seguro"
            description="Envía un correo con el enlace seguro del documento"
          />
        </Card>
      </div>

      <Card
        title="Desglose de Partidas y Servicios"
        subtitle="Detalle editable con cálculo automático de totales"
        actions={
          <>
            <Button variant="secondary" size="sm" icon="upload_file">+ Importar CSV</Button>
            <Button variant="ghost" size="sm" icon="add" onClick={addItem}>+ Agregar Partida</Button>
          </>
        }
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <Table className="min-w-[860px]">
            <THead>
              <TR>
                <TH className="w-8">#</TH>
                <TH>Descripción</TH>
                <TH className="w-20 text-right">Cant.</TH>
                <TH className="w-24">Unidad</TH>
                <TH className="w-28 text-right">Precio Ud.</TH>
                <TH className="w-16 text-right">Dto(%)</TH>
                <TH className="w-16 text-right">IVA(%)</TH>
                <TH className="w-28 text-right">Total</TH>
                <TH className="w-10"></TH>
              </TR>
            </THead>
            <TBody>
              {items.map((it, idx) => (
                <TR key={it.key} className="hover:bg-surface-low transition-colors">
                  <TD className="text-ink-secondary tabular-nums">{idx + 1}</TD>
                  <TD>
                    <input
                      className="w-full rounded border border-border-active px-2 py-1 text-body-md outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/20"
                      value={it.description}
                      onChange={(e) => updateItem(it.key, { description: e.target.value })}
                    />
                    <input
                      className="w-full mt-1 rounded border border-border px-2 py-1 text-body-sm text-ink-secondary outline-none focus:border-secondary"
                      placeholder="Línea de detalle"
                      value={it.detail}
                      onChange={(e) => updateItem(it.key, { detail: e.target.value })}
                    />
                  </TD>
                  <TD>
                    <input
                      type="number"
                      className="w-full text-right rounded border border-border-active px-2 py-1 text-body-md tabular-nums outline-none focus:border-secondary"
                      value={it.quantity}
                      min={0}
                      onChange={(e) => updateItem(it.key, { quantity: numericInput(e.target.value) })}
                    />
                  </TD>
                  <TD>
                    <select
                      className="w-full rounded border border-border-active px-2 py-1 text-body-md outline-none focus:border-secondary bg-white"
                      value={it.unit}
                      onChange={(e) => updateItem(it.key, { unit: e.target.value })}
                    >
                      {DEFAULT_UNITS.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </TD>
                  <TD>
                    <input
                      type="number"
                      className="w-full text-right rounded border border-border-active px-2 py-1 text-body-md tabular-nums outline-none focus:border-secondary"
                      value={it.unitPrice}
                      min={0}
                      onChange={(e) => updateItem(it.key, { unitPrice: numericInput(e.target.value) })}
                    />
                  </TD>
                  <TD>
                    <input
                      type="number"
                      className="w-full text-right rounded border border-border-active px-2 py-1 text-body-md tabular-nums outline-none focus:border-secondary"
                      value={it.discountPercent}
                      min={0}
                      onChange={(e) => updateItem(it.key, { discountPercent: numericInput(e.target.value) })}
                    />
                  </TD>
                  <TD>
                    <input
                      type="number"
                      className="w-full text-right rounded border border-border-active px-2 py-1 text-body-md tabular-nums outline-none focus:border-secondary"
                      value={it.taxPercent}
                      min={0}
                      onChange={(e) => updateItem(it.key, { taxPercent: numericInput(e.target.value) })}
                    />
                  </TD>
                  <TD numeric className="tabular-nums">{money(it.total)}</TD>
                  <TD numeric>
                    <button
                      onClick={() => removeItem(it.key)}
                      className="p-1.5 rounded text-ink-secondary hover:text-red-600 hover:bg-red-50 transition-colors"
                      aria-label="Eliminar"
                    >
                      <Icon name="delete" className="text-[18px]" />
                    </button>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
        <div className="flex items-center justify-between px-5 py-3 border-t border-border">
          <Button variant="ghost" size="sm" icon="add" onClick={addItem}>Insertar nueva línea</Button>
          <p className="text-body-sm text-ink-secondary">Totales recalculados automáticamente (IVA incluido)</p>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg">
        <div className="lg:col-span-7 flex flex-col gap-space-lg">
          <Card title="Cláusulas, Términos y Pagos">
            <textarea
              className="w-full h-40 rounded border border-border-active px-3 py-2 text-body-md text-ink outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20 resize-y"
              defaultValue={`Validez de la oferta: 30 días corridos desde la fecha de emisión.

Forma de pago: ${pago}.

Garantía y soporte: 12 meses desde la fecha de entrega.

Los precios incluyen IVA y están sujetos a reajuste según IPC antes de la facturación final.

Entrega: dentro de 15 días hábiles tras la aprobación del pedido.`}
            />
          </Card>
          <Card title="Archivos Adjuntos" subtitle="Documentos soporte de la operación">
            <div className="flex flex-col gap-2">
              <div className="rounded border border-dashed border-border px-3 py-4 text-center text-body-sm text-ink-secondary">
                Sin archivos adjuntos todavía.
              </div>
              <Button variant="ghost" size="sm" icon="attach_file">Adjuntar archivo</Button>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card title="Resumen Económico" bodyClassName="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5 text-body-md">
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">Subtotal</span>
                <span className="text-ink font-medium tabular-nums">{money(totals.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">Descuento global</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    className="w-14 text-right rounded border border-border-active px-1 py-0.5 text-body-md tabular-nums outline-none focus:border-secondary"
                    value={descuentoGlobal}
                    onChange={(e) => setDescuentoGlobal(numericInput(e.target.value))}
                  />
                  <span className="text-ink font-medium tabular-nums">− {money(totals.globalDiscount)}</span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">Base imponible</span>
                <span className="text-ink font-medium tabular-nums">{money(totals.taxBase)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">IVA {DEFAULT_TAX_RATE}%</span>
                <span className="text-ink font-medium tabular-nums">{money(totals.iva)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-secondary">Retención 0%</span>
                <span className="text-ink font-medium tabular-nums">{money(0)}</span>
              </div>
            </div>

            <div className="rounded-lg bg-secondary text-white p-4 flex items-center justify-between shadow-level-2">
              <span className="text-label-sm uppercase tracking-wider text-white/80">
                {docType === 'FACTURA' ? 'Total Factura Comercial' : 'Total Cotización Comercial'}
              </span>
              <span className="text-headline-sm font-bold tabular-nums">{money(totals.total)} {moneda}</span>
            </div>

            <div className="flex flex-col gap-2 mt-1">
              <Button variant="operational" fullWidth icon="cloud_upload" onClick={() => navigate('/dashboard')}>
                Finalizar y Subir a Google Drive
              </Button>
              <Button variant="secondary" fullWidth icon="picture_as_pdf" disabled={!folio} onClick={() => navigate(`/preview/${folio}`)}>
                Previsualizar PDF
              </Button>
              <Button variant="ghost" fullWidth icon="close" onClick={() => handleDiscard()}>
                Descartar
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        title="Descartar Cotización"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDiscard(false)}>Seguir Editando</Button>
            <Button variant="danger" icon="close" onClick={() => navigate('/dashboard')}>Descartar</Button>
          </>
        }
      >
        <div className="flex items-center gap-2.5 rounded-lg bg-amber-50 border border-amber-200 p-3.5 text-body-sm text-amber-700">
          <Icon name="warning" className="text-[20px] text-amber-500 shrink-0" />
          Los datos sin guardar se perderán.
        </div>
      </Modal>
    </div>
  );
}
