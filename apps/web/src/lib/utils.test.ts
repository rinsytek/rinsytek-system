import { describe, it, expect } from 'vitest';
import { formatCurrency, formatDate, relativeTime, calculateItemTotal } from './utils';
import { calculateQuoteTotals, round2 } from '@rinsytek_system/shared';

describe('formatCurrency', () => {
  it('formatea pesos chilenos sin decimales', () => {
    expect(formatCurrency(148450000)).toBe('$148.450.000');
  });

  it('formatea monedas con decimales', () => {
    expect(formatCurrency(1234.5, 'USD')).toBe('US$1.234,50');
    expect(formatCurrency(5.25, 'EUR')).toBe('€5,25');
  });

  it('soporta UF con separador de miles', () => {
    expect(formatCurrency(38.12, 'UF')).toBe('UF38,12');
  });
});

describe('formatDate (bug de zona horaria)', () => {
  it('no desplaza un día las fechas YYYY-MM-DD en ninguna zona horaria', () => {
    const out = formatDate('2026-09-08');
    expect(out).toContain('2026');
    expect(out).toContain('sept');
    expect(out).toContain('08');
  });

  it('redondea a cero fechas inválidas sin explotar', () => {
    const out = formatDate('no-es-fecha');
    expect(typeof out).toBe('string');
    expect(out).not.toBe('Invalid Date');
  });
});

describe('relativeTime', () => {
  it('dice Ahora para instantes recientes', () => {
    expect(relativeTime(new Date())).toBe('Ahora');
  });

  it('muestra minutos/horas/días', () => {
    expect(relativeTime(new Date(Date.now() - 5 * 60 * 1000))).toBe('Hace 5 min');
    expect(relativeTime(new Date(Date.now() - 2 * 60 * 60 * 1000))).toBe('Hace 2 h');
    expect(relativeTime(new Date(Date.now() - 3 * 24 * 60 * 60 * 1000))).toBe('Hace 3 d');
  });
});

describe('calculateItemTotal vs quoteMath de shared', () => {
  it('coincide con la fuente única de cálculo', () => {
    const manual = calculateItemTotal(2, 500, 10, 19);
    const shared = calculateQuoteTotals({
      items: [{ quantity: 2, unitPrice: 500, discountPercent: 10, taxPercent: 19 }],
    }).items[0].total;
    expect(round2(manual)).toBe(shared);
    expect(shared).toBe(1071);
  });
});