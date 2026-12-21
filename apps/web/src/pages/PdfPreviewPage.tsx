import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '@lib/api';
import { PageHeader } from '@components/ui/PageHeader';
import { Button } from '@components/ui/Button';
import { Card } from '@components/ui/Card';
import { Badge } from '@components/ui/Badge';
import { Modal } from '@components/ui/Modal';
import { Input } from '@components/ui/Input';
import { Icon } from '@components/ui/Icon';
import { LoadingSpinner } from '@components/ui/LoadingSpinner';
import type { QuoteDoc } from '@rinsytek_system/shared';

export function PdfPreviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [emailOpen, setEmailOpen] = useState(false);
  const [to, setTo] = useState('');
  const [asunto, setAsunto] = useState(`Cotización ${id ?? ''} - Rinsytek`);
  const [mensaje, setMensaje] = useState(
    'Estimado/a,\n\nAdjuntamos la cotización solicitada. Quedamos atentos a tus comentarios.\n\nSaludos,\nEquipo Comercial'
  );
  const [enviando, setEnviando] = useState(false);
  const [envioError, setEnvioError] = useState<string | null>(null);

  const [doc, setDoc] = useState<QuoteDoc | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState(true);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .get<QuoteDoc>(`/quotes/${id}`)
      .then((d) => {
        setDoc(d);
        const contactEmail = (d as QuoteDoc & { client?: { emailFacturacion?: string; contactoPrincipal?: string } }).client?.emailFacturacion;
        if (contactEmail) setTo(contactEmail);
      })
      .catch(() => setDoc(null));
  }, [id]);

  const loadPdf = useCallback(async () => {
    if (!id) return;
    setLoadingPdf(true);
    setPdfError(null);
    try {
      const blob = await api.getBlob(`/quotes/${id}/pdf`);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      const url = URL.createObjectURL(blob);
      objectUrlRef.current = url;
      setPdfUrl(url);
    } catch {
      setPdfError('No se pudo generar el PDF de la cotización.');
    } finally {
      setLoadingPdf(false);
    }
  }, [id]);

  useEffect(() => {
    loadPdf();
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, [loadPdf]);

  const folio = doc?.folio || id || '';

  const downloadPdf = () => {
    if (pdfUrl) {
      const a = document.createElement('a');
      a.href = pdfUrl;
      a.download = `${folio}.pdf`;
      a.click();
    }
  };

  const enviarEmail = async () => {
    setEnviando(true);
    setEnvioError(null);
    try {
      await api.post(`/quotes/${id}/enviar`, { to, asunto, mensaje });
      setEmailOpen(false);
    } catch (err) {
      setEnvioError(err instanceof Error ? err.message : 'No se pudo enviar el correo');
    } finally {
      setEnviando(false);
    }
  };

  const openDrive = () => {
    const url = doc?.driveUrl || (doc?.driveFileId ? `https://drive.google.com/file/d/${doc.driveFileId}/view` : null);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="flex flex-col gap-space-lg">
      <PageHeader
        badge={<Badge tone="primary" icon="picture_as_pdf">Previsualización</Badge>}
        title={`Cotización #${folio} — Vista Previa`}
        subtitle="Documento PDF generado en tiempo real"
        actions={
          <>
            <Button variant="primary" icon="send" onClick={() => setEmailOpen(true)}>Enviar por Email</Button>
            <Button variant="secondary" icon="download" onClick={downloadPdf}>Descargar PDF</Button>
            <Button variant="ghost" icon="edit" onClick={() => navigate(`/quote/${doc?.id ?? id}`)}>Editar</Button>
          </>
        }
      />

      <div className="grid grid-cols-12 gap-space-lg">
        <div className="col-span-12 lg:col-span-8">
          <Card title="Documento PDF" subtitle="Archivo único generado por el sistema" bodyClassName="p-0">
            {loadingPdf ? (
              <div className="flex flex-col items-center justify-center gap-3 py-24 bg-surface-lowest">
                <LoadingSpinner />
                <p className="text-body-sm text-ink-secondary">Generando PDF…</p>
              </div>
            ) : pdfError ? (
              <div className="flex flex-col items-center justify-center gap-4 py-20 bg-surface-lowest">
                <p className="text-body-sm text-ink-secondary">{pdfError}</p>
                <Button variant="secondary" size="sm" icon="refresh" onClick={loadPdf}>Reintentar</Button>
              </div>
            ) : pdfUrl ? (
              <iframe
                title={`Cotización ${folio}`}
                src={pdfUrl}
                className="w-full h-[760px] border-0 bg-white"
              />
            ) : null}
          </Card>
        </div>

        <div className="col-span-12 lg:col-span-4 flex flex-col gap-space-lg">
          <Card title="Google Drive Sync" bodyClassName="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600">
                <Icon name={doc?.driveUrl ? 'cloud_done' : 'cloud_off'} className="text-[22px]" />
              </span>
              <div>
                <p className="text-body-md font-medium text-ink">{doc?.driveUrl ? 'Sincronizado' : 'No sincronizado'}</p>
                <p className="text-body-sm text-ink-secondary">
                  {doc?.driveUrl ? 'Disponible en la bóveda' : 'Sin respaldo en Google Drive'}
                </p>
              </div>
            </div>
            <div className="rounded border border-border px-3 py-2 text-body-sm text-ink-secondary break-all">
              {doc?.driveUrl || 'Sin enlace de Drive'}
            </div>
            <Button variant="secondary" size="sm" icon="open_in_new" onClick={openDrive} disabled={!doc?.driveUrl}>
              Abrir Drive
            </Button>
          </Card>

          <Card title="Envío" bodyClassName="flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center justify-center w-9 h-9 rounded-full bg-primary text-white text-label-sm font-semibold">
                {(doc as QuoteDoc & { client?: { contactoPrincipal?: string; emailFacturacion?: string } })?.client?.contactoPrincipal?.split(/\s+/).map((w) => w[0]?.toUpperCase()).filter(Boolean).slice(0, 2).join('') || '•'}
              </span>
              <div className="min-w-0">
                <p className="text-body-md font-medium text-ink truncate">
                  {(doc as QuoteDoc & { client?: { contactoPrincipal?: string } })?.client?.contactoPrincipal || 'Contacto de facturación'}
                </p>
                <p className="text-body-sm text-ink-secondary break-all">
                  {to || (doc as QuoteDoc & { client?: { emailFacturacion?: string } })?.client?.emailFacturacion || 'Sin correo registrado'}
                </p>
              </div>
            </div>
            <p className="text-body-sm text-ink-secondary">El enlace seguro de descarga se enviará al correo del contacto de facturación.</p>
            <Button variant="secondary" size="sm" icon="send" onClick={() => setEmailOpen(true)}>Enviar por Email</Button>
          </Card>
        </div>
      </div>

      <Modal
        open={emailOpen}
        onClose={() => setEmailOpen(false)}
        title="Enviar Cotización por Email"
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEmailOpen(false)} disabled={enviando}>Cancelar</Button>
            <Button variant="primary" icon="send" onClick={enviarEmail} disabled={enviando}>
              {enviando ? 'Enviando...' : 'Enviar'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <Input label="Para" type="email" icon="mail" value={to} onChange={(e) => setTo(e.target.value)} />
          <Input label="Asunto" value={asunto} onChange={(e) => setAsunto(e.target.value)} />
          <div className="flex flex-col gap-1">
            <label className="text-label-sm text-ink-secondary uppercase tracking-wider font-semibold">Mensaje</label>
            <textarea
              className="w-full h-32 rounded border border-border-active px-3 py-2 text-body-md text-ink outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20 resize-y"
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
            />
          </div>
          <div className="rounded-lg bg-surface-low border border-border p-3 flex items-center gap-2.5 text-body-sm text-ink-secondary">
            <Icon name="picture_as_pdf" className="text-[20px] text-red-500" />
            Se adjuntará el PDF <span className="font-medium text-ink">{folio}.pdf</span>
          </div>
          {envioError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-body-sm text-red-600">
              {envioError}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}