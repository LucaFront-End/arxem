import type { CatalogProduct } from '../data/catalogData';
import { MASTER_CATEGORIES } from '../data/taxonomyData';

const WINANSI_SPECIAL: Record<number, number> = {
  0x20ac: 0x80, // €
  0x201a: 0x82, // ‚
  0x0192: 0x83, // ƒ
  0x201e: 0x84, // „
  0x2026: 0x85, // …
  0x2020: 0x86, // †
  0x2021: 0x87, // ‡
  0x02c6: 0x88, // ˆ
  0x2030: 0x89, // ‰
  0x0160: 0x8a, // Š
  0x2039: 0x8b, // ‹
  0x0152: 0x8c, // Œ
  0x017d: 0x8e, // Ž
  0x2018: 0x91, // ‘
  0x2019: 0x92, // ’
  0x201c: 0x93, // “
  0x201d: 0x94, // ”
  0x2022: 0x95, // •
  0x2013: 0x96, // –
  0x2014: 0x97, // —
  0x02dc: 0x98, // ˜
  0x2122: 0x99, // ™
  0x0161: 0x9a, // š
  0x203a: 0x9b, // ›
  0x0153: 0x9c, // œ
  0x017e: 0x9e, // ž
  0x0178: 0x9f // Ÿ
};

const CHAR_FALLBACKS: Record<string, string> = {
  '≥': '>=',
  '≤': '<=',
  '₂': '2',
  '₃': '3',
  '²': '2',
  '³': '3',
  '″': '"',
  '“': '"',
  '”': '"'
};

/**
 * Converts text into a pure-ASCII PDF string using WinAnsi octal escapes (\ddd)
 * so byte offsets remain 1:1 with string length and Spanish characters render cleanly.
 */
function encodePdfText(input: string): string {
  const normalized = input
    .replace(/[≥≤₂₃²³″“”]/g, (ch) => CHAR_FALLBACKS[ch] || ch)
    .trim();

  let out = '';
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const code = normalized.charCodeAt(i);
    if (ch === '\\') {
      out += '\\\\';
    } else if (ch === '(') {
      out += '\\(';
    } else if (ch === ')') {
      out += '\\)';
    } else if (code >= 32 && code <= 126) {
      out += ch;
    } else if (code >= 160 && code <= 255) {
      out += '\\' + code.toString(8).padStart(3, '0');
    } else if (WINANSI_SPECIAL[code] !== undefined) {
      out += '\\' + WINANSI_SPECIAL[code].toString(8).padStart(3, '0');
    } else {
      out += ' ';
    }
  }
  return `(${out})`;
}

