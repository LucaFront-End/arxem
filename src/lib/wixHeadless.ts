import {
  CATALOG_PRODUCTS,
  type CatalogProduct,
  type ProductVariant,
  type StorePillar,
  type SectorSlug
} from '../data/catalogData.js';

export const DEFAULT_WIX_CLIENT_ID = '3d1f0766-944a-474c-9303-1821be3c6090';
export const DEFAULT_WIX_SITE_ID = 'ebc20975-b554-4b9d-ab8e-b4161268a4be';
export const WIX_STORES_APP_ID = '1380b703-ce81-ff05-f115-39571d94dfcd';
export const WIX_CHECKOUT_BASE_URL = 'https://checkout.arxem.mx';
export const WIX_CMS_GLASS_COLLECTION = 'vidriosemplomados';
export const WIX_CMS_LEAD_M2_COLLECTION = 'preciosplomo';
export const WIX_CMS_GLASS_M2_COLLECTION = 'preciosvidrio';
export const DEFAULT_FX_MARGIN_MXN = 0.80;

export const DEFAULT_LEAD_M2_RATES_MXN: Record<string, number> = {
  '0.5': 790.0,
  '1': 1471.08,
  '1.5': 2149.16,
  '2': 2827.76,
  '2.5': 3534.7,
  '3': 4241.64
};

export const DEFAULT_GLASS_M2_RATES_MXN: Record<string, number> = {
  '0.5': 34500,
  '0.8': 41500,
  '8': 51500,
  '10': 69500,
  '12': 73500
};

export function normalizeLeadGlassCatalog(
  items: CatalogProduct[]
): CatalogProduct[] {
  const stripOriginText = (txt: string): string =>
    txt
      .replace(
        /\s*,?\s*importad[oa]s?\s+de\s+(?:china|francia|alemania)\b/gi,
        ''
      )
      .replace(/\s+\bimport\b\s*$/gi, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

  return items
    .filter((p) => {
      if (p.storePillar !== 'vidrios-emplomados') return true;
      const lowerName = (p.name || '').toLowerCase();
      const skuUpper = (p.sku || '').trim().toUpperCase();
      if (
        lowerName.includes('francia') ||
        lowerName.includes('francés') ||
        lowerName.includes('frances') ||
        lowerName.includes('alemania') ||
        lowerName.includes('alemán') ||
        lowerName.includes('aleman') ||
        skuUpper.startsWith('VE10F') ||
        skuUpper.startsWith('VE8A')
      ) {
        return false;
      }
      return true;
    })
    .map((p) => {
      if (p.storePillar !== 'vidrios-emplomados') return p;
      const cleanedVariants = (p.variants || [])
        .filter((v) => {
          const vSku = (v.sku || '').trim().toUpperCase();
          return !vSku.startsWith('VE10F') && !vSku.startsWith('VE8A');
        })
        .map((v) => ({
          ...v,
          label: stripOriginText(v.label)
        }));

      return {
        ...p,
        name: stripOriginText(p.name),
        descriptionHtml: stripOriginText(p.descriptionHtml || ''),
        plainText: stripOriginText(p.plainText || ''),
        variants: cleanedVariants,
        optionChoices: cleanedVariants.map((v) => v.label)
      };
    });
}

export function resolveGlassPricePerM2Mxn(
  thicknessMm: number,
  origin?: string,
  ratesMap: Record<string, number> = DEFAULT_GLASS_M2_RATES_MXN
): number {
  const numT = Number(thicknessMm) || 8;
  const cleanT = String(Number(numT.toFixed(2)));
  const normOrigin = (origin || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (normOrigin) {
    const comboKey = `${cleanT}-${normOrigin}`;
    if (ratesMap[comboKey] && ratesMap[comboKey] > 0) {
      return ratesMap[comboKey];
    }
  }
  if (ratesMap[cleanT] && ratesMap[cleanT] > 0) {
    return ratesMap[cleanT];
  }
  return DEFAULT_GLASS_M2_RATES_MXN[cleanT] ?? 69500;
}

export function resolveLeadPricePerM2Mxn(
  thicknessMm: number,
  ratesMap: Record<string, number> = DEFAULT_LEAD_M2_RATES_MXN
): number {
  const cleanT = Math.max(0.2, Number(thicknessMm) || 1);
  const exactKey = String(Number(cleanT.toFixed(2)));
  if (ratesMap[exactKey] && ratesMap[exactKey] > 0) {
    return ratesMap[exactKey];
  }

  const pts = Object.entries(ratesMap)
    .map(([k, v]) => ({ t: Number(k), price: Number(v) }))
    .filter((p) => Number.isFinite(p.t) && p.t > 0 && p.price > 0)
    .sort((a, b) => a.t - b.t);

  if (pts.length === 0) return Number((cleanT * 1471.08).toFixed(2));
  if (cleanT <= pts[0].t) {
    return Number(((cleanT / pts[0].t) * pts[0].price).toFixed(2));
  }
  const last = pts[pts.length - 1];
  if (cleanT >= last.t) {
    return Number(((cleanT / last.t) * last.price).toFixed(2));
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    if (cleanT >= a.t && cleanT <= b.t) {
      const ratio = (cleanT - a.t) / (b.t - a.t);
      return Number((a.price + ratio * (b.price - a.price)).toFixed(2));
    }
  }
  return Number((cleanT * 1471.08).toFixed(2));
}

export interface ExchangeRateInfo {
  baseRate: number;
  marginMxn: number;
  effectiveRate: number;
  source:
    | 'banxico-sie'
    | 'banxico-dof'
    | 'open-er-api'
    | 'frankfurter'
    | 'fallback';
  date: string;
  fetchedAt: string;
}

export interface LiveCatalogResult {
  products: CatalogProduct[];
  exchangeRate: ExchangeRateInfo;
  leadM2RatesMxn?: Record<string, number>;
  glassM2RatesMxn?: Record<string, number>;
  cmsUsdItemsCount: number;
  syncedAt: string;
  source: 'wix-headless' | 'static-fallback';
}

interface FxCacheEntry {
  info: ExchangeRateInfo;
  expiresAt: number;
}

interface TokenCacheEntry {
  accessToken: string;
  expiresAt: number;
}

const fxCache = new Map<number, FxCacheEntry>();
const tokenCache = new Map<string, TokenCacheEntry>();
const FX_CACHE_TTL_MS = 15 * 60 * 1000;
const TOKEN_CACHE_TTL_MS = 50 * 60 * 1000;

async function fetchJsonWithTimeout<T = unknown>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 4500
): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function formatMexicoDateDdMmYyyy(date: Date): string {
  const parts = new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Mexico_City',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).formatToParts(date);
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  return `${day}-${month}-${year}`;
}

function parseDdMmYyyySortable(ddMmYyyy: string): number {
  const match = ddMmYyyy.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!match) return 0;
  return Number(`${match[3]}${match[2]}${match[1]}`);
}

