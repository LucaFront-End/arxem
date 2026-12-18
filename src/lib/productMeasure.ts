import type { CatalogProduct } from '../data/catalogData';

export interface ExtractedProductMeasure {
  badge: string;
  pbNote?: string;
}

/**
 * Extracts exact dimensions & thickness from long SEO product titles
 * for Vidrios Emplomados and Láminas de Plomo so each card is immediately distinguishable.
 */
export function extractProductMeasure(
  product: Pick<CatalogProduct, 'name' | 'storePillar' | 'subcategory'>
): ExtractedProductMeasure | null {
  const name = (product.name || '').trim();
  const sub = (product.subcategory || '').toLowerCase();
  const isGlassOrLead =
    product.storePillar === 'vidrios-emplomados' ||
    product.storePillar === 'blindaje' ||
    /vidrio\s+emplomado|l[aá]mina\s+de\s+plomo/i.test(name) ||
    sub.includes('vidrio') ||
    sub.includes('lámina') ||
    sub.includes('lamina');

  if (!isGlassOrLead || !name) return null;

  // Parenthetical Pb attenuation note e.g. "(2.3 Pb)", "(2.0-2.40 Pb)", "(1.3 mm Pb)"
  const pbMatch = name.match(/\(([^)]*\bpb\b[^)]*)\)/i);
  const pbNote = pbMatch ? pbMatch[1].replace(/\s+/g, ' ').trim() : undefined;

  // Strip parenthetical Pb note before reading physical sheet/glass thickness
  const nameClean = name.replace(/\([^)]*\)/g, ' ');

  // 1. Dimensions in inches e.g. 8"X10", 36"x72"
  let dimensionStr = '';
  const inchMatch = nameClean.match(
    /(\d+(?:\.\d+)?)\s*["”]\s*[xX×]\s*(\d+(?:\.\d+)?)\s*["”]?/
  );
  if (inchMatch) {
    dimensionStr = `${inchMatch[1]}"×${inchMatch[2]}"`;
  } else {
    // 2. Metric 2D dimensions e.g. 1.20 x 2.10 m, 1 x 1 m, .60 x 1.10 m
    const metricMatch = nameClean.match(
      /(\d*(?:\.\d+)?)\s*[xX×]\s*(\d*(?:\.\d+)?)\s*(cm|mm|m)\b/i
    );
    if (metricMatch && metricMatch[1] && metricMatch[2]) {
      dimensionStr = `${metricMatch[1]}×${metricMatch[2]} ${metricMatch[3].toLowerCase()}`;
    } else {
      // 3. Area notation e.g. 1 m² / 1 m2
      const areaMatch = nameClean.match(/(\d+(?:\.\d+)?)\s*(m²|m2)\b/i);
      if (areaMatch) {
        dimensionStr = `${areaMatch[1]} m²`;
      }
    }
  }

  // Physical thickness in mm (outside parentheses and not followed by "Pb")
  let thicknessStr = '';
  const thicknessMatch = nameClean.match(/(\d+(?:\.\d+)?)\s*mm\b(?!\s*pb\b)/i);
  if (thicknessMatch) {
    thicknessStr = `${thicknessMatch[1]} mm`;
  }

  const parts: string[] = [];
  if (dimensionStr) parts.push(dimensionStr);
  if (thicknessStr) {
    parts.push(thicknessStr);
  } else if (pbNote) {
    parts.push(pbNote);
  }

  if (parts.length === 0) return null;

  return {
    badge: parts.join(' · '),
    pbNote,
  };
}
