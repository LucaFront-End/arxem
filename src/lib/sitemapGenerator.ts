import { slugifyProduct } from './catalogFeed.js';
import { getPrimaryProductImage } from './productMedia.js';
import { STORE_COLLECTIONS } from './storeUrl.js';
import {
  DEFAULT_FX_MARGIN_MXN,
  DEFAULT_WIX_CLIENT_ID,
  fetchLiveCatalogWithWixAndBanxico
} from './wixHeadless.js';

export const DEFAULT_SITEMAP_SITE_URL = 'https://www.arxem.mx';
export const PRODUCT_SITEMAP_BRAND = 'ARXEM Protección contra Rayos X';

export type SitemapGroupType =
  | 'index'
  | 'pages'
  | 'landings'
  | 'zonas'
  | 'tiendas'
  | 'vidrios'
  | 'laminas'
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
    'sitemap-zonas.xml',
    'sitemap-tiendas.xml',
    'sitemap-vidrios.xml',
    'sitemap-laminas.xml',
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
    { path: '/zonas', changefreq: 'daily', priority: '0.8' },
    { path: '/nosotros', changefreq: 'monthly', priority: '0.7' },
    { path: '/contacto', changefreq: 'monthly', priority: '0.7' },
    { path: '/politica-de-envios', changefreq: 'monthly', priority: '0.6' },
    { path: '/politica-de-devoluciones', changefreq: 'monthly', priority: '0.6' },
    { path: '/aviso-de-privacidad', changefreq: 'monthly', priority: '0.6' }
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

    const imageUrl = getPrimaryProductImage(product.media).trim();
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

