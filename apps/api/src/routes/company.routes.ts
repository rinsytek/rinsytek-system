import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { getCompany, upsertCompany } from '../services/company.service';
import { logAudit } from '../services/audit.service';

const companyRouter = Router();
companyRouter.use(authenticate);

const updateSchema = z.object({
  razonSocial: z.string().max(200).optional(),
  nombreComercial: z.string().max(120).optional(),
  rut: z.string().max(20).optional(),
  giro: z.string().max(200).optional(),
  direccion: z.string().max(300).optional(),
  comuna: z.string().max(120).optional(),
  telefono: z.string().max(40).optional(),
  email: z.string().email().optional().or(z.literal('')),
  actividadEconomica: z.number().int().nonnegative().optional(),
});

companyRouter.get('/', async (_req, res, next) => {
  try {
    const company = await getCompany();
    res.json({ success: true, data: company });
  } catch (err) {
    next(err);
  }
});

companyRouter.put('/', async (req, res, next) => {
  try {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(parsed.error.errors.map((e) => e.message).join(', '), 400);
    }
    const company = await upsertCompany(parsed.data);
    await logAudit('company.update', 'Company', company.id, req.user!.userId, {
      razonSocial: company.razonSocial,
    });
    res.json({ success: true, data: company });
  } catch (err) {
    next(err);
  }
});

export { companyRouter };