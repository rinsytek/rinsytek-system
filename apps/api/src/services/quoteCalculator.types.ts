export interface QuoteCalculationItemInput {
  description: string;
  detail?: string | null;
  quantity: number;
  unit?: string;
  unitPrice: number;
  discountPercent?: number;
  taxPercent?: number;
}

export interface QuoteCalculationItemOutput {
  description: string;
  detail?: string | null;
  quantity: number;
  unit: string;
  unitPrice: number;
  discountPercent: number;
  taxPercent: number;
  total: number;
}

export interface QuoteCalculationInput {
  items: QuoteCalculationItemInput[];
  discountGlobal?: number;
}

export interface QuoteCalculationOutput {
  items: QuoteCalculationItemOutput[];
  subtotal: number;
  discountGlobal: number;
  taxBase: number;
  taxTotal: number;
  total: number;
}