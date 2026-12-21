import { Prisma } from '@prisma/client';
import { config } from '../../config';
import { prisma } from '../../lib/prisma';
import { quoteScope, dteScope, scoped } from '../../middleware/tenant';
import type { AuthPayload } from '../../middleware/auth';
import { getCompany } from '../company.service';
import type { Dte33Payload, Dte33PayloadInput } from './types';
import { formatDateIso, normalizeRut, round2 } from './utils';
import { DteProviderError, libreDteClient } from './libreDteClient';

export function buildDte33Payload(input: Dte33PayloadInput): Dte33Payload {
  const details = input.items.map((item) => {
    const detail: Dte33Payload['Detalle'][number] = {
      NmbItem: item.description,
      QtyItem: item.quantity,
      PrcItem: round2(item.unitPrice),
      MontoItem: round2(item.total),
    };
    if (item.detail) detail.DscItem = item.detail;
    if (item.unit && item.unit !== 'hrs') detail.UnmdItem = item.unit;
    if (item.discountPercent && item.discountPercent > 0) {
      detail.DescuentoPct = Math.round(item.discountPercent * 100) / 100;
    }
    return detail;
  });

  const totals = (input.totals && input.totals.total > 0 ? input.totals : null);

  return {
    Encabezado: {
      IdDoc: {
        TipoDTE: 33,
        FchEmis: input.issueDate,
        IndServicio: 1,
        FmaPago: 1,
        ...(input.paymentTerms ? { TermPagoGlosa: input.paymentTerms } : {}),
      },
      Emisor: {
        RUTEmisor: normalizeRut(input.emisor.rut),
        RznSocEmisor: input.emisor.razonSocial,
        GiroEmisor: input.emisor.giro,
        CdgSIISucur: 0,
        DirOrigen: input.emisor.direccion,
        CmnaOrigen: input.emisor.comuna,
        Acteco: input.emisor.actividadEconomica,
      },
      Receptor: {
        RUTRecep: normalizeRut(input.receptor.rut),
        RznSocRecep: input.receptor.razonSocial,
        GiroRecep: input.receptor.giro ?? '',
        DirRecep: input.receptor.direccion ?? '',
        CmnaRecep: input.receptor.comuna ?? '',
        ...(input.receptor.email ? { CorreoRecep: input.receptor.email } : {}),
        ...(input.receptor.telefono ? { Telefono: input.receptor.telefono } : {}),
      },
      ...(totals
        ? {
            Totales: {
              MontoNeto: round2(totals.taxBase),
              ...(totals.discountGlobal > 0 ? { DesctoGlobal: round2(totals.discountGlobal) } : {}),
              IVA: round2(totals.taxTotal),
              Total: round2(totals.total),
            },
          }
        : {}),
    },
    Detalle: details,
  };
}

async function emisorFromConfig(): Promise<Dte33PayloadInput['emisor']> {
  const company = await getCompany();
  const configEmisor = config.dte.emisor;

  const rut = company.rut || configEmisor.rut;
  const razonSocial = company.razonSocial || configEmisor.razonSocial;

  if (!rut || !razonSocial) {
    throw new DteProviderError(
      'Emisor DTE no configurado: completar los datos de la empresa (Configuración) o DTE_EMISOR_* en .env',
      503
    );
  }

  return {
    rut,
    razonSocial,
    giro: company.giro || configEmisor.giro || '',
    direccion: company.direccion || configEmisor.direccion || '',
    comuna: company.comuna || configEmisor.comuna || '',
    actividadEconomica: company.actividadEconomica || configEmisor.actividadEconomica,
  };
}