function truncateText(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 3).trim()}...`;
}

export function buildArxemCatalogPdfBytes(
  products: CatalogProduct[],
  options: {
    formatPrice: (
      mxn: number,
      opts?: { priceUsd?: number; decimals?: number; showCode?: boolean }
    ) => string;
    currency: 'MXN' | 'USD';
  }
): Uint8Array {
  const PAGE_W = 612;
  const PAGE_H = 792;
  const MARGIN_X = 42;

  const grouped = MASTER_CATEGORIES.map((cat) => ({
    title: `${cat.code} - ${cat.name.toUpperCase()}`,
    norm: cat.norm,
    items: products.filter((p) => p.masterCategory === cat.name)
  })).filter((g) => g.items.length > 0);

  const groupedIds = new Set(
    grouped.flatMap((g) => g.items.map((item) => item.id))
  );
  const uncategorized = products.filter((p) => !groupedIds.has(p.id));
  if (uncategorized.length > 0) {
    grouped.push({
      title: 'OTRAS LÍNEAS - SOLUCIONES ARXEM',
      norm: 'NOM-229-SSA1-2002',
      items: uncategorized
    });
  }

  type PdfRow =
    | { kind: 'category'; title: string; norm: string }
    | { kind: 'product'; product: CatalogProduct };

  const rows: PdfRow[] = [];
  for (const grp of grouped) {
    rows.push({ kind: 'category', title: grp.title, norm: grp.norm });
    for (const item of grp.items) {
      rows.push({ kind: 'product', product: item });
    }
  }

  const pages: string[] = [];
  let rowIndex = 0;

  while (rowIndex < rows.length || pages.length === 0) {
    const isFirstPage = pages.length === 0;
    const cmds: string[] = [];

    if (isFirstPage) {
      // Hero Obsidian Header
      cmds.push('0.051 0.067 0.090 rg');
      cmds.push(`0 ${PAGE_H - 122} ${PAGE_W} 122 re f`);
      // Cobalt accent stripe
      cmds.push('0.000 0.322 1.000 rg');
      cmds.push(`0 ${PAGE_H - 126} ${PAGE_W} 4 re f`);

      cmds.push('BT');
      cmds.push('/F2 20 Tf 0.969 0.969 0.957 rg');
      cmds.push(
        `1 0 0 1 ${MARGIN_X} ${PAGE_H - 46} Tm ${encodePdfText(
          'ARXEM® PROTECCIÓN CONTRA RAYOS X'
        )} Tj`
      );
      cmds.push('/F1 9.5 Tf 0.65 0.72 0.85 rg');
      cmds.push(
        `1 0 0 1 ${MARGIN_X} ${PAGE_H - 66} Tm ${encodePdfText(
          'CATÁLOGO GENERAL DE BLINDAJE Y EQUIPAMIENTO RADIOLÓGICO · NOM-229-SSA1-2002'
        )} Tj`
      );
      cmds.push('/F2 9 Tf 1.0 1.0 1.0 rg');
      cmds.push(
        `1 0 0 1 ${MARGIN_X} ${PAGE_H - 94} Tm ${encodePdfText(
          'Tel / WhatsApp: 55 1313 5860   |   ventas@arxem.mx   |   https://arxem.mx   |   Envíos a 32 Estados'
        )} Tj`
      );
      cmds.push('ET');
    } else {
      // Compact Subheader
      cmds.push('0.051 0.067 0.090 rg');
      cmds.push(`0 ${PAGE_H - 48} ${PAGE_W} 48 re f`);
      cmds.push('0.000 0.322 1.000 rg');
      cmds.push(`0 ${PAGE_H - 50} ${PAGE_W} 2 re f`);

      cmds.push('BT');
      cmds.push('/F2 11 Tf 1 1 1 rg');
      cmds.push(
        `1 0 0 1 ${MARGIN_X} ${PAGE_H - 30} Tm ${encodePdfText(
          'ARXEM® CATÁLOGO TÉCNICO · BLINDAJE Y RADIOLOGÍA'
        )} Tj`
      );
      cmds.push('/F1 8.5 Tf 0.75 0.82 0.94 rg');
      cmds.push(
        `1 0 0 1 ${PAGE_W - 220} ${PAGE_H - 30} Tm ${encodePdfText(
          '55 1313 5860 · ventas@arxem.mx'
        )} Tj`
      );
      cmds.push('ET');
    }

    let cursorY = isFirstPage ? PAGE_H - 154 : PAGE_H - 76;

    // Column Header Bar
    cmds.push('0.969 0.969 0.957 rg');
    cmds.push(`${MARGIN_X} ${cursorY - 6} ${PAGE_W - MARGIN_X * 2} 20 re f`);
    cmds.push('BT /F2 7.5 Tf 0.35 0.38 0.43 rg');
    cmds.push(`1 0 0 1 ${MARGIN_X + 6} ${cursorY} Tm ${encodePdfText('SKU')} Tj`);
    cmds.push(
      `1 0 0 1 ${MARGIN_X + 86} ${cursorY} Tm ${encodePdfText(
        'PRODUCTO / ESPECIFICACIÓN'
      )} Tj`
    );
    cmds.push(
      `1 0 0 1 ${PAGE_W - 185} ${cursorY} Tm ${encodePdfText('OPCIONES')} Tj`
    );
    cmds.push(
      `1 0 0 1 ${PAGE_W - 115} ${cursorY} Tm ${encodePdfText(
        `DESDE (${options.currency})`
      )} Tj`
    );
    cmds.push('ET');

    cursorY -= 26;

    while (rowIndex < rows.length && cursorY > 64) {
      const row = rows[rowIndex];
      if (row.kind === 'category') {
        if (cursorY < 102) break;
        cursorY -= 6;
        cmds.push('0.000 0.322 1.000 rg');
        cmds.push(`${MARGIN_X} ${cursorY - 4} 3 15 re f`);
        cmds.push('BT');
        cmds.push('/F2 9.5 Tf 0.051 0.067 0.090 rg');
        cmds.push(
          `1 0 0 1 ${MARGIN_X + 10} ${cursorY} Tm ${encodePdfText(
            truncateText(row.title, 58)
          )} Tj`
        );
        cmds.push('/F1 7.5 Tf 0.42 0.46 0.52 rg');
        cmds.push(
          `1 0 0 1 ${PAGE_W - 195} ${cursorY} Tm ${encodePdfText(
            truncateText(row.norm, 32)
          )} Tj`
        );
        cmds.push('ET');
        cursorY -= 22;
        rowIndex++;
      } else {
        const prod = row.product;
        const sku = truncateText(prod.sku || 'ARX', 12);
        const name = truncateText(prod.name, 48);
        const varLabel =
          prod.variants.length > 0
            ? `${prod.variants.length} medidas`
            : 'Estándar';
        const priceLabel = options.formatPrice(prod.basePrice, {
          priceUsd: prod.priceUsd,
          decimals: 2,
          showCode: true
        });

        // Row bottom hairline
        cmds.push('0.91 0.92 0.93 rg');
        cmds.push(`${MARGIN_X} ${cursorY - 6} ${PAGE_W - MARGIN_X * 2} 0.6 re f`);

        cmds.push('BT');
        cmds.push('/F2 8 Tf 0.000 0.322 1.000 rg');
        cmds.push(`1 0 0 1 ${MARGIN_X + 6} ${cursorY} Tm ${encodePdfText(sku)} Tj`);
        cmds.push('/F1 8.5 Tf 0.051 0.067 0.090 rg');
        cmds.push(
          `1 0 0 1 ${MARGIN_X + 86} ${cursorY} Tm ${encodePdfText(name)} Tj`
        );
        cmds.push('/F1 7.5 Tf 0.42 0.46 0.52 rg');
        cmds.push(
          `1 0 0 1 ${PAGE_W - 185} ${cursorY} Tm ${encodePdfText(varLabel)} Tj`
        );
        cmds.push('/F2 8.5 Tf 0.051 0.067 0.090 rg');
        cmds.push(
          `1 0 0 1 ${PAGE_W - 115} ${cursorY} Tm ${encodePdfText(priceLabel)} Tj`
        );
        cmds.push('ET');

        cursorY -= 19;
        rowIndex++;
      }
    }

    pages.push(cmds.join('\n'));
  }

  // Append page footers now that total page count is known
  const finalizedStreams = pages.map((content, idx) => {
    const footer = [
      '0.88 0.89 0.90 rg',
      `${MARGIN_X} 40 ${PAGE_W - MARGIN_X * 2} 0.6 re f`,
      'BT',
      '/F1 7.5 Tf 0.45 0.48 0.54 rg',
      `1 0 0 1 ${MARGIN_X} 26 Tm ${encodePdfText(
        `ARXEM® México · Tecámac, Edo. de Méx. · ventas@arxem.mx · Tel: 55 1313 5860`
      )} Tj`,
      `1 0 0 1 ${PAGE_W - 110} 26 Tm ${encodePdfText(
        `Página ${idx + 1} de ${pages.length}`
      )} Tj`,
      'ET'
    ].join('\n');
    return `${content}\n${footer}`;
  });

  // Assemble PDF 1.4 objects
  // Obj 1: Catalog
  // Obj 2: Pages
  // Obj 3: Helvetica (/F1)
  // Obj 4: Helvetica-Bold (/F2)
  // Obj 5..N: alternating Page and Content objects
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  for (let i = 0; i < finalizedStreams.length; i++) {
    pageObjNums.push(5 + i * 2);
  }

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums
      .map((n) => `${n} 0 R`)
      .join(' ')}] /Count ${pageObjNums.length} >>\nendobj\n`
  );
  objects.push(
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`
  );
  objects.push(
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`
  );

  for (let i = 0; i < finalizedStreams.length; i++) {
    const pageObjId = 5 + i * 2;
    const contentObjId = pageObjId + 1;
    const stream = finalizedStreams[i];

    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function downloadArxemCatalogPdf(
  products: CatalogProduct[],
  options: {
    formatPrice: (
      mxn: number,
      opts?: { priceUsd?: number; decimals?: number; showCode?: boolean }
    ) => string;
    currency: 'MXN' | 'USD';
  }
): void {
  const customPdfUrl = (
    import.meta as unknown as { env?: Record<string, string | undefined> }
  ).env?.VITE_CATALOG_PDF_URL?.trim();

  if (customPdfUrl) {
    const a = document.createElement('a');
    a.href = customPdfUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.download = 'Catalogo_ARXEM_Proteccion_Radiologica.pdf';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }

  const bytes = buildArxemCatalogPdfBytes(products, options);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/pdf'
  });
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = 'Catalogo_ARXEM_Proteccion_Radiologica.pdf';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
}
