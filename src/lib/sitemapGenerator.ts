import { slugifyProduct } from './catalogFeed.js';
import { STORE_COLLECTIONS } from './storeUrl.js';
import {
  DEFAULT_FX_MARGIN_MXN,
  DEFAULT_WIX_CLIENT_ID,
  fetchLiveCatalogWithWixAndBanxico
} from './wixHeadless.js';

export const DEFAULT_SITEMAP_SITE_URL = 'https://arxem.mx';
export const PRODUCT_SITEMAP_BRAND = 'ARXEM Protección contra Rayos X';

export type SitemapGroupType =
  | 'index'
  | 'pages'
  | 'landings'
  | 'categorias'
  | 'industrias'
  | 'productos';

function todayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

function xmlEscape(str = ''): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildUrlEntry(
  loc: string,
  lastmod: string,
  changefreq: 'daily' | 'weekly' | 'monthly',
  priority: string
): string {
  return [
    '  <url>',
    `    <loc>${xmlEscape(loc)}</loc>`,
    `    <lastmod>${lastmod}</lastmod>`,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    '  </url>'
  ].join('\n');
}

function wrapUrlset(entries: string[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>'
  ].join('\n');
}

export function generateSitemapIndexXml(siteUrl: string): string {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  const lastmod = todayIsoDate();
  const subSitemaps = [
    'sitemap-pages.xml',
    'sitemap-landings.xml',
    'sitemap-categorias.xml',
    'sitemap-industrias.xml',
    'sitemap-productos.xml'
  ];

  const entries = subSitemaps.map((file) =>
    [
      '  <sitemap>',
      `    <loc>${xmlEscape(`${cleanSite}/${file}`)}</loc>`,
      `    <lastmod>${lastmod}</lastmod>`,
      '  </sitemap>'
    ].join('\n')
  );

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</sitemapindex>'
  ].join('\n');
}

export function generatePagesSitemapXml(siteUrl: string): string {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  const lastmod = todayIsoDate();
  const pages: Array<{
    path: string;
    changefreq: 'daily' | 'weekly' | 'monthly';
    priority: string;
  }> = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/tienda', changefreq: 'daily', priority: '0.9' },
    { path: '/nosotros', changefreq: 'monthly', priority: '0.7' },
    { path: '/contacto', changefreq: 'monthly', priority: '0.7' }
  ];

  return wrapUrlset(
    pages.map((p) =>
      buildUrlEntry(`${cleanSite}${p.path}`, lastmod, p.changefreq, p.priority)
    )
  );
}

export function generateLandingsSitemapXml(siteUrl: string): string {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  const lastmod = todayIsoDate();
  const landings: Array<{
    path: string;
    changefreq: 'daily' | 'weekly' | 'monthly';
    priority: string;
  }> = [
    { path: '/vidrio-personalizado', changefreq: 'weekly', priority: '0.9' },
    { path: '/blindaje-personalizado', changefreq: 'weekly', priority: '0.9' },
    { path: '/industrias', changefreq: 'weekly', priority: '0.8' }
  ];

  return wrapUrlset(
    landings.map((l) =>
      buildUrlEntry(`${cleanSite}${l.path}`, lastmod, l.changefreq, l.priority)
    )
  );
}

export function generateCategoriasSitemapXml(siteUrl: string): string {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  const lastmod = todayIsoDate();

  const categoryEntries = STORE_COLLECTIONS.filter((c) => c.id !== 'all').map(
    (col) => {
      const highPriority =
        col.id === 'vidrios-emplomados' ||
        col.id === 'lamina-de-plomo' ||
        col.id === 'proteccion-radiologica';
      return buildUrlEntry(
        `${cleanSite}/tienda/${col.id}`,
        lastmod,
        'daily',
        highPriority ? '0.9' : '0.8'
      );
    }
  );

  return wrapUrlset(categoryEntries);
}

export function generateIndustriasSitemapXml(siteUrl: string): string {
  const cleanSite = siteUrl.replace(/\/+$/, '');
  const lastmod = todayIsoDate();
  const industrySlugs = [
    'dentistas',
    'clinicas',
    'veterinarias',
    'constructoras',
    'laboratorios'
  ];

  return wrapUrlset(
    industrySlugs.map((slug) =>
      buildUrlEntry(`${cleanSite}/industrias/${slug}`, lastmod, 'weekly', '0.8')
    )
  );
}

export async function generateProductosSitemapXml(options: {
  siteUrl: string;
  clientId?: string;
  banxicoToken?: string;
  marginMxn?: number;
}): Promise<string> {
  const cleanSite = options.siteUrl.replace(/\/+$/, '');
  const lastmod = todayIsoDate();

  const liveCatalog = await fetchLiveCatalogWithWixAndBanxico({
    clientId: options.clientId || DEFAULT_WIX_CLIENT_ID,
    banxicoToken: options.banxicoToken,
    marginMxn:
      typeof options.marginMxn === 'number' && Number.isFinite(options.marginMxn)
        ? options.marginMxn
        : DEFAULT_FX_MARGIN_MXN
  });

  const seenUrls = new Set<string>();
  const entries: string[] = [];

  for (const product of liveCatalog.products) {
    const slug = slugifyProduct(product);
    const fullLoc = `${cleanSite}/producto/${slug}`;
    if (seenUrls.has(fullLoc)) continue;
    seenUrls.add(fullLoc);

    const imageUrl = (product.media?.[0] || '').trim();
    const productTitle = `${product.name} | ${PRODUCT_SITEMAP_BRAND}`;
    const rawCaption = (
      product.plainText ||
      `${product.name} — ${product.subcategory || product.masterCategory}`
    )
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);

    const lines = [
      '  <url>',
      `    <loc>${xmlEscape(fullLoc)}</loc>`,
      `    <lastmod>${lastmod}</lastmod>`,
      '    <changefreq>daily</changefreq>',
      '    <priority>0.85</priority>'
    ];

    if (imageUrl) {
      lines.push(
        '    <image:image>',
        `      <image:loc>${xmlEscape(imageUrl)}</image:loc>`,
        `      <image:title>${xmlEscape(productTitle)}</image:title>`,
        `      <image:caption>${xmlEscape(`${rawCaption} — ${PRODUCT_SITEMAP_BRAND}`)}</image:caption>`,
        '    </image:image>'
      );
    }

    lines.push('  </url>');
    entries.push(lines.join('\n'));
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...entries,
    '</urlset>'
  ].join('\n');
}

export async function generateArxemSitemapXml(options: {
  type?: string;
  siteUrl?: string;
  clientId?: string;
  banxicoToken?: string;
  marginMxn?: number;
}): Promise<string> {
  const siteUrl = (options.siteUrl || DEFAULT_SITEMAP_SITE_URL).replace(
    /\/+$/,
    ''
  );
  const rawType = (options.type || 'index').toLowerCase().trim();

  switch (rawType) {
    case 'pages':
    case 'paginas':
      return generatePagesSitemapXml(siteUrl);
    case 'landings':
      return generateLandingsSitemapXml(siteUrl);
    case 'categorias':
    case 'categories':
      return generateCategoriasSitemapXml(siteUrl);
    case 'industrias':
    case 'industries':
      return generateIndustriasSitemapXml(siteUrl);
    case 'productos':
    case 'products':
      return generateProductosSitemapXml({
        siteUrl,
        clientId: options.clientId,
        banxicoToken: options.banxicoToken,
        marginMxn: options.marginMxn
      });
    case 'index':
    default:
      return generateSitemapIndexXml(siteUrl);
  }
}
