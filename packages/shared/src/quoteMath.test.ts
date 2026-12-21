import { describe, it, expect } from 'vitest';
import { calculateQuoteTotals, round2 } from './quoteMath';
import type { QuoteMathInput } from './quoteMath';

function makeInput(overrides: Partial<QuoteMathInput> = {}): QuoteMathInput {
  return {
    items: [
      { quantity: 1, unitPrice: 100, discountPercent: 0, taxPercent: 19 },
    ],
    discountGlobal: 0,
    ...overrides,
  };
}

describe('calculateQuoteTotals', () => {
  it('calcula totales simples con IVA', () => {
    const r = calculateQuoteTotals(makeInput());
    expect(r.subtotal).toBe(100);
    expect(r.taxBase).toBe(100);
    expect(r.weightedTaxRate).toBe(19);
    expect(r.taxTotal).toBe(19);
    expect(r.total).toBe(119);
    expect(r.items[0].net).toBe(100);
    expect(r.items[0].total).toBe(119);
  });

  it('aplica descuento por línea antes de impuestos', () => {
    const r = calculateQuoteTotals(
      makeInput({ items: [{ quantity: 2, unitPrice: 500, discountPercent: 10, taxPercent: 19 }] })
    );
    expect(r.subtotal).toBe(900);
    expect(r.items[0].net).toBe(900);
    expect(r.items[0].total).toBe(1071);
    expect(r.taxTotal).toBe(171);
    expect(r.total).toBe(1071);
  });

  it('global discount: IVA se calcula sobre la base descontada (regresión)', () => {
    const r = calculateQuoteTotals(makeInput({ discountGlobal: 20 }));
    expect(r.subtotal).toBe(100);
    expect(r.taxBase).toBe(80);
    expect(r.taxTotal).toBeCloseTo(15.2);
    expect(r.total).toBeCloseTo(95.2);
  });

  it('nunca admite descuento global negativo', () => {
    const r = calculateQuoteTotals(makeInput({ discountGlobal: -50 }));
    expect(r.discountGlobal).toBe(0);
    expect(r.total).toBe(119);
  });

  it('si el descuento global supera el subtotal, totales quedan en cero', () => {
    const r = calculateQuoteTotals(makeInput({ discountGlobal: 150 }));
    expect(r.taxBase).toBe(0);
    expect(r.taxTotal).toBe(0);
    expect(r.total).toBe(0);
  });

  it('tasa de IVA ponderada con tasas mixtas entre líneas', () => {
    const r = calculateQuoteTotals({
      items: [
        { quantity: 1, unitPrice: 500, discountPercent: 0, taxPercent: 19 },
        { quantity: 1, unitPrice: 500, discountPercent: 0, taxPercent: 0 },
      ],
      discountGlobal: 0,
    });
    expect(r.subtotal).toBe(1000);
    expect(r.weightedTaxRate).toBeCloseTo(9.5);
    expect(r.taxTotal).toBeCloseTo(95);
    expect(r.total).toBeCloseTo(1095);
  });

  it('lista vacía devuelve ceros sin explotar', () => {
    const r = calculateQuoteTotals({ items: [], discountGlobal: 0 });
    expect(r.subtotal).toBe(0);
    expect(r.taxBase).toBe(0);
    expect(r.taxTotal).toBe(0);
    expect(r.total).toBe(0);
  });

  it('soporta cantidades con decimales y unidad por defecto hrs', () => {
    const r = calculateQuoteTotals(
      makeInput({ items: [{ quantity: 0.5, unitPrice: 100, discountPercent: 0, taxPercent: 19 }] })
    );
    expect(r.subtotal).toBe(50);
    expect(r.taxTotal).toBe(9.5);
    expect(r.total).toBe(59.5);
    expect(r.items[0].unit).toBe('hrs');
  });

  it('round2 evita errores de punto flotante', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(round2(1.005)).toBe(1.01);
  });
});