function isValidMxnRate(rate: number): boolean {
  return Number.isFinite(rate) && rate > 10 && rate < 40;
}

/**
 * Fetches live USD -> MXN exchange rate from Banxico / DOF (with public FX fallbacks)
 * and adds the requested MXN margin (+0.080 MXN by default).
 */
export async function fetchBanxicoExchangeRate(options?: {
  banxicoToken?: string;
  marginMxn?: number;
}): Promise<ExchangeRateInfo> {
  const marginMxn =
    typeof options?.marginMxn === 'number' && Number.isFinite(options.marginMxn)
      ? options.marginMxn
      : DEFAULT_FX_MARGIN_MXN;

  const cached = fxCache.get(marginMxn);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.info;
  }

  const fetchedAt = new Date().toISOString();
  const buildInfo = (
    baseRate: number,
    source: ExchangeRateInfo['source'],
    date: string
  ): ExchangeRateInfo => {
    const cleanBase = Number(baseRate.toFixed(4));
    const effectiveRate = Number((cleanBase + marginMxn).toFixed(4));
    const info: ExchangeRateInfo = {
      baseRate: cleanBase,
      marginMxn,
      effectiveRate,
      source,
      date,
      fetchedAt
    };
    fxCache.set(marginMxn, { info, expiresAt: Date.now() + FX_CACHE_TTL_MS });
    return info;
  };

  // 1. Official Banxico SIE API (when BANXICO_TOKEN env var is configured)
  const bmxToken = options?.banxicoToken?.trim();
  if (bmxToken) {
    const sieData = await fetchJsonWithTimeout<{
      bmx?: {
        series?: Array<{
          datos?: Array<{ fecha?: string; dato?: string }>;
        }>;
      };
    }>(
      'https://www.banxico.org.mx/SieAPIRest/service/v1/series/SF43718/datos/oportuno',
      {
        headers: {
          'Bmx-Token': bmxToken,
          Accept: 'application/json'
        }
      }
    );
    const datoEntry = sieData?.bmx?.series?.[0]?.datos?.[0];
    const parsedSie = Number(datoEntry?.dato);
    if (isValidMxnRate(parsedSie)) {
      return buildInfo(
        parsedSie,
        'banxico-sie',
        datoEntry?.fecha ?? formatMexicoDateDdMmYyyy(new Date())
      );
    }
  }

  // 2. Official Banxico FIX published in Diario Oficial de la Federación (SIDOF)
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400_000);
  const startStr = formatMexicoDateDdMmYyyy(sevenDaysAgo);
  const endStr = formatMexicoDateDdMmYyyy(now);

  interface SidofIndicator {
    codTipoIndicador?: number;
    fecha?: string;
    valor?: string;
  }
  interface SidofResponse {
    ListaIndicadores?: SidofIndicator[];
  }

  const dofRange = await fetchJsonWithTimeout<SidofResponse>(
    `https://sidof.segob.gob.mx/dof/sidof/indicadores/158/${startStr}/${endStr}`,
    { headers: { Accept: 'application/json' } }
  );

  const pickDofUsd = (resp: SidofResponse | null): SidofIndicator | null => {
    const list = (resp?.ListaIndicadores ?? []).filter(
      (item) =>
        item.codTipoIndicador === 158 && isValidMxnRate(Number(item.valor))
    );
    if (list.length === 0) return null;
    list.sort(
      (a, b) =>
        parseDdMmYyyySortable(b.fecha ?? '') -
        parseDdMmYyyySortable(a.fecha ?? '')
    );
    return list[0];
  };

  const rangeHit = pickDofUsd(dofRange);
  if (rangeHit) {
    return buildInfo(
      Number(rangeHit.valor),
      'banxico-dof',
      rangeHit.fecha ?? endStr
    );
  }

  const dofToday = await fetchJsonWithTimeout<SidofResponse>(
    'https://sidof.segob.gob.mx/dof/sidof/indicadores/',
    { headers: { Accept: 'application/json' } }
  );
  const todayHit = pickDofUsd(dofToday);
  if (todayHit) {
    return buildInfo(
      Number(todayHit.valor),
      'banxico-dof',
      todayHit.fecha ?? endStr
    );
  }

  // 3. Public FX fallback: open.er-api.com
  const erData = await fetchJsonWithTimeout<{
    rates?: { MXN?: number };
    time_last_update_utc?: string;
  }>('https://open.er-api.com/v6/latest/USD');
  const erRate = Number(erData?.rates?.MXN);
  if (isValidMxnRate(erRate)) {
    return buildInfo(
      erRate,
      'open-er-api',
      erData?.time_last_update_utc ?? endStr
    );
  }

  // 4. Public FX fallback: Frankfurter (ECB)
  const frankData = await fetchJsonWithTimeout<{
    rates?: { MXN?: number };
    date?: string;
  }>('https://api.frankfurter.dev/v1/latest?base=USD&symbols=MXN');
  const frankRate = Number(frankData?.rates?.MXN);
  if (isValidMxnRate(frankRate)) {
    return buildInfo(frankRate, 'frankfurter', frankData?.date ?? endStr);
  }

  return buildInfo(19.75, 'fallback', endStr);
}

