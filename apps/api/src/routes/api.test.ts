import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { signToken } from '../middleware/auth';
import app from '../server';

const mocks = vi.hoisted(() => ({
  client: {
    findUnique: vi.fn(),
    count: vi.fn(),
    findMany: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  quote: {
    count: vi.fn(),
    findMany: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    groupBy: vi.fn(),
  },
  quoteItem: {
    deleteMany: vi.fn(),
  },
  driveFile: {
    findMany: vi.fn(),
    create: vi.fn(),
  },
  auditLog: {
    create: vi.fn(),
  },
}));

vi.mock('../lib/prisma', () => ({ prisma: mocks }));

const token = signToken({
  userId: 'u1',
  email: 'admin@rinsytek.cl',
  name: 'Admin',
  role: 'ADMIN',
});

const validPayload = {
  type: 'COTIZACION',
  clientId: 'c1',
  status: 'BORRADOR',
  issueDate: '2026-09-08',
  validUntil: null,
  currency: 'CLP',
  paymentTerms: null,
  items: [
    { description: 'Servicio de consultoría', quantity: 1, unitPrice: 100, discountPercent: 0, taxPercent: 19 },
  ],
  discountGlobal: 20,
  notes: null,
};

describe('API Health', () => {
  it('GET /api/health responde ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.status).toBe('ok');
  });
});

describe('Autenticación', () => {
  it('rechaza rutas protegidas sin token', async () => {
    const res = await request(app).get('/api/quotes');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rechaza tokens inválidos', async () => {
    const res = await request(app).get('/api/quotes').set('Authorization', 'Bearer token-inexistente');
    expect(res.status).toBe(401);
  });

  it('acepta token válido', async () => {
    mocks.quote.count.mockResolvedValue(0);
    mocks.quote.findMany.mockResolvedValue([]);
    const res = await request(app).get('/api/quotes').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([]);
  });
});

describe('POST /api/quotes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.client.findUnique.mockResolvedValue({ id: 'c1', razonSocial: 'ACME SpA' });
    mocks.quote.findFirst.mockResolvedValue(null);
    mocks.auditLog.create.mockResolvedValue({});
    mocks.quote.create.mockImplementation(async (args: { data: any }) => ({
      id: 'q1',
      folio: 'COT-2026-001',
      type: args.data.type,
      status: args.data.status,
      issueDate: args.data.issueDate,
      validUntil: args.data.validUntil ?? null,
      currency: args.data.currency,
      paymentTerms: args.data.paymentTerms ?? null,
      clientId: args.data.clientId,
      subtotal: args.data.subtotal,
      discountGlobal: args.data.discountGlobal,
      taxBase: args.data.taxBase,
      taxTotal: args.data.taxTotal,
      total: args.data.total,
      notes: args.data.notes ?? null,
      driveSynced: false,
      items: args.data.items.create.map((it: any) => ({ ...it })),
    }));
  });

  it('rechaza payload inválido (items vacíos)', async () => {
    const res = await request(app)
      .post('/api/quotes')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validPayload, items: [] });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('rechaza fecha de emisión malformada', async () => {
    const res = await request(app)
      .post('/api/quotes')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validPayload, issueDate: 'no-es-fecha' });
    expect(res.status).toBe(400);
  });

  it('rechaza cliente inexistente', async () => {
    mocks.client.findUnique.mockResolvedValue(null);
    const res = await request(app)
      .post('/api/quotes')
      .set('Authorization', `Bearer ${token}`)
      .send(validPayload);
    expect(res.status).toBe(400);
  });

  it('crea la cotización con totales corregidos (IVA sobre base descontada)', async () => {
    const res = await request(app)
      .post('/api/quotes')
      .set('Authorization', `Bearer ${token}`)
      .send(validPayload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);

    const data = res.body.data;
    expect(data.folio).toMatch(/^COT-\d{4}-001$/);
    expect(data.subtotal).toBe(100);
    expect(data.taxBase).toBe(80);
    expect(data.taxTotal).toBeCloseTo(15.2);
    expect(data.total).toBeCloseTo(95.2);

    expect(mocks.auditLog.create).toHaveBeenCalledTimes(1);
    expect(mocks.quote.create).toHaveBeenCalledTimes(1);
  });

  it('serializa los totales como números', async () => {
    const res = await request(app)
      .post('/api/quotes')
      .set('Authorization', `Bearer ${token}`)
      .send(validPayload);
    const { total, taxTotal } = res.body.data;
    expect(typeof total).toBe('number');
    expect(typeof taxTotal).toBe('number');
  });
});

describe('DELETE /api/clients/:id', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('bloquea eliminar un cliente con documentos asociados', async () => {
    mocks.quote.count.mockResolvedValue(3);
    const res = await request(app).delete('/api/clients/c1').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(mocks.client.delete).not.toHaveBeenCalled();
  });

  it('elimina un cliente sin documentos', async () => {
    mocks.quote.count.mockResolvedValue(0);
    mocks.client.delete.mockResolvedValue({ id: 'c1' });
    const res = await request(app).delete('/api/clients/c1').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(mocks.client.delete).toHaveBeenCalledWith({ where: { id: 'c1' } });
  });
});