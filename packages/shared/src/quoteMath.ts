export interface QuoteMathItemInput {
  description?: string;
  detail?: string | null;
  quantity: number;
  unit?: string;
  unitPrice: number;
  discountPercent?: number;
  taxPercent?: number;
}

export interface QuoteMathItemOutput {
  description?: string;
  detail?: string | null;
  quantity: number;
  unit: string;
  unitPrice: number;
  discountPercent: number;
  taxPercent: number;
  net: number;
  total: number;
}

export interface QuoteMathInput {
  items: QuoteMathItemInput[];
  discountGlobal?: number;
}

export interface QuoteMathOutput {
  items: QuoteMathItemOutput[];
  subtotal: number;
  discountGlobal: number;
  taxBase: number;
  weightedTaxRate: number;
  taxTotal: number;
  total: number;
}

export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

export function calculateQuoteTotals(input: QuoteMathInput): QuoteMathOutput {
  const discountGlobal = round2(Math.max(0, Number(input.discountGlobal) || 0));

  const items = input.items.map((it) => {
    const quantity = Number(it.quantity) || 0;
    const unitPrice = Number(it.unitPrice) || 0;
    const discountPercent = Number(it.discountPercent) || 0;
    const taxPercent = Number(it.taxPercent) || 0;
    const unit = it.unit && it.unit.length > 0 ? it.unit : 'hrs';

    const discountFactor = Math.max(0, Math.min(100, discountPercent)) / 100;
    const net = round2(quantity * unitPrice * (1 - discountFactor));
    const tax = round2(net * (taxPercent / 100));
    const total = round2(net + tax);

    return {
      description: it.description,
      detail: it.detail ?? null,
      quantity,
      unit,
      unitPrice,
      discountPercent,
      taxPercent,
      net,
      total,
    };
  });

  const subtotal = round2(items.reduce((sum, it) => sum + it.net, 0));
  const taxBase = round2(Math.max(0, subtotal - discountGlobal));

  const taxWeighted = subtotal > 0 ? items.reduce((sum, it) => sum + it.net * it.taxPercent, 0) : 0;
  const weightedTaxRate = subtotal > 0 ? taxWeighted / subtotal : 0;

  const taxTotal = round2(taxBase * (weightedTaxRate / 100));
  const total = round2(taxBase + taxTotal);

  return { items, subtotal, discountGlobal, taxBase, weightedTaxRate, taxTotal, total };
}