export async function getWixAnonymousToken(
  clientId: string = DEFAULT_WIX_CLIENT_ID
): Promise<string | null> {
  const cached = tokenCache.get(clientId);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.accessToken;
  }

  const data = await fetchJsonWithTimeout<{ access_token?: string }>(
    'https://www.wixapis.com/oauth2/token',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientId,
        grantType: 'anonymous'
      })
    },
    4500
  );

  if (!data?.access_token) return null;
  tokenCache.set(clientId, {
    accessToken: data.access_token,
    expiresAt: Date.now() + TOKEN_CACHE_TTL_MS
  });
  return data.access_token;
}

interface WixStoreVariantRaw {
  id?: string;
  choices?: Record<string, string>;
  variant?: {
    priceData?: { price?: number; discountedPrice?: number };
    weight?: number;
    sku?: string;
    visible?: boolean;
  };
  stock?: {
    inStock?: boolean;
    quantity?: number;
  };
}

interface WixStoreVideoFileRaw {
  url?: string;
  width?: number;
  height?: number;
  format?: string;
}

interface WixStoreMediaItemRaw {
  id?: string;
  mediaType?: string;
  thumbnail?: { url?: string };
  image?: { url?: string };
  video?: {
    files?: WixStoreVideoFileRaw[];
    stillFrameMediaId?: string;
  };
}

interface WixStoreProductRaw {
  id: string;
  exportProductId?: string;
  name?: string;
  description?: string;
  brand?: string;
  visible?: boolean;
  manageVariants?: boolean;
  sku?: string;
  weight?: number;
  stock?: {
    inStock?: boolean;
    inventoryStatus?: string;
    quantity?: number;
  };
  priceData?: {
    price?: number;
    discountedPrice?: number;
  };
  media?: {
    mainMedia?: WixStoreMediaItemRaw;
    items?: WixStoreMediaItemRaw[];
  };
  variants?: WixStoreVariantRaw[];
}

interface WixCmsRichTextNode {
  textData?: { text?: string };
  nodes?: WixCmsRichTextNode[];
}

interface WixCmsReferencedProductRaw {
  _id?: string;
  handle?: string;
  name?: string;
  plainDescription?: string;
  description?: { nodes?: WixCmsRichTextNode[] } | string;
  brand?: { name?: string } | string;
  visible?: boolean;
  physicalProperties?: {
    shippingWeightRange?: { minValue?: number; maxValue?: number };
  };
  inventory?: {
    availabilityStatus?: string;
  };
  media?: {
    main?: {
      _id?: string;
      uploadId?: string;
      image?: string;
    };
  };
}

interface WixCmsGlassItemRaw {
  id: string;
  data?: {
    _id?: string;
    _publishStatus?: string;
    title?: string;
    precioEnUsd?: number | string;
    precioUsd?: number | string;
    priceUsd?: number | string;
    productos?:
      | WixCmsReferencedProductRaw
      | WixCmsReferencedProductRaw[]
      | string
      | string[];
  };
}

async function fetchAllWixCmsGlassItems(
  accessToken: string
): Promise<WixCmsGlassItemRaw[]> {
  const items: WixCmsGlassItemRaw[] = [];
  let offset = 0;
  const limit = 100;

  for (let page = 0; page < 10; page++) {
    const res = await fetchJsonWithTimeout<{
      dataItems?: WixCmsGlassItemRaw[];
      pagingMetadata?: { hasNext?: boolean };
    }>(
      'https://www.wixapis.com/wix-data/v2/items/query',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: accessToken
        },
        body: JSON.stringify({
          dataCollectionId: WIX_CMS_GLASS_COLLECTION,
          query: { paging: { limit, offset } },
          consistentRead: true,
          referencedItemOptions: [{ fieldName: 'productos' }]
        })
      },
      5000
    );

    const batch = res?.dataItems ?? [];
    items.push(...batch);
    if (!res?.pagingMetadata?.hasNext || batch.length < limit) break;
    offset += limit;
  }

  return items;
}

async function fetchAllWixStoreProducts(
  accessToken: string
): Promise<WixStoreProductRaw[]> {
  const products: WixStoreProductRaw[] = [];
  let offset = 0;
  const limit = 100;

  for (let page = 0; page < 10; page++) {
    const res = await fetchJsonWithTimeout<{
      products?: WixStoreProductRaw[];
      totalResults?: number;
    }>(
      'https://www.wixapis.com/stores-reader/v1/products/query',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: accessToken
        },
        body: JSON.stringify({
          query: { paging: { limit, offset } },
          includeVariants: true
        })
      },
      5500
    );

    const batch = res?.products ?? [];
    products.push(...batch);
    const total = res?.totalResults ?? products.length;
    if (batch.length < limit || products.length >= total) break;
    offset += limit;
  }

  return products;
}

