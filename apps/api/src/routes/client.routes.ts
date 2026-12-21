import { Router } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { clientScope, scoped } from '../middleware/tenant';
import { AppError } from '../middleware/errorHandler';
import { logAudit } from '../services/audit.service';

const clientRouter = Router();
clientRouter.use(authenticate);

const clientSchema = z.object({
  razonSocial: z.string().min(1),
  rut: z.string().min(1),
  giro: z.string().optional().nullable(),
  direccionFiscal: z.string().optional().nullable(),
  contactoPrincipal: z.string().optional().nullable(),
  telefono: z.string().optional().nullable(),
  emailFacturacion: z.string().email().optional().nullable(),
  status: z.enum(['ACTIVO', 'PROSPECTO', 'NEGOCIACION', 'INACTIVO']).optional().default('ACTIVO'),
});

const statusSchema = z.object({
  status: z.enum(['ACTIVO', 'PROSPECTO', 'NEGOCIACION', 'INACTIVO']),
});

const driveSchema = z.object({
  driveFolderId: z.string().min(1),
});

function serializeClient(client: any): any {
  return client;
}

clientRouter.get('/', async (req, res, next) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(String(req.query.pageSize || '20'), 10) || 20));

    const where: Prisma.ClientWhereInput = {};
    if (status) where.status = status as Prisma.EnumClientStatusFilter['equals'];
    if (search) {
      where.OR = [
        { razonSocial: { contains: search, mode: 'insensitive' } },
        { rut: { contains: search, mode: 'insensitive' } },
        { emailFacturacion: { contains: search, mode: 'insensitive' } },
      ];
    }

    const scopedWhere = scoped(clientScope(req.user!), where);
    const [total, rows] = await Promise.all([
      prisma.client.count({ where: scopedWhere }),
      prisma.client.findMany({
        where: scopedWhere,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      success: true,
      data: {
        items: rows.map(serializeClient),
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

clientRouter.get('/:id', async (req, res, next) => {
  try {
    const client = await prisma.client.findFirst({
      where: scoped(clientScope(req.user!), { id: req.params.id }),
      include: {
        documents: {
          select: {
            id: true,
            type: true,
            folio: true,
            status: true,
            issueDate: true,
            total: true,
            currency: true,
            driveSynced: true,
            _count: { select: { items: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
      },
    });
    if (!client) {
      throw new AppError('Cliente no encontrado', 404);
    }
    const data = {
      ...client,
      documents: client.documents.map((d) => ({ ...d, total: Number(d.total) })),
    };
    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

clientRouter.post('/', async (req, res, next) => {
  try {
    const parsed = clientSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }
    const input = parsed.data;
    const client = await prisma.client.create({
      data: {
        ...input,
        userId: req.user!.userId,
        createdBy: req.user!.email,
      },
    });
    await logAudit('client.create', 'Client', client.id, req.user!.userId, { rut: client.rut });
    res.status(201).json({ success: true, data: client });
  } catch (err) {
    next(err);
  }
});

clientRouter.put('/:id', async (req, res, next) => {
  try {
    const parsed = clientSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }
    const existing = await prisma.client.findFirst({
      where: scoped(clientScope(req.user!), { id: req.params.id }),
    });
    if (!existing) {
      throw new AppError('Cliente no encontrado', 404);
    }
    const client = await prisma.client.update({
      where: { id: existing.id },
      data: parsed.data,
    });
    await logAudit('client.update', 'Client', client.id, req.user!.userId);
    res.json({ success: true, data: client });
  } catch (err) {
    next(err);
  }
});

clientRouter.patch('/:id/status', async (req, res, next) => {
  try {
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('status inválido', 400);
    }
    const owned = await prisma.client.findFirst({
      where: scoped(clientScope(req.user!), { id: req.params.id }),
      select: { id: true },
    });
    if (!owned) {
      throw new AppError('Cliente no encontrado', 404);
    }
    const client = await prisma.client.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status },
    });
    await logAudit('client.status', 'Client', client.id, req.user!.userId, { status: parsed.data.status });
    res.json({ success: true, data: client });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      next(new AppError('Cliente no encontrado', 404));
      return;
    }
    next(err);
  }
});

clientRouter.patch('/:id/drive', async (req, res, next) => {
  try {
    const parsed = driveSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError('driveFolderId es requerido', 400);
    }
    const owned = await prisma.client.findFirst({
      where: scoped(clientScope(req.user!), { id: req.params.id }),
      select: { id: true },
    });
    if (!owned) {
      throw new AppError('Cliente no encontrado', 404);
    }
    const client = await prisma.client.update({
      where: { id: req.params.id },
      data: { driveFolderId: parsed.data.driveFolderId },
    });
    await logAudit('client.drive', 'Client', client.id, req.user!.userId, { driveFolderId: parsed.data.driveFolderId });
    res.json({ success: true, data: client });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      next(new AppError('Cliente no encontrado', 404));
      return;
    }
    next(err);
  }
});

clientRouter.delete('/:id', async (req, res, next) => {
  try {
    const owned = await prisma.client.findFirst({
      where: scoped(clientScope(req.user!), { id: req.params.id }),
      select: { id: true },
    });
    if (!owned) {
      throw new AppError('Cliente no encontrado', 404);
    }
    const docCount = await prisma.quote.count({ where: { clientId: req.params.id } });
    if (docCount > 0) {
      throw new AppError(
        `No se puede eliminar el cliente: tiene ${docCount} documento(s) asociado(s). Elimínalos o inactívalo primero.`,
        409
      );
    }
    await prisma.client.delete({ where: { id: req.params.id } });
    await logAudit('client.delete', 'Client', req.params.id, req.user!.userId);
    res.json({ success: true, message: 'Cliente eliminado' });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
      next(new AppError('Cliente no encontrado', 404));
      return;
    }
    next(err);
  }
});

export { clientRouter };