async function generateSupabaseDynamicSitemapXml(options: {
  siteUrl: string;
  tableName: string;
  routePrefix: 'ciudades' | 'tiendas' | 'vidrios' | 'laminas';
  baseEntryPath: string;
}): Promise<string> {
  const cleanSite = options.siteUrl.replace(/\/+$/, '');
  const lastmod = todayIsoDate();
  const procEnv =
    (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } })
      .process?.env || {};

  const supabaseUrl = (
    procEnv.NEXT_PUBLIC_SUPABASE_URL ||
    procEnv.VITE_SUPABASE_URL ||
    procEnv.SUPABASE_URL ||
    'https://bitcvzphlosgdkvzdsew.supabase.co'
  ).trim();
  const supabaseKey = (
    procEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    procEnv.VITE_SUPABASE_PUBLISHABLE_KEY ||
    procEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    procEnv.VITE_SUPABASE_ANON_KEY ||
    procEnv.SUPABASE_ANON_KEY ||
    'sb_publishable_Rus8EpxHMbTZOOnKY90eMA_QHa2EC3z'
  ).trim();

  const entries: string[] = [
    buildUrlEntry(`${cleanSite}${options.baseEntryPath}`, lastmod, 'daily', '0.8')
  ];

  if (!supabaseUrl || !supabaseKey) {
    return wrapUrlset(entries);
  }

  try {
    const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/${encodeURIComponent(
      options.tableName
    )}?select=*&limit=2000`;
    const reqHeaders: Record<string, string> = {
      apikey: supabaseKey,
      Accept: 'application/json'
    };
    if (!supabaseKey.startsWith('sb_publishable_')) {
      reqHeaders.Authorization = `Bearer ${supabaseKey}`;
    }
    const res = await fetch(endpoint, { headers: reqHeaders });
    if (!res.ok) {
      return wrapUrlset(entries);
    }

    const rows = (await res.json()) as Array<Record<string, unknown>>;
    if (!Array.isArray(rows)) {
      return wrapUrlset(entries);
    }

    const seen = new Set<string>();
    for (const row of rows) {
      const status = String(
        row.status ?? row.estado_publicacion ?? row.Status ?? ''
      )
        .trim()
        .toLowerCase();
      if (
        status === 'draft' ||
        status === 'borrador' ||
        status === 'inactive' ||
        status === 'inactivo' ||
        status === 'archived'
      ) {
        continue;
      }

      const rawActive = row.activo ?? row.Activo ?? row.is_active ?? row.published;
      if (
        rawActive === false ||
        String(rawActive ?? '')
          .trim()
          .toLowerCase() === 'false' ||
        String(rawActive ?? '').trim() === '0'
      ) {
        continue;
      }

      const rawSlug = String(
        row.slug ?? row.Slug ?? row.url ?? row.URL ?? row.ruta ?? ''
      ).trim();
      const cleanSlug = rawSlug
        .replace(/^https?:\/\/[^/]+/i, '')
        .replace(
          /^\/?(ciudades|tiendas|tienda|vidrios|vidrio-personalizado|laminas|blindaje-personalizado|zonas|landing)\//i,
          ''
        )
        .replace(/^\/+|\/+$/g, '')
        .toLowerCase();

      if (!cleanSlug || seen.has(cleanSlug)) continue;
      seen.add(cleanSlug);

      const rawUpdated = String(
        row.updated_at ?? row['Updated At'] ?? row.created_at ?? ''
      ).trim();
      const rowDate = /^\d{4}-\d{2}-\d{2}/.test(rawUpdated)
        ? rawUpdated.slice(0, 10)
        : lastmod;

      entries.push(
        buildUrlEntry(
          `${cleanSite}/${options.routePrefix}/${cleanSlug}`,
          rowDate,
          'weekly',
          '0.8'
        )
      );
    }
  } catch {
    // Return base hub entry if Supabase REST is temporarily unreachable
  }

  return wrapUrlset(entries);
}

export async function generateZonasSitemapXml(siteUrl: string): Promise<string> {
  const procEnv =
    (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } })
      .process?.env || {};
  const tableName = (
    procEnv.NEXT_PUBLIC_SUPABASE_LANDINGS_TABLE ||
    procEnv.VITE_SUPABASE_LANDINGS_TABLE ||
    procEnv.SUPABASE_LANDINGS_TABLE ||
    'LANDING SEO'
  )
    .replace(/^"|"$/g, '')
    .trim();

  return generateSupabaseDynamicSitemapXml({
    siteUrl,
    tableName,
    routePrefix: 'ciudades',
    baseEntryPath: '/zonas'
  });
}

export async function generateTiendasSitemapXml(siteUrl: string): Promise<string> {
  const procEnv =
    (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } })
      .process?.env || {};
  const tableName = (
    procEnv.NEXT_PUBLIC_SUPABASE_TIENDAS_TABLE ||
    procEnv.VITE_SUPABASE_TIENDAS_TABLE ||
    procEnv.SUPABASE_TIENDAS_TABLE ||
    'Tienda Dinamicas'
  )
    .replace(/^"|"$/g, '')
    .trim();

  return generateSupabaseDynamicSitemapXml({
    siteUrl,
    tableName,
    routePrefix: 'tiendas',
    baseEntryPath: '/zonas?tab=tiendas'
  });
}

export async function generateVidriosSitemapXml(siteUrl: string): Promise<string> {
  const procEnv =
    (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } })
      .process?.env || {};
  const tableName = (
    procEnv.NEXT_PUBLIC_SUPABASE_VIDRIOS_TABLE ||
    procEnv.VITE_SUPABASE_VIDRIOS_TABLE ||
    procEnv.SUPABASE_VIDRIOS_TABLE ||
    'Vidrios Emplomados Landing'
  )
    .replace(/^"|"$/g, '')
    .trim();

  return generateSupabaseDynamicSitemapXml({
    siteUrl,
    tableName,
    routePrefix: 'vidrios',
    baseEntryPath: '/zonas?tab=vidrios'
  });
}

export async function generateLaminasSitemapXml(siteUrl: string): Promise<string> {
  const procEnv =
    (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } })
      .process?.env || {};
  const tableName = (
    procEnv.NEXT_PUBLIC_SUPABASE_LAMINAS_TABLE ||
    procEnv.VITE_SUPABASE_LAMINAS_TABLE ||
    procEnv.SUPABASE_LAMINAS_TABLE ||
    'Landing de Laminas de plomo'
  )
    .replace(/^"|"$/g, '')
    .trim();

  return generateSupabaseDynamicSitemapXml({
    siteUrl,
    tableName,
    routePrefix: 'laminas',
    baseEntryPath: '/zonas?tab=laminas'
  });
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
    case 'zonas':
    case 'ciudades':
      return generateZonasSitemapXml(siteUrl);
    case 'tiendas':
    case 'tienda':
      return generateTiendasSitemapXml(siteUrl);
    case 'vidrios':
    case 'vidrio':
      return generateVidriosSitemapXml(siteUrl);
    case 'laminas':
    case 'lamina':
      return generateLaminasSitemapXml(siteUrl);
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
