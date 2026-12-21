import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { quoteScope, clientScope, scoped } from '../middleware/tenant';
import { AppError } from '../middleware/errorHandler';
import { calculateQuote } from '../services/quoteCalculator';
import { logAudit } from '../services/audit.service';
import { generateQuotePdf } from '../services/pdf.service';
import { emailService } from '../services/email.service';
import { getCompany } from '../services/company.service';

const quoteRouter = Router();
quoteRouter.use(authenticate);

const itemSchema = z.object({
  description: z.string().min(1),
  detail: z.string().optional().nullable(),
  quantity: z.number().positive(),
  unit: z.string().optional().default('hrs'),
  unitPrice: z.number().nonnegative(),
  discountPercent: z.number().min(0).max(100).optional().default(0),
  taxPercent: z.number().min(0).max(100).optional().default(19),
});

const quoteSchema = z.object({
  type: z.enum(['COTIZACION', 'FACTURA']),
  clientId: z.string().min(1),
  status: z.enum(['BORRADOR', 'PENDIENTE', 'ENVIADA', 'APROBADA', 'FACTURADA', 'PAGADA', 'CANCELADA', 'VENCIDA']),
  issueDate: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'issueDate debe ser ISO 8601 o YYYY-MM-DD')),
  validUntil: z
    .string()
    .datetime({ offset: true })
    .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .optional()
    .nullable(),
  currency: z.enum(['CLP', 'USD', 'EUR', 'UF']).default('CLP'),
  paymentTerms: z.string().optional().nullable(),
  items: z.array(itemSchema).min(1),
  notes: z.string().optional().nullable(),
  discountGlobal: z.number().nonnegative().optional().default(0),
});

const statusSchema = z.object({
  status: z.enum(['BORRADOR', 'PENDIENTE', 'ENVIADA', 'APROBADA', 'FACTURADA', 'PAGADA', 'CANCELADA', 'VENCIDA']),
});

const syncSchema = z.object({
  driveFileId: z.string().optional(),
  driveUrl: z.string().optional(),
});

const enviarSchema = z.object({
  to: z.string().email(),
  asunto: z.string().min(1).optional(),
  mensaje: z.string().optional(),
});

async function currentFolioNumber(type: 'COTIZACION' | 'FACTURA', year: number): Promise<number> {
  const prefix = type === 'FACTURA' ? `FAC-${year}-` : `COT-${year}-`;
  const prev = await prisma.quote.findFirst({
    where: { folio: { startsWith: prefix } },
    orderBy: { folio: 'desc' },
    select: { folio: true },
  });
  if (!prev) return 1;
  const last = prev.folio.split('-').pop();
  const num = last ? parseInt(last, 10) : 0;
  return isNaN(num) ? 1 : num + 1;
}

function buildFolio(type: 'COTIZACION' | 'FACTURA', num: number): string {
  const year = new Date().getFullYear();
  const prefix = type === 'FACTURA' ? `FAC-${year}-` : `COT-${year}-`;
  return `${prefix}${String(num).padStart(3, '0')}`;
}

function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return typeof value === 'number'
    ? value
    : typeof value === 'object' && value !== null && 'toNumber' in value
      ? (value as { toNumber: () => number }).toNumber()
      : Number(value);
}

function serializeQuote(quote: any): any {
  if (!quote) return quote;
  const q = { ...quote };
  q.subtotal = toNumber(q.subtotal);
  q.discountGlobal = toNumber(q.discountGlobal);
  q.taxBase = toNumber(q.taxBase);
  q.taxTotal = toNumber(q.taxTotal);
  q.total = toNumber(q.total);
  if (q.items) {
    q.items = q.items.map((it: any) => ({ ...it, ...toNumberFields(it) }));
  }
  return q;
}

