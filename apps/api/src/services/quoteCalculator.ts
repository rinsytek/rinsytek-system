import { calculateQuoteTotals } from '@rinsytek_system/shared';
import type {
  QuoteCalculationItemInput,
  QuoteCalculationItemOutput,
  QuoteCalculationInput,
  QuoteCalculationOutput,
} from './quoteCalculator.types';

export type {
  QuoteCalculationItemInput,
  QuoteCalculationItemOutput,
  QuoteCalculationInput,
  QuoteCalculationOutput,
} from './quoteCalculator.types';

export function calculateQuote(input: QuoteCalculationInput): QuoteCalculationOutput {
  const result = calculateQuoteTotals({
    items: input.items.map((it) => ({
      description: it.description,
      detail: it.detail,
      quantity: it.quantity,
      unit: it.unit,
      unitPrice: it.unitPrice,
      discountPercent: it.discountPercent,
      taxPercent: it.taxPercent,
    })),
    discountGlobal: input.discountGlobal,
  });

  return {
    items: result.items.map((it) => ({
      description: it.description ?? '',
      detail: it.detail ?? null,
      quantity: it.quantity,
      unit: it.unit,
      unitPrice: it.unitPrice,
      discountPercent: it.discountPercent,
      taxPercent: it.taxPercent,
      total: it.net,
    })),
    subtotal: result.subtotal,
    discountGlobal: result.discountGlobal,
    taxBase: result.taxBase,
    taxTotal: result.taxTotal,
    total: result.total,
  };
}