function stripHtmlToPlain(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function collectRichText(nodes: WixCmsRichTextNode[] | undefined): string {
  if (!Array.isArray(nodes) || nodes.length === 0) return '';
  const chunks: string[] = [];
  for (const node of nodes) {
    if (node.textData?.text) chunks.push(node.textData.text);
    if (Array.isArray(node.nodes) && node.nodes.length > 0) {
      const inner = collectRichText(node.nodes);
      if (inner) chunks.push(inner);
    }
  }
  return chunks.join(' ').replace(/\s+/g, ' ').trim();
}

function extractRefDescription(ref: WixCmsReferencedProductRaw): {
  html: string;
  plain: string;
} {
  const plainFromHtml = stripHtmlToPlain(ref.plainDescription || '');
  if (plainFromHtml) {
    return {
      html: ref.plainDescription || `<p>${plainFromHtml}</p>`,
      plain: plainFromHtml
    };
  }
  if (typeof ref.description === 'string') {
    const plain = stripHtmlToPlain(ref.description);
    return { html: ref.description, plain };
  }
  if (ref.description && Array.isArray(ref.description.nodes)) {
    const plain = collectRichText(ref.description.nodes);
    return { html: plain ? `<p>${plain}</p>` : '', plain };
  }
  return { html: '', plain: '' };
}

function normalizeNameKey(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeWixStaticImageBase(rawUrl: string): string {
  const baseMatch = rawUrl.match(
    /^(https:\/\/static\.wixstatic\.com\/media\/[^/]+)/
  );
  return baseMatch ? baseMatch[1] : rawUrl;
}

function extractStoreMediaUrls(wp: WixStoreProductRaw): string[] {
  const rawItems = wp.media?.items?.length
    ? wp.media.items
    : wp.media?.mainMedia
      ? [wp.media.mainMedia]
      : [];
  const urls: string[] = [];

  for (const item of rawItems) {
    const isVideo =
      item.mediaType?.toLowerCase() === 'video' ||
      Boolean(item.video?.files && item.video.files.length > 0);

    if (isVideo) {
      const mp4Candidates = (item.video?.files ?? [])
        .filter((f) => {
          const url = f.url?.trim() || '';
          if (!url) return false;
          if (url.includes('/storyboard/') || url.endsWith('/hls')) return false;
          const fmt = (f.format || '').toLowerCase();
          return fmt === 'mp4' || (!fmt && /\.mp4(?:$|\?)/i.test(url));
        })
        .sort(
          (a, b) =>
            (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0)
        );

      const bestMp4 =
        mp4Candidates[0]?.url?.trim() ||
        (item.id && !item.id.startsWith('http')
          ? `https://video.wixstatic.com/video/${item.id}/480p/mp4/file.mp4`
          : '');

      if (!bestMp4) continue;

      let posterUrl = '';
      const stillId = item.video?.stillFrameMediaId?.trim() || '';
      if (stillId) {
        posterUrl = stillId.startsWith('http')
          ? normalizeWixStaticImageBase(stillId)
          : `https://static.wixstatic.com/media/${stillId}`;
      } else if (item.thumbnail?.url) {
        posterUrl = normalizeWixStaticImageBase(item.thumbnail.url);
      } else if (item.id && !item.id.startsWith('http')) {
        posterUrl = `https://static.wixstatic.com/media/${item.id}f000.jpg`;
      }

      urls.push(
        posterUrl
          ? `${bestMp4}#poster=${encodeURIComponent(posterUrl)}`
          : bestMp4
      );
      continue;
    }

    if (item.image?.url) {
      urls.push(normalizeWixStaticImageBase(item.image.url));
    } else if (
      item.id &&
      !item.id.startsWith('http') &&
      (item.id.includes('~mv2') || /\.(jpe?g|png|webp|gif|avif|svg)$/i.test(item.id))
    ) {
      urls.push(`https://static.wixstatic.com/media/${item.id}`);
    }
  }

  return Array.from(new Set(urls));
}

function extractRefMediaUrl(ref: WixCmsReferencedProductRaw): string | null {
  const uploadId = ref.media?.main?.uploadId || ref.media?.main?._id;
  if (uploadId && !uploadId.startsWith('http')) {
    return `https://static.wixstatic.com/media/${uploadId}`;
  }
  const wixImg = ref.media?.main?.image;
  if (wixImg) {
    const m = wixImg.match(/^wix:image:\/\/v1\/([^/]+)\//);
    if (m) return `https://static.wixstatic.com/media/${m[1]}`;
  }
  return null;
}

function inferTaxonomy(name: string): {
  masterCategory: string;
  subcategory: string;
  storePillar: StorePillar;
  sectors: SectorSlug[];
  leadEquivalency: string;
  normCompliance: string;
} {
  const lower = name.toLowerCase();
  if (lower.includes('vidrio emplomado')) {
    const mmMatch = name.match(/\b(8|10|12)\s*mm\b/i);
    const pb =
      mmMatch?.[1] === '12'
        ? '2.5 – 2.9 mm Pb'
        : mmMatch?.[1] === '10'
        ? '2.0 – 2.6 mm Pb'
        : '1.7 – 2.1 mm Pb';
    return {
      masterCategory: 'Blindaje Radiológico',
      subcategory: 'Vidrios Emplomados',
      storePillar: 'vidrios-emplomados',
      sectors: ['clinicas', 'dentistas', 'constructoras', 'laboratorios'],
      leadEquivalency: pb,
      normCompliance: 'NOM-229-SSA1-2002 / COFEPRIS'
    };
  }
  if (lower.includes('lamina de plomo') || lower.includes('lámina de plomo')) {
    return {
      masterCategory: 'Blindaje Radiológico',
      subcategory: 'Láminas de Plomo',
      storePillar: 'blindaje',
      sectors: ['constructoras', 'clinicas', 'dentistas'],
      leadEquivalency: '99.9% Pureza Pb',
      normCompliance: 'NOM-229-SSA1-2002 / COFEPRIS'
    };
  }
  return {
    masterCategory: 'Protección Radiológica',
    subcategory: 'Equipamiento Clínico',
    storePillar: 'catalogo-general',
    sectors: ['clinicas', 'dentistas', 'veterinarias'],
    leadEquivalency: '',
    normCompliance: 'Grado Médico ARXEM'
  };
}

function cloneCatalogProducts(): CatalogProduct[] {
  return CATALOG_PRODUCTS.map((p) => ({
    ...p,
    wixCategories: [...p.wixCategories],
    optionChoices: [...p.optionChoices],
    variants: p.variants.map((v) => ({ ...v })),
    media: [...p.media],
    sectors: [...p.sectors]
  }));
}

/**
 * Fetches live Wix Headless Stores products + Wix CMS `vidriosemplomados` USD items,
 * resolves the current Banxico USD->MXN rate (+0.080 MXN margin), and merges all
 * product metadata and converted MXN prices onto the ARXEM catalog.
 */
export async function fetchLiveCatalogWithWixAndBanxico(options?: {
  clientId?: string;
  banxicoToken?: string;
  marginMxn?: number;
}): Promise<LiveCatalogResult> {
  const clientId = options?.clientId?.trim() || DEFAULT_WIX_CLIENT_ID;
  const marginMxn =
    typeof options?.marginMxn === 'number' && Number.isFinite(options.marginMxn)
      ? options.marginMxn
      : DEFAULT_FX_MARGIN_MXN;

  const syncedAt = new Date().toISOString();
  const exchangeRate = await fetchBanxicoExchangeRate({
    banxicoToken: options?.banxicoToken,
    marginMxn
  });

  const products = cloneCatalogProducts();

  try {
    const accessToken = await getWixAnonymousToken(clientId);
    if (!accessToken) {
      return {
        products,
        exchangeRate,
        cmsUsdItemsCount: 0,
        syncedAt,
        source: 'static-fallback'
      };
    }

    const [cmsItems, storeProducts] = await Promise.all([
      fetchAllWixCmsGlassItems(accessToken),
      fetchAllWixStoreProducts(accessToken)
    ]);

    const byId = new Map<string, CatalogProduct>();
    const byName = new Map<string, CatalogProduct>();
    for (const p of products) {
      byId.set(p.id, p);
      byName.set(normalizeNameKey(p.name), p);
    }

    const wixInternalIdMap = new Map<string, WixStoreProductRaw>();
    const activeIds = new Set<string>();
    const hiddenIds = new Set<string>();

    // Pass 1: Sync non-price & catalog metadata from Wix Stores Reader v1
    for (const wp of storeProducts) {
      wixInternalIdMap.set(wp.id, wp);

      const canonicalId = wp.exportProductId || `Product_${wp.id}`;
      const existing =
        byId.get(canonicalId) ??
        (wp.name ? byName.get(normalizeNameKey(wp.name)) : undefined);

      if (wp.visible === false) {
        hiddenIds.add(canonicalId);
        if (existing) hiddenIds.add(existing.id);
        continue;
      }

      const storeMedia = extractStoreMediaUrls(wp);
      const liveInventory =
        wp.stock?.inventoryStatus === 'OUT_OF_STOCK' || wp.stock?.inStock === false
          ? 'OUT_OF_STOCK'
          : typeof wp.stock?.quantity === 'number' && wp.stock.quantity > 0
          ? String(wp.stock.quantity)
          : 'IN_STOCK';
      const livePrice =
        wp.priceData?.discountedPrice ?? wp.priceData?.price ?? 0;

      const visibleWixVars = (wp.variants ?? []).filter(
        (wv) => wv.variant?.visible !== false
      );

      if (existing) {
        activeIds.add(existing.id);
        existing.wixProductId = wp.id;
        if (wp.name) existing.name = wp.name;
        if (wp.description) {
          existing.descriptionHtml = wp.description;
          const plain = stripHtmlToPlain(wp.description);
          if (plain) existing.plainText = plain;
        }
        if (wp.brand) existing.brand = wp.brand;
        existing.inventory = liveInventory;
        if (wp.sku) existing.sku = wp.sku;
        if (typeof wp.weight === 'number' && wp.weight > 0) {
          existing.weight = wp.weight;
        }
        if (storeMedia.length > 0) existing.media = storeMedia;
        if (livePrice > 0) {
          existing.basePrice = Number(livePrice.toFixed(2));
          existing.wixStoreRawPrice = existing.basePrice;
        }

        // Full dynamic variant sync (supports added, removed, or hidden variants while keeping Pixel IDs stable)
        if (
          visibleWixVars.length > 1 ||
          (wp.manageVariants && visibleWixVars.length >= 1)
        ) {
          const prevVars = existing.variants;
          const usedPrevIds = new Set<string>();
          let maxSuffix = prevVars.reduce((maxVal, v) => {
            const tail = Number(v.id.split('-').pop());
            return Number.isFinite(tail) ? Math.max(maxVal, tail) : maxVal;
          }, 0);

          const rebuiltVariants: ProductVariant[] = visibleWixVars.map((wv, idx) => {
            const choiceLabel = Object.values(wv.choices ?? {})
              .join(' / ')
              .trim();
            const wvSku = (wv.variant?.sku ?? '').trim();

            let matched =
              (wvSku
                ? prevVars.find(
                    (ev) =>
                      !usedPrevIds.has(ev.id) &&
                      ev.sku &&
                      ev.sku.toLowerCase() === wvSku.toLowerCase()
                  )
                : undefined) ??
              (choiceLabel
                ? prevVars.find(
                    (ev) =>
                      !usedPrevIds.has(ev.id) &&
                      normalizeNameKey(ev.label) === normalizeNameKey(choiceLabel)
                  )
                : undefined);

            if (
              !matched &&
              prevVars.length === visibleWixVars.length &&
              prevVars[idx] &&
              !usedPrevIds.has(prevVars[idx].id)
            ) {
              matched = prevVars[idx];
            }

            const variantId = matched
              ? matched.id
              : `${existing.id}-${++maxSuffix}`;
            if (matched) usedPrevIds.add(matched.id);

            const vPrice =
              wv.variant?.priceData?.discountedPrice ??
              wv.variant?.priceData?.price ??
              matched?.price ??
              livePrice;
            const vInv = wv.stock
              ? wv.stock.inStock === false
                ? 'OUT_OF_STOCK'
                : typeof wv.stock.quantity === 'number' &&
                  wv.stock.quantity > 0
                ? String(wv.stock.quantity)
                : 'IN_STOCK'
              : matched?.inventory ?? liveInventory;
            const rawWixVarId =
              wp.manageVariants &&
              wv.id &&
              wv.id !== '00000000-0000-0000-0000-000000000000'
                ? wv.id
                : undefined;

            return {
              id: variantId,
              label:
                choiceLabel ||
                matched?.label ||
                wvSku ||
                `Opción ${idx + 1}`,
              price: Number((vPrice || 0).toFixed(2)),
              inventory: vInv,
              sku: wvSku || matched?.sku || '',
              weight:
                wv.variant?.weight && wv.variant.weight > 0
                  ? wv.variant.weight
                  : matched?.weight ?? existing.weight,
              ...(rawWixVarId ? { wixVariantId: rawWixVarId } : {})
            };
          });

          existing.variants = rebuiltVariants;
          existing.optionChoices = rebuiltVariants.map((v) => v.label);
          if (rebuiltVariants.length > 0) {
            existing.basePrice = Math.min(...rebuiltVariants.map((v) => v.price));
          }
        } else if (wp.manageVariants === false || visibleWixVars.length <= 1) {
          existing.variants = [];
          existing.optionChoices = [];
        }
      } else if (wp.name) {
        const taxonomy = inferTaxonomy(wp.name);
        const mappedVariants: ProductVariant[] =
          visibleWixVars.length > 1 ||
          (wp.manageVariants && visibleWixVars.length >= 1)
            ? visibleWixVars.map((wv, idx) => {
                const rawWixVarId =
                  wp.manageVariants &&
                  wv.id &&
                  wv.id !== '00000000-0000-0000-0000-000000000000'
                    ? wv.id
                    : undefined;
                return {
                  id: `${canonicalId}-${idx + 1}`,
                  label:
                    Object.values(wv.choices ?? {}).join(' / ') ||
                    wv.variant?.sku ||
                    `Opción ${idx + 1}`,
                  price: Number(
                    (
                      wv.variant?.priceData?.discountedPrice ??
                      wv.variant?.priceData?.price ??
                      livePrice
                    ).toFixed(2)
                  ),
                  inventory: wv.stock?.inStock === false ? 'OUT_OF_STOCK' : 'IN_STOCK',
                  sku: wv.variant?.sku ?? '',
                  weight: wv.variant?.weight ?? wp.weight ?? 1,
                  ...(rawWixVarId ? { wixVariantId: rawWixVarId } : {})
                };
              })
            : [];

        const computedBase =
          mappedVariants.length > 0
            ? Math.min(...mappedVariants.map((v) => v.price))
            : Number(livePrice.toFixed(2));

        const created: CatalogProduct = {
          id: canonicalId,
          wixProductId: wp.id,
          wixStoreRawPrice: computedBase,
          name: wp.name,
          descriptionHtml: wp.description ?? '',
          plainText: stripHtmlToPlain(wp.description ?? ''),
          wixCategories: [],
          ribbon: '',
          brand: wp.brand || 'ARXEM',
          basePrice: computedBase,
          inventory: liveInventory,
          sku: wp.sku || visibleWixVars[0]?.variant?.sku || '',
          weight: wp.weight || visibleWixVars[0]?.variant?.weight || 1,
          optionName: '',
          optionType: mappedVariants.length > 0 ? 'TEXT_CHOICES' : '',
          optionChoices: mappedVariants.map((v) => v.label),
          variants: mappedVariants,
          media: storeMedia,
          masterCategory: taxonomy.masterCategory,
          subcategory: taxonomy.subcategory,
          storePillar: taxonomy.storePillar,
          sectors: taxonomy.sectors,
          leadEquivalency: taxonomy.leadEquivalency,
          saleMode: 'both',
          rating: 4.9,
          reviewCount: 12,
          normCompliance: taxonomy.normCompliance
        };
        products.push(created);
        byId.set(created.id, created);
        byName.set(normalizeNameKey(created.name), created);
        activeIds.add(created.id);
      }
    }

    // Pass 2: Apply Wix CMS `vidriosemplomados` (linked product info + USD -> Banxico+0.080 MXN)
    const skuUsdMap = new Map<string, { usd: number; mxn: number }>();
    let cmsUsdItemsCount = 0;

    for (const item of cmsItems) {
      const data = item.data;
      if (!data || data._publishStatus === 'DRAFT') continue;

      const usdPrice = Number(
        data.precioEnUsd ?? data.precioUsd ?? data.priceUsd ?? 0
      );
      if (!(usdPrice > 0)) continue;

      cmsUsdItemsCount++;
      const mxnPrice = Number((usdPrice * exchangeRate.effectiveRate).toFixed(2));

      const rawRefs = Array.isArray(data.productos)
        ? data.productos
        : data.productos
        ? [data.productos]
        : [];

      const resolvedRefs: WixCmsReferencedProductRaw[] = rawRefs.map((r) => {
        if (typeof r === 'string') {
          const sp = wixInternalIdMap.get(r);
          return sp
            ? {
                _id: sp.id,
                handle: sp.exportProductId,
                name: sp.name,
                plainDescription: sp.description,
                brand: sp.brand,
                visible: sp.visible,
                inventory: {
                  availabilityStatus:
                    sp.stock?.inventoryStatus ??
                    (sp.stock?.inStock === false ? 'OUT_OF_STOCK' : 'IN_STOCK')
                },
                physicalProperties: {
                  shippingWeightRange: { minValue: sp.weight ?? 4 }
                }
              }
            : { _id: r };
        }
        return r;
      });

      if (resolvedRefs.length === 0) {
        resolvedRefs.push({ _id: item.id, name: data.title });
      }

      for (const ref of resolvedRefs) {
        const storeProd = ref._id ? wixInternalIdMap.get(ref._id) : undefined;
        if (ref.visible === false || storeProd?.visible === false) {
          continue;
        }

        const targetId =
          ref.handle ||
          storeProd?.exportProductId ||
          (ref._id ? `Product_${ref._id}` : `Product_${item.id}`);

        const linkedName = ref.name || storeProd?.name || data.title || '';
        const refDesc = extractRefDescription(ref);
        const linkedDescHtml = refDesc.html || storeProd?.description || '';
        const linkedPlain =
          refDesc.plain || stripHtmlToPlain(storeProd?.description || '');
        const linkedBrand =
          typeof ref.brand === 'string'
            ? ref.brand
            : ref.brand?.name || storeProd?.brand || 'ARXEM';
        const linkedInventory =
          ref.inventory?.availabilityStatus === 'OUT_OF_STOCK'
            ? 'OUT_OF_STOCK'
            : storeProd?.stock?.inventoryStatus === 'OUT_OF_STOCK'
            ? 'OUT_OF_STOCK'
            : 'IN_STOCK';
        const linkedWeight =
          ref.physicalProperties?.shippingWeightRange?.minValue ??
          storeProd?.weight ??
          storeProd?.variants?.[0]?.variant?.weight;
        const linkedSku =
          storeProd?.sku || storeProd?.variants?.[0]?.variant?.sku || '';
        const storeMedia = storeProd ? extractStoreMediaUrls(storeProd) : [];
        const refMedia = extractRefMediaUrl(ref);
        const finalMedia =
          storeMedia.length > 0 ? storeMedia : refMedia ? [refMedia] : [];

        const existing =
          byId.get(targetId) ??
          (linkedName ? byName.get(normalizeNameKey(linkedName)) : undefined);

        if (existing) {
          activeIds.add(existing.id);
          if (storeProd?.id || ref._id) {
            existing.wixProductId =
              storeProd?.id || ref._id || existing.wixProductId;
          }
          if (
            typeof existing.wixStoreRawPrice !== 'number' &&
            storeProd?.priceData?.price
          ) {
            existing.wixStoreRawPrice = Number(
              (storeProd.priceData.discountedPrice ?? storeProd.priceData.price).toFixed(2)
            );
          }
          if (linkedName) existing.name = linkedName;
          if (linkedDescHtml) existing.descriptionHtml = linkedDescHtml;
          if (linkedPlain) existing.plainText = linkedPlain;
          if (linkedBrand) existing.brand = linkedBrand;
          existing.inventory = linkedInventory;
          if (typeof linkedWeight === 'number' && linkedWeight > 0) {
            existing.weight = linkedWeight;
          }
          if (linkedSku) existing.sku = linkedSku;
          if (finalMedia.length > 0) existing.media = finalMedia;

          // Override MXN price exclusively from CMS USD * (Banxico + margin)
          existing.basePrice = mxnPrice;
          existing.priceUsd = usdPrice;
          existing.fxRateApplied = exchangeRate.effectiveRate;

          if (existing.sku) {
            skuUsdMap.set(existing.sku.trim().toUpperCase(), {
              usd: usdPrice,
              mxn: mxnPrice
            });
          }
        } else if (linkedName) {
          const taxonomy = inferTaxonomy(linkedName);
          const rawStorePrice =
            storeProd?.priceData?.discountedPrice ?? storeProd?.priceData?.price;
          const created: CatalogProduct = {
            id: targetId,
            wixProductId: storeProd?.id || ref._id,
            ...(typeof rawStorePrice === 'number' && rawStorePrice > 0
              ? { wixStoreRawPrice: Number(rawStorePrice.toFixed(2)) }
              : {}),
            name: linkedName,
            descriptionHtml: linkedDescHtml,
            plainText: linkedPlain,
            wixCategories: [],
            ribbon: '',
            brand: linkedBrand || 'Arxem',
            basePrice: mxnPrice,
            priceUsd: usdPrice,
            fxRateApplied: exchangeRate.effectiveRate,
            inventory: linkedInventory,
            sku: linkedSku,
            weight: typeof linkedWeight === 'number' ? linkedWeight : 4,
            optionName: '',
            optionType: '',
            optionChoices: [],
            variants: [],
            media: finalMedia,
            masterCategory: taxonomy.masterCategory,
            subcategory: taxonomy.subcategory,
            storePillar: 'vidrios-emplomados',
            sectors: taxonomy.sectors,
            leadEquivalency: taxonomy.leadEquivalency,
            saleMode: 'both',
            rating: 4.9,
            reviewCount: 15,
            normCompliance: taxonomy.normCompliance
          };
          products.push(created);
          byId.set(created.id, created);
          byName.set(normalizeNameKey(created.name), created);
          activeIds.add(created.id);

          if (created.sku) {
            skuUsdMap.set(created.sku.trim().toUpperCase(), {
              usd: usdPrice,
              mxn: mxnPrice
            });
          }
        }
      }
    }

    const rawFinalProducts =
      storeProducts.length > 0
        ? products.filter((p) => activeIds.has(p.id) && !hiddenIds.has(p.id))
        : products;
    const finalProducts = normalizeLeadGlassCatalog(rawFinalProducts);

    // Cross-sync matching SKUs on multi-variant products so standalone & variant views align
    if (skuUsdMap.size > 0) {
      for (const product of finalProducts) {
        if (!product.variants || product.variants.length === 0) continue;
        let touched = false;
        for (const variant of product.variants) {
          const skuKey = (variant.sku || '').trim().toUpperCase();
          if (!skuKey) continue;
          const usdMatch = skuUsdMap.get(skuKey);
          if (usdMatch) {
            variant.price = usdMatch.mxn;
            variant.priceUsd = usdMatch.usd;
            touched = true;
          }
        }
        if (touched) {
          product.basePrice = Math.min(...product.variants.map((v) => v.price));
          product.fxRateApplied = exchangeRate.effectiveRate;
        }
      }
    }

    // Build live Lead m² rates (derived from live catalog + optional Wix CMS collection `preciosplomo` / `costoplomom2`)
    const leadM2RatesMxn: Record<string, number> = { ...DEFAULT_LEAD_M2_RATES_MXN };
    const lpe12 = finalProducts.find((p) => p.sku.toUpperCase() === 'LPE12');
    const lpe125 = finalProducts.find((p) => p.sku.toUpperCase() === 'LPE125');
    const lpe122 = finalProducts.find((p) => p.sku.toUpperCase() === 'LPE122');
    if (lpe12 && lpe12.basePrice > 0) {
      leadM2RatesMxn['1'] = Number((lpe12.basePrice / 2).toFixed(2));
      leadM2RatesMxn['0.5'] = Number((leadM2RatesMxn['1'] * 0.54).toFixed(2));
    }
    if (lpe125 && lpe125.basePrice > 0) {
      leadM2RatesMxn['1.5'] = Number((lpe125.basePrice / 2).toFixed(2));
    }
    if (lpe122 && lpe122.basePrice > 0) {
      leadM2RatesMxn['2'] = Number((lpe122.basePrice / 2).toFixed(2));
      leadM2RatesMxn['2.5'] = Number(((leadM2RatesMxn['2'] / 2) * 2.5).toFixed(2));
      leadM2RatesMxn['3'] = Number(((leadM2RatesMxn['2'] / 2) * 3).toFixed(2));
    }

    const m2CollectionCandidates = [
      WIX_CMS_LEAD_M2_COLLECTION,
      'costoplomom2',
      'costoplomo'
    ];
    const m2Responses = await Promise.all(
      m2CollectionCandidates.map((colName) =>
        fetchJsonWithTimeout<{
          dataItems?: Array<{
            data?: Record<string, unknown>;
          }>;
        }>(
          'https://www.wixapis.com/wix-data/v2/items/query',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: accessToken
            },
            body: JSON.stringify({
              dataCollectionId: colName,
              query: { paging: { limit: 100, offset: 0 } },
              consistentRead: true
            })
          },
          2500
        )
      )
    );

    for (const m2Res of m2Responses) {
      const m2Items = m2Res?.dataItems ?? [];
      if (m2Items.length > 0) {
        for (const row of m2Items) {
          const d = row.data;
          if (!d || d._publishStatus === 'DRAFT') continue;
          const rawThick = String(
            d.grosor ?? d.espesor ?? d.espesorMm ?? d.title ?? ''
          )
            .replace(',', '.')
            .replace(/[^0-9.]/g, '');
          const thickNum = Number(rawThick);
          if (!(thickNum > 0)) continue;

          const usdVal = Number(
            d.precioEnUsd ?? d.costoUsd ?? d.costoM2Usd ?? d.priceUsd ?? 0
          );
          const mxnVal = Number(
            d.precioM2 ??
              d.costoPorM2 ??
              d.precioPorM2 ??
              d.costoM2 ??
              d.costo ??
              d.precio ??
              0
          );
          const finalRate =
            usdVal > 0
              ? Number((usdVal * exchangeRate.effectiveRate).toFixed(2))
              : mxnVal > 0
              ? Number(mxnVal.toFixed(2))
              : 0;

          if (finalRate > 0) {
            leadM2RatesMxn[String(Number(thickNum.toFixed(2)))] = finalRate;
          }
        }
        break;
      }
    }

    // Build live Glass m² rates (derived from live catalog + optional Wix CMS collection `preciosvidrio` / `costovidriom2`)
    const glassM2RatesMxn: Record<string, number> = {
      ...DEFAULT_GLASS_M2_RATES_MXN
    };
    const glassRefMap: Array<{
      key: string;
      fallbackThicknessKey?: string;
      sku: string;
      areaM2: number;
    }> = [
      {
        key: '8-china',
        fallbackThicknessKey: '8',
        sku: 'VE8C24',
        areaM2: 0.6096 * 0.9144
      },
      { key: '8-alemania', sku: 'VE8A.60', areaM2: 0.6 * 1.1 },
      {
        key: '10-china',
        fallbackThicknessKey: '10',
        sku: 'VE10C24',
        areaM2: 0.6096 * 0.6096
      },
      { key: '10-francia', sku: 'VE10F24', areaM2: 0.6096 * 0.6096 },
      {
        key: '12-china',
        fallbackThicknessKey: '12',
        sku: 'VE12C36',
        areaM2: 0.9144 * 0.9144
      }
    ];
    for (const ref of glassRefMap) {
      const prod = finalProducts.find(
        (p) => p.sku.trim().toUpperCase() === ref.sku
      );
      if (prod && prod.basePrice > 0) {
        const computedM2 = Math.round(prod.basePrice / ref.areaM2);
        glassM2RatesMxn[ref.key] = computedM2;
        if (ref.fallbackThicknessKey) {
          glassM2RatesMxn[ref.fallbackThicknessKey] = computedM2;
        }
      }
    }

    const glassM2Candidates = [
      WIX_CMS_GLASS_M2_COLLECTION,
      'costovidriom2',
      'vidriosm2'
    ];
    const glassM2Responses = await Promise.all(
      glassM2Candidates.map((colName) =>
        fetchJsonWithTimeout<{
          dataItems?: Array<{
            data?: Record<string, unknown>;
          }>;
        }>(
          'https://www.wixapis.com/wix-data/v2/items/query',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: accessToken
            },
            body: JSON.stringify({
              dataCollectionId: colName,
              query: { paging: { limit: 100, offset: 0 } },
              consistentRead: true
            })
          },
          2500
        )
      )
    );

    for (const gRes of glassM2Responses) {
      const gItems = gRes?.dataItems ?? [];
      if (gItems.length > 0) {
        for (const row of gItems) {
          const d = row.data;
          if (!d || d._publishStatus === 'DRAFT') continue;
          const rawThick = String(
            d.grosor ?? d.espesor ?? d.espesorMm ?? d.title ?? ''
          )
            .replace(',', '.')
            .replace(/[^0-9.]/g, '');
          const thickNum = Math.round(Number(rawThick));
          if (!(thickNum > 0)) continue;

          const rawOrigin = String(d.origen ?? d.pais ?? '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();

          const usdVal = Number(
            d.precioEnUsd ?? d.costoUsd ?? d.costoM2Usd ?? d.priceUsd ?? 0
          );
          const mxnVal = Number(
            d.precioM2 ??
              d.costoPorM2 ??
              d.precioPorM2 ??
              d.costoM2 ??
              d.costo ??
              d.precio ??
              0
          );
          const finalRate =
            usdVal > 0
              ? Number((usdVal * exchangeRate.effectiveRate).toFixed(2))
              : mxnVal > 0
              ? Number(mxnVal.toFixed(2))
              : 0;

          if (finalRate > 0) {
            if (rawOrigin) {
              glassM2RatesMxn[`${thickNum}-${rawOrigin}`] = finalRate;
              if (rawOrigin === 'china') {
                glassM2RatesMxn[String(thickNum)] = finalRate;
              }
            } else {
              glassM2RatesMxn[String(thickNum)] = finalRate;
              glassM2RatesMxn[`${thickNum}-china`] = finalRate;
            }
          }
        }
        break;
      }
    }

    return {
      products: finalProducts,
      exchangeRate,
      leadM2RatesMxn,
      glassM2RatesMxn,
      cmsUsdItemsCount,
      syncedAt,
      source: 'wix-headless'
    };
  } catch {
    return {
      products: normalizeLeadGlassCatalog(products),
      exchangeRate,
      leadM2RatesMxn: { ...DEFAULT_LEAD_M2_RATES_MXN },
      glassM2RatesMxn: { ...DEFAULT_GLASS_M2_RATES_MXN },
      cmsUsdItemsCount: 0,
      syncedAt,
      source: 'static-fallback'
    };
  }
}
