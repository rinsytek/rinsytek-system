import { PrismaClient } from '@prisma/client';
import zlib from 'zlib';
import { generateQuotePdf } from './src/services/pdf.service';
import { getCompany } from './src/services/company.service';

const prisma = new PrismaClient();

function toNumber(value: unknown): number {
  if (value === null || value === undefined) return 0;
  return typeof value === 'number'
    ? value
    : typeof value === 'object' && value !== null && 'toNumber' in value
      ? (value as { toNumber: () => number }).toNumber()
      : Number(value);
}

async function analyze(buffer: Buffer, name: string) {
  const raw = buffer.toString('latin1');

  const decodeds: string[] = [];
  const re = /stream\r?\n([\s\S]*?)\r?\n?endstream/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    const data = Buffer.from(m[1], 'latin1');
    try {
      decodeds.push(zlib.inflateSync(data).toString('utf8'));
    } catch {
      try {
        decodeds.push(zlib.inflateSync(data).toString('hex'));
      } catch {
        /* no inflatable */
      }
    }
  }

  const joined = decodeds.join('\n');
  const hexSeq = (s: string) =>
    Array.from(s)
      .map((ch) => ch.charCodeAt(0).toString(16).padStart(4, '0'))
      .join('');

  const checks = {
    'mojibake texto Descripci redos': joined.includes(hexSeq('DescripciÃ³n')),
    'mojibake hex(00C300B3)': joined.includes('00c300b3') || joined.includes('00C300B3'),
    'texto hex(Descripci).': joined.includes('004400650073006300720069007000630069'),
    'texto hex(Descripción)': joined.includes(hexSeq('Descripción')),
    'texto hex(ó 00F3)': joined.includes('00f3'),
    'texto Cotizacion hex': joined.includes(hexSeq('COTIZACIÓN')),
    'texto Descripcion utf8': joined.includes('Descripción'),
    'ascii Descripci': joined.includes('Descripci'),
  };
  console.log(`[${name}] streams=${decodeds.length} inflables`);
  for (const [k, v] of Object.entries(checks)) console.log('  -', k, '=>', v);

  const ctx = (joined.match(/.{0,20}Descripci.{0,20}/g) || [])
    .slice(0, 3)
    .map((s) => JSON.stringify(s));
  console.log('  contextos Descripci:', ctx.length ? ctx.join(' | ') : '(ninguno)');
  const ctx2 = (joined.match(/0044.{0,200}?/g) || []).slice(0, 2).map((s) => s.slice(0, 120));
  console.log('  contexto hex arranca 0044:', ctx2.length ? ctx2.join(' | ') : '(ninguno)');
}

async function main() {
  const company = await getCompany();
  const q = await prisma.quote.findUnique({
    where: { folio: 'COT-2024-089' },
    include: { client: true, items: { orderBy: { sortOrder: 'asc' } } },
  });
  if (!q) throw new Error('no hay COT-2024-089');

  const pdfBuffer = await generateQuotePdf(
    {
      type: q.type,
      folio: q.folio,
      issueDate: q.issueDate,
      validUntil: q.validUntil,
      currency: q.currency,
      paymentTerms: q.paymentTerms,
      subtotal: toNumber(q.subtotal),
      discountGlobal: toNumber(q.discountGlobal),
      taxBase: toNumber(q.taxBase),
      taxTotal: toNumber(q.taxTotal),
      total: toNumber(q.total),
      notes: q.notes,
      items: q.items.map((i) => ({
        description: i.description,
        quantity: toNumber(i.quantity),
        unit: i.unit,
        unitPrice: toNumber(i.unitPrice),
        discountPercent: toNumber(i.discountPercent),
        total: toNumber(i.total),
      })),
    },
    {
      razonSocial: q.client.razonSocial,
      rut: q.client.rut,
      direccionFiscal: q.client.direccionFiscal,
      contactoPrincipal: q.client.contactoPrincipal,
      emailFacturacion: q.client.emailFacturacion,
      telefono: q.client.telefono,
    },
    company
  );

  await analyze(pdfBuffer, 'PDF generado localmente (codigo actual)');
}

main()
  .catch((e) => console.error('ERR:', (e as Error).message))
  .finally(() => prisma.$disconnect());