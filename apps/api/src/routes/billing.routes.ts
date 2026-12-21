import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { authenticate } from '../middleware/auth';
import { consultarEstadoSii, emitFacturaFromQuote } from '../services/dte/dte.service';
import { logAudit } from '../services/audit.service';

const billingRouter = Router();
billingRouter.use(authenticate);

billingRouter.post('/factura/:quoteId/emitir', async (req, res, next) => {
  try {
    const result = await emitFacturaFromQuote(req.params.quoteId, req.user!.userId);
    await logAudit('dte.emitir', 'Quote', req.params.quoteId, req.user!.userId, {
      folio: result.folio,
      trackId: result.trackId,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

billingRouter.get('/dtes', async (req, res, next) => {
  try {
    const rows = await prisma.dteRecord.findMany({
      include: { quote: { select: { folio: true, type: true, currency: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: rows.map((r) => ({ ...r, montoTotal: Number(r.montoTotal) })) });
  } catch (err) {
    next(err);
  }
});

billingRouter.post('/dtes/:id/estado', async (req, res, next) => {
  try {
    const updated = await consultarEstadoSii(req.params.id);
    res.json({ success: true, data: { ...updated, montoTotal: Number(updated.montoTotal) } });
  } catch (err) {
    next(err);
  }
});

export { billingRouter };