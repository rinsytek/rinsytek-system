import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

interface PdfItem {
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  discountPercent: number;
  total: number;
}

interface PdfQuote {
  type: string;
  folio: string;
  issueDate: Date | string;
  validUntil?: Date | string | null;
  currency: string;
  paymentTerms?: string | null;
  subtotal: number;
  discountGlobal: number;
  taxBase: number;
  taxTotal: number;
  total: number;
  notes?: string | null;
  items: PdfItem[];
}

interface PdfClient {
  razonSocial: string;
  rut: string;
  direccionFiscal?: string | null;
  contactoPrincipal?: string | null;
  emailFacturacion?: string | null;
  telefono?: string | null;
}

interface PdfCompany {
  razonSocial?: string | null;
  nombreComercial?: string | null;
  rut?: string | null;
  giro?: string | null;
  direccion?: string | null;
  comuna?: string | null;
  telefono?: string | null;
  email?: string | null;
}

function fmtMoney(value: number, currency: string): string {
  const symbol =
    {
      CLP: '$',
      USD: 'US$',
      EUR: '€',
      UF: 'UF',
    }[currency] || '$';
  const numeric = new Intl.NumberFormat('es-CL', {
    minimumFractionDigits: currency === 'UF' ? 4 : 0,
    maximumFractionDigits: currency === 'UF' ? 4 : 2,
  }).format(value);
  return `${symbol} ${numeric}`;
}

const fmtDate = (d?: Date | string | null): string =>
  d ? new Date(d).toLocaleDateString('es-CL') : '—';

const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100;

const LOGO = ((): Buffer | null => {
  try {
    const logoPath = path.resolve(__dirname, '../../assets/logo.png');
    return fs.existsSync(logoPath) ? fs.readFileSync(logoPath) : null;
  } catch {
    return null;
  }
})();

const FONT_REGULAR: Buffer | null = (() => {
  try {
    const p = path.resolve(__dirname, '../../assets/arial.ttf');
    return fs.existsSync(p) ? fs.readFileSync(p) : null;
  } catch {
    return null;
  }
})();

const FONT_BOLD: Buffer | null = (() => {
  try {
    const p = path.resolve(__dirname, '../../assets/arialbd.ttf');
    return fs.existsSync(p) ? fs.readFileSync(p) : null;
  } catch {
    return null;
  }
})();

const REN = 'FontRegular';
const RB = 'FontBold';

