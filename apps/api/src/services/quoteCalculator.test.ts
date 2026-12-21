import { describe, it, expect } from 'vitest';
import { calculateQuote } from './quoteCalculator';

describe('calculateQuote (API)', () => {
  const item = {
    description: 'Servicio',
    quantity: 1,
    unitPrice: 100,
    discountPercent: 0,
    taxPercent: 19,
  };

  it('calcula totales correctos sin descuento global', () => {
    const r = calculateQuote({ items: [item] });
    expect(r.subtotal).toBe(100);
    expect(r.taxBase).toBe(100);
    expect(r.taxTotal).toBe(19);
    expect(r.total).toBe(119);
    expect(r.items[0].total).toBe(100);
  });

  it('regresión: IVA sobre base con descuento global', () => {
    const r = calculateQuote({ items: [item], discountGlobal: 20 });
    expect(r.subtotal).toBe(100);
    expect(r.taxBase).toBe(80);
    expect(r.taxTotal).toBeCloseTo(15.2);
    expect(r.total).toBeCloseTo(95.2);
  });

  it('mantiene compatibilidad de forma de salida con las rutas', () => {
    const r = calculateQuote({ items: [item], discountGlobal: 10 });
    expect(r).toHaveProperty('subtotal');
    expect(r).toHaveProperty('discountGlobal');
    expect(r).toHaveProperty('taxBase');
    expect(r).toHaveProperty('taxTotal');
    expect(r).toHaveProperty('total');
    expect(r.items[0]).toHaveProperty('total');
    expect(typeof r.items[0].total).toBe('number');
  });
});