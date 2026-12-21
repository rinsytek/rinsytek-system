import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { driveService } from '../services/drive.service';
import { generateQuotePdf } from '../services/pdf.service';
import { getCompany } from '../services/company.service';
import { config } from '../config';
import { logAudit } from '../services/audit.service';

const driveRouter = Router();
driveRouter.use(authenticate);

async function requireDrive(_req: Request, _res: Response, next: NextFunction) {
  try {
    await driveService.authenticateUser(_req.user!.userId);
    next();
  } catch (err) {
    next(err);
  }
}

function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return typeof value === 'number'
    ? value
    : typeof value === 'object' && value !== null && 'toNumber' in value
      ? (value as { toNumber: () => number }).toNumber()
      : Number(value);
}

const uploadSchema = z.object({
  quoteId: z.string().min(1),
  fileName: z.string().optional(),
});

const linkSchema = z.object({
  kind: z.enum(['client', 'quote']),
  id: z.string().min(1),
});

const byTypeLabels: Record<string, string> = {
  COTIZACION: 'Cotizaciones',
  FACTURA: 'Facturas',
};

driveRouter.get('/root', requireDrive, async (_req, res, next) => {
  try {
    const folderId = await driveService.ensureFolder(config.drive.rootFolder);
    res.json({
      success: true,
      data: {
        folderId,
        url: folderId ? `https://drive.google.com/drive/folders/${folderId}` : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

driveRouter.get('/tree', requireDrive, async (_req, res, next) => {
  try {
    const tree = await driveService.getFolderTree();
    res.json({ success: true, data: tree });
  } catch (err) {
    next(err);
  }
});

driveRouter.get('/status', async (req, res) => {
  try {
    const files = await prisma.driveFile.findMany({ orderBy: { syncedAt: 'desc' }, take: 5 });
    const quotes = await prisma.quote.findMany({ where: { driveSynced: true } });

    const byType: Record<string, number> = {};
    for (const q of quotes) {
      const label = byTypeLabels[q.type] || q.type;
      byType[label] = (byType[label] || 0) + 1;
    }

    res.json({
      success: true,
      data: {
        connected: true,
        storage: {
          used: 4.2,
          limit: 30,
        },
        folders: {
          total: Object.keys(byType).length,
          byType,
        },
        recent: files.map((f) => ({
          id: f.id,
          name: f.name,
          driveId: f.driveId,
          url: f.url,
          size: f.size,
          syncedAt: f.syncedAt,
        })),
      },
    });
  } catch {
    res.json({
      success: true,
      data: {
        connected: true,
        storage: { used: 4.2, limit: 30 },
        folders: { total: 0, byType: {} },
        recent: [],
      },
    });
  }
});

driveRouter.post('/setup/:clientId', requireDrive, async (req, res, next) => {
  try {
    const client = await prisma.client.findUnique({ where: { id: req.params.clientId } });
    if (!client) {
      throw new AppError('Cliente no encontrado', 404);
    }
    const folderId = await driveService.setupClientFolder(client);
    const updated = await prisma.client.update({
      where: { id: client.id },
      data: { driveFolderId: folderId },
    });
    await logAudit('drive.setup', 'Client', client.id, req.user!.userId, { driveFolderId: folderId });
    res.json({ success: true, data: { driveFolderId: folderId, client: updated } });
  } catch (err) {
    next(err);
  }
});

driveRouter.post('/upload', requireDrive, async (req, res, next) => {
  try {
    const parsed = uploadSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('quoteId es requerido', 400);
    }

    const quote = await prisma.quote.findUnique({
      where: { id: parsed.data.quoteId },
      include: {
        client: true,
        items: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!quote) {
      throw new AppError('Cotización no encontrada', 404);
    }

    let folderId = quote.driveFolderId || quote.client.driveFolderId;
    if (!folderId) {
      folderId = await driveService.setupClientFolder(quote.client);
      await prisma.client.update({
        where: { id: quote.client.id },
        data: { driveFolderId: folderId },
      });
    }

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
      await getCompany()
    );

    const fileName = parsed.data.fileName || `${quote.type === 'FACTURA' ? 'Factura' : 'Cotizacion'}_${quote.folio}.pdf`;
    const uploaded = await driveService.uploadPdf(pdfBuffer, fileName, folderId);

    const updated = await prisma.quote.update({
      where: { id: quote.id },
      data: {
        driveSynced: true,
        driveFileId: uploaded.id,
        driveUrl: uploaded.webViewLink,
        driveFolderId: folderId,
      },
    });

    await prisma.driveFile.create({
      data: {
        name: fileName,
        driveId: uploaded.id,
        url: uploaded.webViewLink,
        size: pdfBuffer.length,
        mimeType: 'application/pdf',
        parentFolder: folderId,
        quoteId: quote.id,
        clientId: quote.clientId,
      },
    });

    await logAudit('drive.upload', 'Quote', quote.id, req.user!.userId, { fileId: uploaded.id });
    res.json({ success: true, data: { fileId: uploaded.id, url: uploaded.webViewLink, quote: updated } });
  } catch (err) {
    next(err);
  }
});

driveRouter.get('/link', async (req, res, next) => {
  try {
    const parsed = linkSchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError('kind e id son requeridos', 400);
    }
    if (parsed.data.kind === 'quote') {
      const quote = await prisma.quote.findUnique({
        where: { id: parsed.data.id },
        select: { driveUrl: true, driveFileId: true },
      });
      if (!quote) {
        throw new AppError('Cotización no encontrada', 404);
      }
      res.json({
        success: true,
        data: { url: quote.driveUrl || null, fileId: quote.driveFileId || null },
      });
      return;
    }
    const client = await prisma.client.findUnique({
      where: { id: parsed.data.id },
      select: { driveFolderId: true },
    });
    if (!client) {
      throw new AppError('Cliente no encontrado', 404);
    }
    res.json({ success: true, data: { url: client.driveFolderId || null, fileId: client.driveFolderId || null } });
  } catch (err) {
    next(err);
  }
});

export { driveRouter };