export function generateQuotePdf(
  quote: PdfQuote,
  client: PdfClient,
  company?: PdfCompany | null
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 44 });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    if (FONT_REGULAR && FONT_BOLD) {
      doc.registerFont(REN, FONT_REGULAR);
      doc.registerFont(RB, FONT_BOLD);
    }

    const M = doc.page.margins.left;
    const W = doc.page.width - M * 2;
    const right = M + W;
    const pageLimitY = doc.page.height - 74;

    const NAVY = '#1e3a8a';
    const INK = '#111827';
    const GRAY = '#475569';
    const MUTED = '#64748b';
    const LINE = '#e2e8f0';
    const ZEBRA = '#f8fafc';

    const setFont = (name: string, size: number, color: string) => {
      doc.font(name).fontSize(size).fillColor(color);
    };

    // ---------- Encabezado ----------
    doc.rect(0, 0, doc.page.width, 6).fill(NAVY);

    const brandName = company?.nombreComercial || company?.razonSocial || 'Rinsytek System';
    const brandLines = buildBrandLines(company);

    const brandY = 42;
    const brandLineH = 13;
    const brandLineCount = Math.min(brandLines.length, 6);

    // El asset assets/logo.png tiene margen transparente superior/inferior
    // (~7.6% / ~10.1% del alto). Se compensa para que el contenido visible del
    // logo mida lo mismo que el bloque de datos de la empresa (nombre + líneas).
    const LOGO_PAD_TOP = 0.0759;
    const LOGO_PAD_BOTTOM = 0.101;
    const LOGO_LEFT = M;
    const brandVisibleTop = brandY;
    const brandVisibleH = brandY + 27 + (brandLineCount - 1) * brandLineH + 10 - brandVisibleTop;
    const LOGO_HEIGHT = Math.max(52, brandVisibleH / (1 - LOGO_PAD_TOP - LOGO_PAD_BOTTOM));
    const LOGO_TOP = brandVisibleTop - LOGO_HEIGHT * LOGO_PAD_TOP;
    let brandX = M;
    if (LOGO) {
      try {
        const imageApi = doc as unknown as { openImage: (src: Buffer) => { width: number; height: number } };
        const img = imageApi.openImage(LOGO);
        const logoW = Math.round((img.width / img.height) * LOGO_HEIGHT);
        doc.image(LOGO, LOGO_LEFT, LOGO_TOP, { height: LOGO_HEIGHT });
        brandX = LOGO_LEFT + logoW + 4;
      } catch {
        // logo no disponible
      }
    }

    const badgeW = 176;
    const badgeH = 28;
    const bx = right - badgeW;
    const brandMaxW = Math.max(140, bx - brandX - 16);
    const typeLabel = quote.type === 'FACTURA' ? 'FACTURA' : 'COTIZACIÓN';

    setFont('FontBold', 19, NAVY);
    doc.text(brandName, brandX, brandY, { width: brandMaxW, lineBreak: false });
    let brandLineY = brandY + 27;
    setFont('FontRegular', 8.5, GRAY);
    for (const line of brandLines) {
      if (brandLineY > 118) break;
      doc.text(line, brandX, brandLineY, { width: brandMaxW, lineBreak: false });
      brandLineY += brandLineH;
    }

    doc.roundedRect(bx, 38, badgeW, badgeH, 4).fill(NAVY);
    setFont('FontBold', 13, '#ffffff');
    doc.text(typeLabel, bx, 38 + 7.5, { width: badgeW, align: 'center', lineBreak: false });
    setFont('FontBold', 12, NAVY);
    doc.text(quote.folio, bx, 38 + badgeH + 8, { width: badgeW, align: 'right', lineBreak: false });

    doc.rect(M, 132, W, 1.2).fill(LINE);

    // ---------- Paneles de información ----------
    const yInfo = 148;
    const lineH = 13.5;
    const titleH = 16;
    const pad = 8;

    const clientRows: { label: string; value: string; bold?: boolean }[] = [
      { label: 'Razón Social', value: client.razonSocial, bold: true },
      { label: 'RUT', value: client.rut },
      { label: 'Dirección', value: client.direccionFiscal || '—' },
      { label: 'Contacto', value: client.contactoPrincipal || '—' },
      { label: 'Email', value: client.emailFacturacion || '—' },
      { label: 'Teléfono', value: client.telefono || '—' },
    ];
    const docRows: { label: string; value: string }[] = [
      { label: 'Folio', value: quote.folio },
      { label: 'Emisión', value: fmtDate(quote.issueDate) },
      { label: 'Vencimiento', value: fmtDate(quote.validUntil) },
      { label: 'Moneda', value: quote.currency },
      { label: 'Condiciones', value: quote.paymentTerms || '—' },
    ];

    const panelH = Math.max(pad + titleH + clientRows.length * lineH, pad + titleH + docRows.length * lineH) + pad;
    const gap = 16;
    const leftW = Math.floor(W * 0.55);
    const rightW = W - leftW - gap;

    const drawPanelBorder = (x: number, w: number) => {
      doc.strokeColor(LINE).lineWidth(0.6).roundedRect(x, yInfo, w, panelH, 6).stroke();
    };

    setFont('FontBold', 7, MUTED);
    doc.text('INFORMACIÓN DEL CLIENTE'.toUpperCase(), M + pad, yInfo + 6, { lineBreak: false });
    drawPanelBorder(M, leftW);

    clientRows.forEach((r, i) => {
      const y = yInfo + pad + titleH + i * lineH;
      setFont('FontRegular', 8.5, MUTED);
      doc.text(r.label, M + pad, y, { lineBreak: false });
      setFont(r.bold ? 'FontBold' : 'FontRegular', 8.5, INK);
      doc.text(r.value, M + pad + 70, y, { width: leftW - pad - 78, lineBreak: false });
    });

    const dpx = M + leftW + gap;
    setFont('FontBold', 7, MUTED);
    doc.text('DETALLE DEL DOCUMENTO'.toUpperCase(), dpx + pad, yInfo + 6, { lineBreak: false });
    drawPanelBorder(dpx, rightW);

    docRows.forEach((r, i) => {
      const y = yInfo + pad + titleH + i * lineH;
      setFont('FontRegular', 8.5, MUTED);
      doc.text(r.label, dpx + pad, y, { lineBreak: false });
      setFont('FontBold', 8.5, INK);
      doc.text(r.value, dpx + pad + 2, y, { width: rightW - pad - 6, align: 'right', lineBreak: false });
    });

    doc.y = yInfo + panelH + 20;

    // ---------- Tabla de ítems ----------
    const cols: { x: number; w: number; label: string; align: 'left' | 'right' }[] = [
      { x: M, w: 26, label: '#', align: 'left' },
      { x: M + 26, w: 229, label: 'Descripción', align: 'left' },
      { x: M + 255, w: 46, label: 'Cant', align: 'right' },
      { x: M + 301, w: 80, label: 'Precio', align: 'right' },
      { x: M + 381, w: 42, label: 'Dto', align: 'right' },
      { x: M + 423, w: 84, label: 'Total', align: 'right' },
    ];

    const CELL_PAD = 6;
    const cellX = (i: number) => {
      const c = cols[i];
      const isEdge = i === 0 || i === cols.length - 1;
      return isEdge && c.align === 'left' ? c.x + CELL_PAD : c.x;
    };
    const cellW = (i: number) => {
      const c = cols[i];
      const isEdge = i === 0 || i === cols.length - 1;
      return isEdge ? c.w - CELL_PAD : c.w;
    };

    const drawTableHeader = () => {
      if (doc.y > pageLimitY) {
        doc.addPage();
        doc.y = M;
      }
      const y = doc.y;
      doc.rect(M, y, W, 20).fill(NAVY);
      setFont('FontBold', 8, '#ffffff');
      for (let i = 0; i < cols.length; i++) {
        const c = cols[i];
        doc.text(c.label, cellX(i), y + 6, { width: cellW(i), align: c.align, lineBreak: false });
      }
      doc.y = y + 20;
      doc.strokeColor(LINE).lineWidth(0.6).moveTo(M, doc.y).lineTo(right, doc.y).stroke();
    };

    drawTableHeader();

    quote.items.forEach((item, i) => {
      setFont('FontRegular', 8.5, INK);
      const descW = cols[1].w;
      const descH = doc.heightOfString(item.description, { width: descW });
      const rowH = Math.max(18, descH + 7);

      if (doc.y + rowH > pageLimitY) {
        doc.addPage();
        doc.y = M;
        drawTableHeader();
      }
      const y = doc.y;
      if (i % 2 === 1) {
        doc.rect(M, y, W, rowH).fill(ZEBRA);
      }

      doc.text(String(i + 1), cellX(0), y + 4, { width: cellW(0), align: cols[0].align, lineBreak: false });
      doc.text(item.description, cols[1].x, y + 4, { width: descW, align: cols[1].align });
      doc.text(String(Number(item.quantity)), cols[2].x, y + 4, {
        width: cols[2].w,
        align: cols[2].align,
        lineBreak: false,
      });
      doc.text(fmtMoney(item.unitPrice, quote.currency), cols[3].x, y + 4, {
        width: cols[3].w,
        align: cols[3].align,
        lineBreak: false,
      });
      doc.text(item.discountPercent > 0 ? `${item.discountPercent}%` : '', cols[4].x, y + 4, {
        width: cols[4].w,
        align: cols[4].align,
        lineBreak: false,
      });
      setFont('FontBold', 8.5, INK);
      const rowNet = round2(item.quantity * item.unitPrice * (1 - Math.min(100, Math.max(0, item.discountPercent)) / 100));
      doc.text(fmtMoney(rowNet, quote.currency), cellX(5), y + 4, {
        width: cellW(5),
        align: cols[5].align,
        lineBreak: false,
      });

      doc.y = y + rowH;
      doc.strokeColor(LINE).lineWidth(0.5).moveTo(M, doc.y).lineTo(right, doc.y).stroke();
    });

    // ---------- Totales ----------
    if (doc.y > pageLimitY - 150) {
      doc.addPage();
      doc.y = M;
    }
    doc.moveDown(1.4);
    const tw = 240;
    const tx = right - tw;
    setFont('FontRegular', 9, GRAY);

    const addTotalRow = (label: string, value: string, bold = false) => {
      doc.moveDown(0.5);
      const ty = doc.y;
      setFont(bold ? 'FontBold' : 'FontRegular', 9, bold ? INK : GRAY);
      doc.text(label, tx, ty, { width: tw - 120, lineBreak: false });
      setFont(bold ? 'FontBold' : 'FontRegular', 9, bold ? INK : GRAY);
      doc.text(value, tx + tw - 120, ty, { width: 120, align: 'right', lineBreak: false });
    };

    addTotalRow('Subtotal', fmtMoney(quote.subtotal, quote.currency));
    if (quote.discountGlobal > 0) {
      addTotalRow('Descuento', `- ${fmtMoney(quote.discountGlobal, quote.currency)}`);
    }
    addTotalRow('IVA 19%', fmtMoney(quote.taxTotal, quote.currency));

    doc.moveDown(0.8);
    const ty = doc.y;
    const totalW = tw + 20;
    const totalX = right - totalW;
    doc.rect(totalX, ty, totalW, 26).fill(NAVY);
    setFont('FontBold', 11.5, '#ffffff');
    doc.text('TOTAL', totalX + 12, ty + 7.5, { width: 110, lineBreak: false });
    doc.text(fmtMoney(quote.total, quote.currency), totalX + totalW - 130 - 10, ty + 7.5, {
      width: 130,
      align: 'right',
      lineBreak: false,
    });
    doc.y = ty + 26 + 6;

    // ---------- Notas ----------
    if (quote.notes) {
      doc.moveDown(1.1);
      if (doc.y > pageLimitY - 60) {
        doc.addPage();
        doc.y = M;
      }
      setFont('FontBold', 7.5, MUTED);
      doc.text('NOTAS / TÉRMINOS Y CONDICIONES', M, doc.y, { lineBreak: false });
      doc.moveDown(0.55);
      setFont('FontRegular', 8.5, GRAY);
      doc.text(quote.notes, M, doc.y, { width: W });
    }

    // ---------- Pie de página ----------
    const range = doc.bufferedPageRange();
    const footerY = doc.page.height - 70;
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      doc.strokeColor(LINE).lineWidth(0.6).moveTo(M, footerY).lineTo(right, footerY).stroke();
      setFont('FontRegular', 7, '#94a3b8');
      doc.text(
        `${brandName} · Documento generado electrónicamente · Válido según condiciones pactadas`,
        M,
        footerY + 8,
        { width: W, align: 'center', lineBreak: false }
      );
      doc.text(`Página ${i + 1} de ${range.count}`, M, footerY + 8, { lineBreak: false });
      doc.text(`Folio: ${quote.folio}`, right - 60, footerY + 8, { width: 60, align: 'right', lineBreak: false });
    }

    doc.end();
  });
}

function buildBrandLines(company: PdfCompany | null | undefined): string[] {
  if (!company) return [];
  const lines: string[] = [];
  if (company.rut) lines.push(`RUT ${company.rut}`);
  if (company.giro) lines.push(company.giro);
  if (company.direccion) {
    lines.push(company.comuna ? `${company.direccion}, ${company.comuna}` : company.direccion);
  }
  const contact: string[] = [];
  if (company.email) contact.push(company.email);
  if (company.telefono) contact.push(company.telefono);
  if (contact.length > 0) lines.push(contact.join(' · '));
  return lines;
}