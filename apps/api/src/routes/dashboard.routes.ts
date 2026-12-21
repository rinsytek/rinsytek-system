import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { quoteScope, clientScope, scoped } from '../middleware/tenant';

const dashboardRouter = Router();
dashboardRouter.use(authenticate);

function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return typeof value === 'number'
    ? value
    : typeof value === 'object' && value !== null && 'toNumber' in value
      ? (value as { toNumber: () => number }).toNumber()
      : Number(value);
}

dashboardRouter.get('/', async (req, res) => {
  try {
    const now = new Date();
    const yearStart = new Date(now.getFullYear(), 0, 1);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const qScope = quoteScope(req.user!);
    const cScope = clientScope(req.user!);

    const monthQuotes = await prisma.quote.findMany({
      where: scoped(qScope, { issueDate: { gte: monthStart } }),
      select: { total: true },
    });

    const approved = await prisma.quote.count({ where: scoped(qScope, { status: 'APROBADA' }) });
    const sent = await prisma.quote.count({ where: scoped(qScope, { status: 'ENVIADA' }) });

    const pendientes = await prisma.quote.findMany({
      where: scoped(qScope, { status: { in: ['ENVIADA', 'PENDIENTE'] } }),
      select: { total: true },
    });

    const clientesTotales = await prisma.client.count({ where: cScope });
    const clientesActivos = await prisma.client.count({ where: scoped(cScope, { status: 'ACTIVO' }) });

    const facturadosYtd = await prisma.quote.findMany({
      where: scoped(qScope, {
        status: { in: ['FACTURADA', 'PAGADA'] },
        issueDate: { gte: yearStart },
      }),
      select: { total: true },
    });

    const driveSynced = await prisma.quote.count({ where: scoped(qScope, { driveSynced: true }) });
    const driveTotal = await prisma.quote.count({ where: qScope });

    const recent = await prisma.quote.findMany({
      where: qScope,
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { client: { select: { razonSocial: true, rut: true } } },
    });

    const byStatus = await prisma.quote.groupBy({
      by: ['status'],
      where: qScope,
      _count: { _all: true },
    });
    const totalDocs = byStatus.reduce((sum, g) => sum + g._count._all, 0);
    const pipeline = byStatus
      .map((g) => ({
        name: g.status,
        count: g._count._all,
        percentage: totalDocs > 0 ? Math.round((g._count._all / totalDocs) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    const pendingForReminder = await prisma.quote.findMany({
      where: scoped(qScope, { status: { in: ['ENVIADA', 'PENDIENTE'] } }),
      select: { id: true, folio: true, status: true, total: true, validUntil: true, client: { select: { razonSocial: true } } },
    });
    const reminders = pendingForReminder.map((q) => {
      const dueIn = q.validUntil
        ? Math.ceil((new Date(q.validUntil).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
        : 30;
      return {
        id: q.id,
        documentId: q.id,
        clientName: q.client.razonSocial,
        folio: q.folio,
        amount: toNumber(q.total),
        dueIn,
        status: q.status,
        message: q.validUntil ? (dueIn <= 0 ? 'Vencida o por vencer' : `Vence en ${dueIn} días`) : 'Sin vencimiento definido',
      };
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: {
        totalCotizado: monthQuotes.reduce((sum, q) => sum + toNumber(q.total), 0),
        cotizacionesAprobadas: approved,
        tasaCierre: sent > 0 ? (approved / sent) * 100 : 0,
        pendientes: pendientes.length,
        pendientesMonto: pendientes.reduce((sum, q) => sum + toNumber(q.total), 0),
        clientesTotales,
        clientesActivos,
        facturadoYtd: facturadosYtd.reduce((sum, q) => sum + toNumber(q.total), 0),
        driveSynced,
        driveTotal,
        recentDocuments: recent.map((q) => ({
          ...q,
          subtotal: toNumber(q.subtotal),
          discountGlobal: toNumber(q.discountGlobal),
          taxBase: toNumber(q.taxBase),
          taxTotal: toNumber(q.taxTotal),
          total: toNumber(q.total),
        })),
        pipeline,
        reminders,
      },
    });
  } catch (err) {
    console.error('[dashboard] error:', err instanceof Error ? err.message : 'desconocido');
    res.status(500).json({ success: false, error: 'Error interno del servidor' });
  }
});

export { dashboardRouter };