export async function emitFacturaFromQuote(quoteId: string, user: AuthPayload) {
  if (!config.dte.enabled) {
    throw new DteProviderError('Timbre SII deshabilitado: activar DTE_ENABLED=true en .env', 503);
  }
  if (!libreDteClient.configured) {
    throw new DteProviderError(
      'LibreDTE no configurado: faltan DTE_HASH y credenciales del emisor en .env',
      503
    );
  }

  const quote = await prisma.quote.findFirst({
    where: scoped(quoteScope(user), { id: quoteId }),
    include: { client: true, items: { orderBy: { sortOrder: 'asc' } } },
  });
  if (!quote) throw new DteProviderError('Cotización no encontrada', 404);
  if (quote.type !== 'FACTURA') {
    throw new DteProviderError('Solo se puede timbrar el tipo FACTURA', 400);
  }
  const existing = await prisma.dteRecord.findUnique({ where: { quoteId: quote.id } });
  if (existing) {
    throw new DteProviderError(`La factura ya fue emitida (folio SII ${existing.folio ?? 'pendiente'})`, 409);
  }

  const toNum = (v: unknown) =>
    typeof v === 'number'
      ? v
      : typeof v === 'object' && v !== null && 'toNumber' in v
        ? (v as { toNumber: () => number }).toNumber()
        : Number(v);

  const payload = buildDte33Payload({
    emisor: await emisorFromConfig(),
    receptor: {
      rut: quote.client.rut,
      razonSocial: quote.client.razonSocial,
      giro: quote.client.giro || null,
      direccion: quote.client.direccionFiscal || null,
      comuna: null,
      email: quote.client.emailFacturacion || null,
      telefono: quote.client.telefono || null,
    },
    issueDate: formatDateIso(quote.issueDate),
    paymentTerms: quote.paymentTerms,
    currency: quote.currency,
    items: quote.items.map((it) => ({
      description: it.description,
      detail: it.detail,
      quantity: toNum(it.quantity),
      unit: it.unit,
      unitPrice: toNum(it.unitPrice),
      discountPercent: toNum(it.discountPercent),
      total: toNum(it.total),
    })),
    totals: {
      subtotal: toNum(quote.subtotal),
      discountGlobal: toNum(quote.discountGlobal),
      taxBase: toNum(quote.taxBase),
      taxTotal: toNum(quote.taxTotal),
      total: toNum(quote.total),
    },
  });

  const emisorRut = payload.Encabezado.Emisor.RUTEmisor;

  const temporal = await libreDteClient.emitirTemporal(payload);
  if (!temporal?.codigo) {
    throw new DteProviderError('LibreDTE no devolvió un código temporal', 502);
  }

  const generado = await libreDteClient.generar({
    emisor: emisorRut,
    receptor: quote.client.rut,
    dte: 33,
    codigo: temporal.codigo,
  });

  const record = await prisma.dteRecord.create({
    data: {
      quoteId: quote.id,
      tipoDte: 33,
      folio: generado.folio ?? null,
      trackId: generado.trackId ?? null,
      emisorRut: normalizeRut(emisorRut),
      receptorRut: normalizeRut(quote.client.rut),
      receptorRazon: quote.client.razonSocial,
      estado: generado.estado ?? 'EMITIDO',
      codigo: temporal.codigo,
      montoTotal: toNum(quote.total),
      issuedById: user.userId,
    },
  });

  await prisma.quote.update({
    where: { id: quote.id },
    data: { status: 'FACTURADA' },
  });

  return {
    folio: generado.folio ?? null,
    trackId: generado.trackId ?? null,
    estado: generado.estado ?? 'EMITIDO',
    codigo: temporal.codigo,
    recordId: record.id,
  };
}

export async function consultarEstadoSii(recordId: string) {
  const record = await prisma.dteRecord.findUnique({ where: { id: recordId } });
  if (!record) throw new DteProviderError('Registro DTE no encontrado', 404);
  if (!record.folio) throw new DteProviderError('El DTE aún no tiene folio asignado', 400);

  const estado = await libreDteClient.estado(record.tipoDte, record.folio, record.emisorRut);
  const updated = await prisma.dteRecord.update({
    where: { id: record.id },
    data: {
      estadoSii: estado?.estado ?? null,
      xmlData: (estado ?? undefined) as unknown as Prisma.InputJsonValue | undefined,
    },
  });
  return updated;
}