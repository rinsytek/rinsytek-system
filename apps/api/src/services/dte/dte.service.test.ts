import { describe, expect, it } from 'vitest';
import { buildDte33Payload } from './dte.service';
import type { Dte33PayloadInput } from './types';

const baseInput: Dte33PayloadInput = {
  emisor: {
    rut: '76.123.456-7',
    razonSocial: 'Rinsytek SpA',
    giro: 'Servicios de informática',
    direccion: 'Av. Providencia 1200',
    comuna: 'Providencia',
    actividadEconomica: 726000,
  },
  receptor: {
    rut: '11.222.333-4',
    razonSocial: 'Cliente DEMO Ltda.',
    giro: 'Comercio',
    direccion: 'Calle Uno 456',
    comuna: 'Santiago',
    email: 'billing@cliente.cl',
  },
  issueDate: '2024-11-01',
  paymentTerms: 'Crédito 30 días',
  currency: 'CLP',
  items: [
    {
      description: 'Consultoría Cloud',
      detail: 'Arquitectura de microservicios',
      quantity: 2,
      unit: 'hrs',
      unitPrice: 250000,
      discountPercent: 10,
      total: 450000,
    },
    {
      description: 'Licencia SaaS',
      quantity: 1,
      unit: 'u',
      unitPrice: 400000,
      discountPercent: 0,
      total: 400000,
    },
  ],
  totals: {
    subtotal: 850000,
    discountGlobal: 0,
    taxBase: 850000,
    taxTotal: 161500,
    total: 1011500,
  },
};

describe('buildDte33Payload', () => {
  it('normaliza el RUT sin puntos y con guión', () => {
    const payload = buildDte33Payload(baseInput);
    expect(payload.Encabezado.Emisor.RUTEmisor).toBe('76123456-7');
    expect(payload.Encabezado.Receptor.RUTRecep).toBe('11222333-4');
  });

  it('Construye encabezado tipo DTE 33', () => {
    const payload = buildDte33Payload(baseInput);
    expect(payload.Encabezado.IdDoc.TipoDTE).toBe(33);
    expect(payload.Encabezado.IdDoc.FchEmis).toBe('2024-11-01');
    expect(payload.Encabezado.IdDoc.IndServicio).toBe(1);
    expect(payload.Encabezado.IdDoc.TermPagoGlosa).toBe('Crédito 30 días');
  });

  it('Incluye totales y DesctoGlobal cuando aplica', () => {
    const payload = buildDte33Payload({
      ...baseInput,
      totals: { ...baseInput.totals, discountGlobal: 50000, taxBase: 800000, taxTotal: 152000, total: 952000 },
    });
    expect(payload.Encabezado.Totales).toEqual({
      MontoNeto: 800000,
      DesctoGlobal: 50000,
      IVA: 152000,
      Total: 952000,
    });
  });

  it('Oculta Totales cuando el total es 0', () => {
    const payload = buildDte33Payload({
      ...baseInput,
      totals: { subtotal: 0, discountGlobal: 0, taxBase: 0, taxTotal: 0, total: 0 },
    });
    expect(payload.Encabezado.Totales).toBeUndefined();
  });

  it('Mapea el detalle con precios netos y descuentos', () => {
    const payload = buildDte33Payload(baseInput);
    expect(payload.Detalle).toHaveLength(2);
    expect(payload.Detalle[0]).toMatchObject({
      NmbItem: 'Consultoría Cloud',
      DscItem: 'Arquitectura de microservicios',
      QtyItem: 2,
      PrcItem: 250000,
      DescuentoPct: 10,
      MontoItem: 450000,
    });
    expect(payload.Detalle[1].DescuentoPct).toBeUndefined();
    expect(payload.Detalle[1].MontoItem).toBe(400000);
  });

  it('Omite UnmdItem cuando la unidad es hrs', () => {
    const payload = buildDte33Payload(baseInput);
    expect(payload.Detalle[0].UnmdItem).toBeUndefined();
    expect(payload.Detalle[1].UnmdItem).toBe('u');
  });

  it('Agrega CorreoRecep si existe', () => {
    const payload = buildDte33Payload(baseInput);
    expect(payload.Encabezado.Receptor.CorreoRecep).toBe('billing@cliente.cl');
  });
});