function toNumberFields(obj: any): any {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== null && typeof v === 'object' && 'toNumber' in v) {
      out[k] = toNumber(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

const quoteInclude = {
  client: { select: { id: true, razonSocial: true, rut: true } },
  items: { orderBy: { sortOrder: 'asc' as const } },
};

quoteRouter.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const type = typeof req.query.type === 'string' ? req.query.type : undefined;
    const clientId = typeof req.query.clientId === 'string' ? req.query.clientId : undefined;
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.pageSize || '20'), 10) || 20));

    const where: Prisma.QuoteWhereInput = {};
    if (status) where.status = status as Prisma.EnumDocumentStatusFilter['equals'];
    if (type) where.type = type as Prisma.EnumDocumentTypeFilter['equals'];
    if (clientId) where.clientId = clientId;
    if (search) {
      where.OR = [
        { folio: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
        { client: { razonSocial: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const scopedWhere = scoped(quoteScope(req.user!), where);
    const [total, rows] = await Promise.all([
      prisma.quote.count({ where: scopedWhere }),
      prisma.quote.findMany({
        where: scopedWhere,
        include: quoteInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      success: true,
      data: {
        items: rows.map(serializeQuote),
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
});

quoteRouter.get('/:id', async (req, res, next) => {
  try {
    const quote = await prisma.quote.findFirst({
      where: scoped(quoteScope(req.user!), { OR: [{ id: req.params.id }, { folio: req.params.id }] }),
      include: quoteInclude,
    });
    if (!quote) {
      throw new AppError('Cotización no encontrada', 404);
    }
    res.json({ success: true, data: serializeQuote(quote) });
  } catch (err) {
    next(err);
  }
});

quoteRouter.get('/:id/pdf', async (req, res, next) => {
  try {
    const quote = await prisma.quote.findFirst({
      where: scoped(quoteScope(req.user!), { OR: [{ id: req.params.id }, { folio: req.params.id }] }),
      include: {
        client: true,
        items: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!quote) {
      throw new AppError('Cotización no encontrada', 404);
    }

    const company = await getCompany();
    const pdfBuffer = await generateQuotePdf(
      {
        type: quote.type,
        folio: quote.folio,
        issueDate: quote.issueDate,
        validUntil: quote.validUntil,
        currency: quote.currency,
        paymentTerms: quote.paymentTerms,
        subtotal: toNumber(quote.subtotal),
        discountGlobal: toNumber(quote.discountGlobal),
        taxBase: toNumber(quote.taxBase),
        taxTotal: toNumber(quote.taxTotal),
        total: toNumber(quote.total),
        notes: quote.notes,
        items: quote.items.map((i) => ({
          description: i.description,
          detail: i.detail,
          quantity: toNumber(i.quantity),
          unit: i.unit,
          unitPrice: toNumber(i.unitPrice),
          discountPercent: toNumber(i.discountPercent),
          total: toNumber(i.total),
        })),
      },
      {
        razonSocial: quote.client.razonSocial,
        rut: quote.client.rut,
        direccionFiscal: quote.client.direccionFiscal,
        contactoPrincipal: quote.client.contactoPrincipal,
        emailFacturacion: quote.client.emailFacturacion,
        telefono: quote.client.telefono,
      },
      company
    );

    const fileName = `${quote.type === 'FACTURA' ? 'Factura' : 'Cotizacion'}_${quote.folio}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.setHeader('Content-Length', pdfBuffer.length);
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

quoteRouter.post('/', async (req, res, next) => {
  try {
    const parsed = quoteSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }
    const input = parsed.data;

    const client = await prisma.client.findFirst({
      where: scoped(clientScope(req.user!), { id: input.clientId }),
    });
    if (!client) {
      throw new AppError('Cliente no existe o no pertenece a tu usuario', 400);
    }

    const calc = calculateQuote({
      items: input.items.map((i) => ({
        description: i.description,
        detail: i.detail,
        quantity: i.quantity,
        unit: i.unit,
        unitPrice: i.unitPrice,
        discountPercent: i.discountPercent,
        taxPercent: i.taxPercent,
      })),
      discountGlobal: input.discountGlobal,
    });

    const folio = buildFolio(input.type, await currentFolioNumber(input.type, new Date().getFullYear()));

    const quote = await prisma.quote.create({
      data: {
        type: input.type,
        folio,
        status: input.status,
        issueDate: new Date(input.issueDate),
        validUntil: input.validUntil ? new Date(input.validUntil) : null,
        currency: input.currency,
        paymentTerms: input.paymentTerms ?? null,
        clientId: input.clientId,
        subtotal: calc.subtotal,
        discountGlobal: calc.discountGlobal,
        taxBase: calc.taxBase,
        taxTotal: calc.taxTotal,
        total: calc.total,
        notes: input.notes ?? null,
        createdById: req.user!.userId,
        items: {
          create: calc.items.map((it, idx) => ({
            description: it.description,
            detail: it.detail,
            quantity: it.quantity,
            unit: it.unit,
            unitPrice: it.unitPrice,
            discountPercent: it.discountPercent,
            taxPercent: it.taxPercent,
            total: it.total,
            sortOrder: idx,
          })),
        },
      },
      include: quoteInclude,
    });

    await logAudit('quote.create', 'Quote', quote.id, req.user!.userId, { folio });
    res.status(201).json({ success: true, data: serializeQuote(quote) });
  } catch (err) {
    next(err);
  }
});

quoteRouter.put('/:id', async (req, res, next) => {
  try {
    const parsed = quoteSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }
    const input = parsed.data;

    const existing = await prisma.quote.findFirst({
      where: scoped(quoteScope(req.user!), { id: req.params.id }),
    });
    if (!existing) {
      throw new AppError('Cotización no encontrada', 404);
    }

    const calc = calculateQuote({
      items: input.items.map((i) => ({
        description: i.description,
        detail: i.detail,
        quantity: i.quantity,
        unit: i.unit,
        unitPrice: i.unitPrice,
        discountPercent: i.discountPercent,
        taxPercent: i.taxPercent,
      })),
      discountGlobal: input.discountGlobal,
    });

    const quote = await prisma.$transaction([
      prisma.quoteItem.deleteMany({ where: { quoteId: existing.id } }),
      prisma.quote.update({
        where: { id: existing.id },
        data: {
          type: input.type,
          status: input.status,
          issueDate: new Date(input.issueDate),
          validUntil: input.validUntil ? new Date(input.validUntil) : null,
          currency: input.currency,
          paymentTerms: input.paymentTerms ?? null,
          clientId: input.clientId,
          subtotal: calc.subtotal,
          discountGlobal: calc.discountGlobal,
          taxBase: calc.taxBase,
          taxTotal: calc.taxTotal,
          total: calc.total,
          notes: input.notes ?? null,
          items: {
            create: calc.items.map((it, idx) => ({
              description: it.description,
              detail: it.detail,
              quantity: it.quantity,
              unit: it.unit,
              unitPrice: it.unitPrice,
              discountPercent: it.discountPercent,
              taxPercent: it.taxPercent,
              total: it.total,
              sortOrder: idx,
            })),
          },
        },
        include: quoteInclude,
      }),
    ]);

    await logAudit('quote.update', 'Quote', existing.id, req.user!.userId, { folio: quote[1].folio });
    res.json({ success: true, data: serializeQuote(quote[1]) });
  } catch (err) {
    next(err);
  }
});

quoteRouter.patch('/:id/status', async (req, res, next) => {
  try {
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('status inválido', 400);
    }
    const owned = await prisma.quote.findFirst({
      where: scoped(quoteScope(req.user!), { id: req.params.id }),
      select: { id: true },
    });
    if (!owned) {
      throw new AppError('Cotización no encontrada', 404);
    }
    const quote = await prisma.quote.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
      include: quoteInclude,
    });
    await logAudit('quote.status', 'Quote', quote.id, req.user!.userId, { status: parsed.data.status });
    res.json({ success: true, data: serializeQuote(quote) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      next(new AppError('Cotización no encontrada', 404));
      return;
    }
    next(err);
  }
});

quoteRouter.patch('/:id/sync', async (req, res, next) => {
  try {
    const parsed = syncSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('driveFileId/driveUrl inválidos', 400);
    }
    const owned = await prisma.quote.findFirst({
      where: scoped(quoteScope(req.user!), { id: req.params.id }),
      select: { id: true },
    });
    if (!owned) {
      throw new AppError('Cotización no encontrada', 404);
    }
    const quote = await prisma.quote.update({
      where: { id: req.params.id },
      data: {
        driveSynced: true,
        driveFileId: parsed.data.driveFileId ?? undefined,
        driveUrl: parsed.data.driveUrl ?? undefined,
      },
      include: quoteInclude,
    });
    await logAudit('quote.sync', 'Quote', quote.id, req.user!.userId, { driveFileId: quote.driveFileId });
    res.json({ success: true, data: serializeQuote(quote) });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      next(new AppError('Cotización no encontrada', 404));
      return;
    }
    next(err);
  }
});

quoteRouter.post('/:id/enviar', async (req, res, next) => {
  try {
    const parsed = enviarSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('Destinatario inválido: se requiere un email válido', 400);
    }
    const input = parsed.data;

    const quote = await prisma.quote.findFirst({
      where: scoped(quoteScope(req.user!), { OR: [{ id: req.params.id }, { folio: req.params.id }] }),
      include: {
        client: true,
        items: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!quote) {
      throw new AppError('Cotización no encontrada', 404);
    }

    const company = await getCompany();
    const pdfBuffer = await generateQuotePdf(
      {
        type: quote.type,
        folio: quote.folio,
        issueDate: quote.issueDate,
        validUntil: quote.validUntil,
        currency: quote.currency,
        paymentTerms: quote.paymentTerms,
        subtotal: toNumber(quote.subtotal),
        discountGlobal: toNumber(quote.discountGlobal),
        taxBase: toNumber(quote.taxBase),
        taxTotal: toNumber(quote.taxTotal),
        total: toNumber(quote.total),
        notes: quote.notes,
        items: quote.items.map((i) => ({
          description: i.description,
          detail: i.detail,
          quantity: toNumber(i.quantity),
          unit: i.unit,
          unitPrice: toNumber(i.unitPrice),
          discountPercent: toNumber(i.discountPercent),
          total: toNumber(i.total),
        })),
      },
      {
        razonSocial: quote.client.razonSocial,
        rut: quote.client.rut,
        direccionFiscal: quote.client.direccionFiscal,
        contactoPrincipal: quote.client.contactoPrincipal,
        emailFacturacion: quote.client.emailFacturacion,
        telefono: quote.client.telefono,
      },
      company
    );

    const tipo = quote.type === 'FACTURA' ? 'Factura' : 'Cotización';
    const asunto = input.asunto || `${tipo} ${quote.folio} desde ${company?.nombreComercial || company?.razonSocial || 'Rinsytek System'}`;
    const mensaje = input.mensaje || `Estimado/a,\n\nAdjuntamos ${quote.type === 'FACTURA' ? 'la factura' : 'la cotización'} ${quote.folio}. Quedamos atentos a tus comentarios.\n\nSaludos,\nEquipo Comercial`;

    const fileName = `${quote.type === 'FACTURA' ? 'Factura' : 'Cotizacion'}_${quote.folio}.pdf`;
    await emailService.enviar({
      to: input.to,
      subject: asunto,
      text: mensaje,
      attachments: [{ filename: fileName, content: pdfBuffer }],
    });

    const updated = await prisma.quote.update({
      where: { id: quote.id },
      data: { status: 'ENVIADA' },
      include: quoteInclude,
    });

    await logAudit('quote.send', 'Quote', quote.id, req.user!.userId, { to: input.to, folio: quote.folio });
    res.json({ success: true, data: { message: 'Correo enviado correctamente', quote: serializeQuote(updated) } });
  } catch (err) {
    next(err);
  }
});

quoteRouter.delete('/:id', async (req, res, next) => {
  try {
    const owned = await prisma.quote.findFirst({
      where: scoped(quoteScope(req.user!), { id: req.params.id }),
      select: { id: true },
    });
    if (!owned) {
      throw new AppError('Cotización no encontrada', 404);
    }
    await prisma.quote.delete({ where: { id: req.params.id } });
    await logAudit('quote.delete', 'Quote', req.params.id, req.user!.userId);
    res.json({ success: true, message: 'Cotización eliminada' });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      next(new AppError('Cotización no encontrada', 404));
      return;
    }
    next(err);
  }
});

export { quoteRouter };
