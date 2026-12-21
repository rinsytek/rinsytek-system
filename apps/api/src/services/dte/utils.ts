export function rutDigits(rut: string): string {
  return rut.replace(/[^0-9kK]/g, '').replace(/[kK]$/, (m) => m.toLowerCase());
}

export function rutDigitsOnly(rut: string): number {
  const d = rutDigits(rut);
  const body = d.slice(0, -1);
  return Number(body);
}

export function normalizeRut(rut: string): string {
  const d = rutDigits(rut);
  if (d.length < 2) return d;
  return `${d.slice(0, -1)}-${d.slice(-1)}`;
}

export function formatDateIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}