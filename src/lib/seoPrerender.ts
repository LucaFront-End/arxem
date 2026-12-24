import {
  BRAND_SUFFIX,
  DEFAULT_SITE_ORIGIN,
  PRINCIPAL_SEO_MAP,
  resolveSeoMetadata,
  type SeoMetadataEntry
} from './seoConfig';
import {
  DEFAULT_STORE_FILTER,
  STORE_COLLECTIONS,
  type StoreCollectionId
} from './storeUrl';
import {
  CATALOG_PRODUCTS,
  type CatalogProduct,
  type SectorSlug
} from '../data/catalogData';
import { INDUSTRY_SECTORS } from '../data/taxonomyData';
import { slugifyProduct } from './catalogFeed';
import {
  DEFAULT_FX_MARGIN_MXN,
  DEFAULT_WIX_CLIENT_ID,
  DEFAULT_WIX_SITE_ID,
  fetchLiveCatalogWithWixAndBanxico
} from './wixHeadless';
import {
  POLICY_META_BY_ROUTE,
  buildFallbackPolicyDocument,
  queryAndSyncWixPolicyCollection
} from './wixPolicies';
import {
  buildCityFaqItems,
  buildGlassFaqItems,
  buildLandingFaqItems,
  formatLandingUbicacion,
  normalizeLandingData,
  type DynamicLandingEntry,
  type DynamicLandingKind
} from './landingService';
import type { ActiveRoute } from '../components/Navbar';

export interface PrerenderPageOutput {
  /** Relative file path inside dist/, e.g. "index.html" or "tienda/index.html" */
  fileRelPath: string;
  /** Stats bucket key */
  group:
    | 'pages'
    | 'categories'
    | 'industries'
    | 'products'
    | 'ciudades'
    | 'tiendas'
    | 'vidrios'
    | 'laminas';
  html: string;
}

export interface PrerenderResult {
  origin: string;
  pages: PrerenderPageOutput[];
  counts: Record<PrerenderPageOutput['group'], number>;
}

function getProcEnv(key: string): string {
  const proc = (
    globalThis as unknown as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process;
  return proc?.env?.[key]?.trim() ?? '';
}

function escapeHtml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeJsonLd(payload: Record<string, unknown>): string {
  return JSON.stringify(payload).replace(/</g, '\\u003c');
}

function normalizeOrigin(raw: string): string {
  const cleaned = (raw || DEFAULT_SITE_ORIGIN).replace(/\/+$/, '');
  if (cleaned === 'https://arxem.mx' || cleaned === 'http://arxem.mx') {
    return 'https://www.arxem.mx';
  }
  return cleaned;
}

async function fetchSupabaseTableEntries(
  tableName: string,
  kind: DynamicLandingKind
): Promise<DynamicLandingEntry[]> {
  const supabaseUrl = (
    getProcEnv('NEXT_PUBLIC_SUPABASE_URL') ||
    getProcEnv('VITE_SUPABASE_URL') ||
    getProcEnv('SUPABASE_URL') ||
    'https://bitcvzphlosgdkvzdsew.supabase.co'
  ).replace(/\/+$/, '');

  const supabaseKey =
    getProcEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') ||
    getProcEnv('VITE_SUPABASE_PUBLISHABLE_KEY') ||
    getProcEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') ||
    getProcEnv('VITE_SUPABASE_ANON_KEY') ||
    getProcEnv('SUPABASE_ANON_KEY') ||
    'sb_publishable_Rus8EpxHMbTZOOnKY90eMA_QHa2EC3z';

  const entries: DynamicLandingEntry[] = [];
  const seen = new Set<string>();
  const pageSize = 1000;

  for (let pageIdx = 0; pageIdx < 10; pageIdx++) {
    const offset = pageIdx * pageSize;
    const endpoint = `${supabaseUrl}/rest/v1/${encodeURIComponent(
      tableName
    )}?select=*&limit=${pageSize}&offset=${offset}`;
    const headers: Record<string, string> = {
      apikey: supabaseKey,
      Accept: 'application/json'
    };
    if (!supabaseKey.startsWith('sb_publishable_')) {
      headers.Authorization = `Bearer ${supabaseKey}`;
    }

    try {
      const res = await fetch(endpoint, { headers });
      if (!res.ok) {
        console.warn(
          `[seo-prerender] Supabase "${tableName}" returned HTTP ${res.status}`
        );
        break;
      }
      const rows = (await res.json()) as Array<Record<string, unknown>>;
      if (!Array.isArray(rows) || rows.length === 0) break;

      for (const row of rows) {
        const entry = normalizeLandingData(row, kind);
        if (!entry || !entry.slug || seen.has(entry.slug)) continue;
        seen.add(entry.slug);
        entries.push(entry);
      }

      if (rows.length < pageSize) break;
    } catch (err) {
      console.warn(
        `[seo-prerender] Error fetching Supabase "${tableName}":`,
        err instanceof Error ? err.message : err
      );
      break;
    }
  }

  return entries;
}

function buildSemanticBodyHtml(params: {
  eyebrow?: string;
  heading: string;
  subheading?: string;
  bodyParagraph?: string;
  bullets?: string[];
  faqs?: Array<{ question: string; answer: string }>;
}): string {
  const parts: string[] = ['<main class="arxem-prerender-seo">'];

  if (params.eyebrow) {
    parts.push(`<p class="arxem-seo-eyebrow">${escapeHtml(params.eyebrow)}</p>`);
  }

  parts.push(`<h1>${escapeHtml(params.heading)}</h1>`);

  if (params.subheading) {
    parts.push(`<p>${escapeHtml(params.subheading)}</p>`);
  }

  if (params.bodyParagraph) {
    parts.push(`<p>${escapeHtml(params.bodyParagraph)}</p>`);
  }

  if (params.bullets && params.bullets.length > 0) {
    parts.push('<ul>');
    for (const item of params.bullets) {
      parts.push(`<li>${escapeHtml(item)}</li>`);
    }
    parts.push('</ul>');
  }

  if (params.faqs && params.faqs.length > 0) {
    parts.push('<section aria-label="Preguntas frecuentes"><h2>Preguntas Frecuentes</h2>');
    for (const faq of params.faqs) {
      parts.push(
        `<article><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></article>`
      );
    }
    parts.push('</section>');
  }

  parts.push(
    '<nav aria-label="Navegación principal ARXEM">',
    '<a href="/">Inicio</a> · ',
    '<a href="/tienda">Tienda de Radiología</a> · ',
    '<a href="/vidrio-personalizado">Vidrios Emplomados a Medida</a> · ',
    '<a href="/blindaje-personalizado">Calculadora de Láminas de Plomo</a> · ',
    '<a href="/industrias">Soluciones por Industria</a> · ',
    '<a href="/zonas">Cobertura en México</a> · ',
    '<a href="/contacto">Contacto</a> · ',
    '<a href="/politica-de-envios">Política de Envíos</a> · ',
    '<a href="/politica-de-devoluciones">Devoluciones</a> · ',
    '<a href="/aviso-de-privacidad">Aviso de Privacidad</a>',
    '</nav>',
    '</main>'
  );

  return parts.join('');
}

function injectSeoIntoTemplate(
  templateHtml: string,
  seo: SeoMetadataEntry,
  origin: string,
  bodyHtml: string
): string {
  const cleanOrigin = normalizeOrigin(origin);
  const canonicalUrl = `${cleanOrigin}${seo.canonicalPath}`;
  const keywords = [seo.primaryKeyword, ...seo.secondaryKeywords]
    .filter(Boolean)
    .join(', ');
  const ogImage = seo.ogImage
    ? seo.ogImage.startsWith('http')
      ? seo.ogImage
      : `${cleanOrigin}${seo.ogImage}`
    : `${cleanOrigin}/products/orbit-01-vidrio.png`;

  const headTags = [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
    keywords
      ? `<meta name="keywords" content="${escapeHtml(keywords)}" />`
      : '',
    `<meta name="robots" content="${escapeHtml(seo.robots || 'index, follow')}" />`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}" />`,
    `<meta property="og:type" content="${escapeHtml(seo.ogType || 'website')}" />`,
    `<meta property="og:locale" content="es_MX" />`,
    `<meta property="og:site_name" content="${escapeHtml(BRAND_SUFFIX)}" />`,
    `<meta property="og:image" content="${escapeHtml(ogImage)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}" />`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`,
    seo.jsonLd
      ? `<script id="arxem-seo-jsonld" type="application/ld+json">${serializeJsonLd(seo.jsonLd)}</script>`
      : '',
    `<style id="arxem-prerender-style">.arxem-prerender-seo{opacity:0;animation:arxemSeoReveal .15s ease .45s forwards;max-width:960px;margin:0 auto;padding:48px 20px;font-family:system-ui,-apple-system,sans-serif;color:#0D1117;line-height:1.6}.arxem-prerender-seo h1{font-size:2rem;line-height:1.15;margin:0 0 16px}.arxem-prerender-seo h2{font-size:1.35rem;margin:28px 0 12px}.arxem-prerender-seo h3{font-size:1.05rem;margin:16px 0 6px}.arxem-prerender-seo nav{margin-top:32px;padding-top:16px;border-top:1px solid rgba(13,17,23,.12);font-size:.9rem}.arxem-prerender-seo a{color:#0052FF;text-decoration:none}.arxem-seo-eyebrow{font-size:.75rem;text-transform:uppercase;letter-spacing:.16em;color:#0052FF;font-weight:700}@keyframes arxemSeoReveal{to{opacity:1}}</style>`
  ]
    .filter(Boolean)
    .join('\n    ');

  let html = templateHtml
    .replace(/<title>[\s\S]*?<\/title>\s*/gi, '')
    .replace(/<meta\s+[^>]*name=["'](?:description|keywords|robots|twitter:[^"']+)["'][^>]*>\s*/gi, '')
    .replace(/<meta\s+[^>]*property=["']og:[^"']+["'][^>]*>\s*/gi, '')
    .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*>\s*/gi, '')
    .replace(/<script\s+[^>]*id=["']arxem-seo-jsonld["'][^>]*>[\s\S]*?<\/script>\s*/gi, '')
    .replace(/<style\s+[^>]*id=["']arxem-prerender-style["'][^>]*>[\s\S]*?<\/style>\s*/gi, '');

  html = html.replace('</head>', `    ${headTags}\n  </head>`);
  html = html.replace(
    /<div\s+id=["']root["']\s*>\s*<\/div>/i,
    `<div id="root">${bodyHtml}</div>`
  );

  return html;
}

function routePathToFileRelPath(routePath: string): string {
  const cleaned = routePath.replace(/^\/+|\/+$/g, '');
  return cleaned ? `${cleaned}/index.html` : 'index.html';
}

export async function generateStaticSeoPages(
  templateHtml: string
): Promise<PrerenderResult> {
  const origin = normalizeOrigin(getProcEnv('PUBLIC_SITE_URL') || DEFAULT_SITE_ORIGIN);
  const rawMarginEnv = getProcEnv('FX_MARGIN_MXN');
  const parsedMargin = rawMarginEnv !== '' ? Number(rawMarginEnv) : NaN;
  const marginMxn =
    Number.isFinite(parsedMargin) && parsedMargin >= 0
      ? parsedMargin
      : DEFAULT_FX_MARGIN_MXN;

  const [liveCatalogRes, ciudades, tiendas, vidrios, laminas] = await Promise.all([
    fetchLiveCatalogWithWixAndBanxico({
      clientId: getProcEnv('WIX_CLIENT_ID') || DEFAULT_WIX_CLIENT_ID,
      banxicoToken: getProcEnv('BANXICO_TOKEN') || undefined,
      marginMxn
    }).catch((err) => {
      console.warn(
        '[seo-prerender] Live Wix catalog unavailable, falling back to local catalogData:',
        err instanceof Error ? err.message : err
      );
      return null;
    }),
    fetchSupabaseTableEntries(
      getProcEnv('NEXT_PUBLIC_SUPABASE_LANDINGS_TABLE') ||
        getProcEnv('VITE_SUPABASE_LANDINGS_TABLE') ||
        'LANDING SEO',
      'ciudad'
    ),
    fetchSupabaseTableEntries(
      getProcEnv('NEXT_PUBLIC_SUPABASE_TIENDAS_TABLE') ||
        getProcEnv('VITE_SUPABASE_TIENDAS_TABLE') ||
        'Tienda Dinamicas',
      'tienda'
    ),
    fetchSupabaseTableEntries(
      getProcEnv('NEXT_PUBLIC_SUPABASE_VIDRIOS_TABLE') ||
        getProcEnv('VITE_SUPABASE_VIDRIOS_TABLE') ||
        'Vidrios Emplomados Landing',
      'vidrio'
    ),
    fetchSupabaseTableEntries(
      getProcEnv('NEXT_PUBLIC_SUPABASE_LAMINAS_TABLE') ||
        getProcEnv('VITE_SUPABASE_LAMINAS_TABLE') ||
        'Landing de Laminas de plomo',
      'lamina'
    )
  ]);

  const products: CatalogProduct[] =
    liveCatalogRes && Array.isArray(liveCatalogRes.products) && liveCatalogRes.products.length > 0
      ? liveCatalogRes.products
      : CATALOG_PRODUCTS;

  const pagesMap = new Map<string, PrerenderPageOutput>();
  const defaultProd =
    products.find((p) => p.id.includes('b2c5150a')) || products[0] || CATALOG_PRODUCTS[0];

  const registerPage = (
    routePath: string,
    group: PrerenderPageOutput['group'],
    seo: SeoMetadataEntry,
    bodyHtml: string
  ) => {
    const fileRelPath = routePathToFileRelPath(routePath);
    if (pagesMap.has(fileRelPath)) return;
    pagesMap.set(fileRelPath, {
      fileRelPath,
      group,
      html: injectSeoIntoTemplate(templateHtml, seo, origin, bodyHtml)
    });
  };

  // 1. Core Static Pages & Hub Aliases
  const staticRoutes: Array<{
    path: string;
    activeRoute: ActiveRoute;
    heading: string;
    subheading: string;
    bullets?: string[];
  }> = [
    {
      path: '/',
      activeRoute: 'home',
      heading: 'Claridad que detiene la radiación — ARXEM Protección contra Rayos X',
      subheading: PRINCIPAL_SEO_MAP.home.description,
      bullets: [
        'Vidrios Emplomados de 0.5 mm, 0.8 mm, 8 mm, 10 mm y 12 mm (NOM-229-SSA1-2002)',
        'Láminas y Rollos de Plomo Electrolítico al 99.9% de Pureza',
        'Mandiles, Collarines, Lentes y Guantes Emplomados para Rayos X',
        'Envíos en caja de madera estructural a los 32 estados de México'
      ]
    },
    {
      path: '/nosotros',
      activeRoute: 'nosotros',
      heading: 'Expertos en Protección Radiológica en México (+14 Años)',
      subheading: PRINCIPAL_SEO_MAP.nosotros.description
    },
    {
      path: '/tienda',
      activeRoute: 'tienda',
      heading: 'Catálogo Clínico & Tienda de Protección Radiológica en México',
      subheading: PRINCIPAL_SEO_MAP.tienda.description,
      bullets: STORE_COLLECTIONS.filter((c) => c.id !== 'all').map(
        (c) => `${c.number} · ${c.label} (${products.filter(c.match).length} piezas)`
      )
    },
    {
      path: '/industrias',
      activeRoute: 'industrias',
      heading: 'Soluciones de Protección Radiológica por Industria en México',
      subheading: PRINCIPAL_SEO_MAP.industrias.description,
      bullets: INDUSTRY_SECTORS.map((s) => `${s.title} — ${s.typicalSpec}`)
    },
    {
      path: '/vidrio-personalizado',
      activeRoute: 'vidrio-personalizado',
      heading: 'Configurador 3D y Cotización de Vidrio Emplomado a Medida',
      subheading: PRINCIPAL_SEO_MAP['vidrio-personalizado'].description
    },
    {
      path: '/blindaje-personalizado',
      activeRoute: 'blindaje-personalizado',
      heading: 'Calculadora 3D de Láminas y Rollos de Plomo para Blindaje Radiológico',
      subheading: PRINCIPAL_SEO_MAP['blindaje-personalizado'].description
    },
    {
      path: '/contacto',
      activeRoute: 'contacto',
      heading: 'Contacto Directo & Cotizaciones de Blindaje Radiológico — ARXEM',
      subheading: PRINCIPAL_SEO_MAP.contacto.description
    },
    {
      path: '/zonas',
      activeRoute: 'zonas',
      heading: 'Zonas de Cobertura y Envíos de Blindaje Radiológico en México',
      subheading:
        'Directorio nacional ARXEM: vidrios emplomados, láminas de plomo y equipos para rayos X con entrega en los 32 estados de la República Mexicana.'
    },
    {
      path: '/ciudades',
      activeRoute: 'zonas',
      heading: 'Vidrios Emplomados y Blindaje Radiológico por Ciudad en México',
      subheading:
        'Directorio nacional de cobertura ARXEM con envío asegurado en caja de madera.'
    },
    {
      path: '/tiendas',
      activeRoute: 'zonas',
      heading: 'Tienda de Equipos para Rayos X por Ciudad y Estado en México',
      subheading:
        'Cobertura comercial ARXEM para clínicas, hospitales, dentistas y constructoras en todo México.'
    },
    {
      path: '/vidrios',
      activeRoute: 'zonas',
      heading: 'Cotización de Vidrios Emplomados por Ciudad en México',
      subheading:
        'Cristales emplomados certificados NOM-229-SSA1 a medida y en stock con envío nacional.'
    },
    {
      path: '/laminas',
      activeRoute: 'zonas',
      heading: 'Cotización de Láminas de Plomo por Ciudad en México',
      subheading:
        'Plomo electrolítico 99.9% de pureza para blindaje de salas de rayos X y tomografía.'
    },
    {
      path: '/campana-vidrio',
      activeRoute: 'campana-vidrio',
      heading: 'Vidrio Emplomado Certificado NOM-229 — Cotización Directa ARXEM',
      subheading: PRINCIPAL_SEO_MAP['vidrio-personalizado'].description
    },
    {
      path: '/thank-you',
      activeRoute: 'thank-you',
      heading: 'Confirmación de Orden | ARXEM Protección contra Rayos X',
      subheading: 'Resumen de pedido en línea en ARXEM.'
    },
    {
      path: '/gracias',
      activeRoute: 'thank-you',
      heading: 'Confirmación de Orden | ARXEM Protección contra Rayos X',
      subheading: 'Resumen de pedido en línea en ARXEM.'
    },
    {
      path: '/admin-meta',
      activeRoute: 'admin-meta',
      heading: 'Administrador Meta Pixel y Código Global ARXEM',
      subheading: 'Consola privada de configuración.'
    },
    {
      path: '/demo-tipografia',
      activeRoute: 'demo-tipografia',
      heading: 'Muestra Tipográfica · Tepatitlán, Jalisco',
      subheading: 'Landing de muestra visual tipográfica.'
    },
    {
      path: '/cuenta',
      activeRoute: 'cuenta',
      heading: 'Tu Cuenta Clínica y Proyectos | ARXEM',
      subheading: 'Portal de clientes, cotizaciones y facturación CFDI 4.0.'
    },
    {
      path: '/login',
      activeRoute: 'cuenta',
      heading: 'Iniciar Sesión | ARXEM',
      subheading: 'Portal de clientes y cotizaciones ARXEM.'
    },
    {
      path: '/registro',
      activeRoute: 'cuenta',
      heading: 'Crear Cuenta | ARXEM',
      subheading: 'Registro de clientes para cotizaciones y compras en línea en ARXEM.'
    }
  ];

  for (const s of staticRoutes) {
    const seo = resolveSeoMetadata({
      activeRoute: s.activeRoute,
      storeFilter: DEFAULT_STORE_FILTER,
      selectedIndustry: 'clinicas',
      selectedProduct: defaultProd,
      origin
    });
    registerPage(
      s.path,
      'pages',
      seo,
      buildSemanticBodyHtml({
        eyebrow: 'ARXEM PROTECCIÓN CONTRA RAYOS X · NOM-229-SSA1-2002',
        heading: s.heading,
        subheading: s.subheading,
        bullets: s.bullets
      })
    );
  }

  // 1b. Legal & Operational Policies synced dynamically with Wix CMS
  const wixApiKey = getProcEnv('WIX_API_KEY');
  const wixSiteId = getProcEnv('WIX_SITE_ID') || DEFAULT_WIX_SITE_ID;
  const wixClientId = getProcEnv('WIX_CLIENT_ID') || DEFAULT_WIX_CLIENT_ID;
  const policyRoutes: Array<{
    paths: string[];
    route: 'politica-envios' | 'politica-devoluciones' | 'aviso-privacidad';
  }> = [
    { paths: ['/politica-de-envios'], route: 'politica-envios' },
    {
      paths: ['/politica-de-devoluciones', '/devoluciones'],
      route: 'politica-devoluciones'
    },
    { paths: ['/aviso-de-privacidad'], route: 'aviso-privacidad' }
  ];

  await Promise.all(
    policyRoutes.map(async ({ paths, route }) => {
      const pMeta = POLICY_META_BY_ROUTE[route];
      const doc = await queryAndSyncWixPolicyCollection({
        collectionId: pMeta.collectionId,
        apiKey: wixApiKey,
        siteId: wixSiteId,
        clientId: wixClientId,
        seedIfEmpty: Boolean(wixApiKey)
      }).catch(() => buildFallbackPolicyDocument(route));

      const seo = resolveSeoMetadata({
        activeRoute: route,
        storeFilter: DEFAULT_STORE_FILTER,
        selectedIndustry: 'clinicas',
        selectedProduct: defaultProd,
        origin
      });

      const bodyHtml = buildSemanticBodyHtml({
        eyebrow: pMeta.eyebrow,
        heading: `${pMeta.thinHeading} ${pMeta.boldHeading}`,
        subheading: pMeta.summary,
        bullets: doc.sections.map((sec) => `${sec.numero} · ${sec.title}`),
        faqs: doc.sections.map((sec) => ({
          question: `${sec.numero}. ${sec.title}`,
          answer: [sec.contenido, ...sec.bullets].filter(Boolean).join(' ')
        }))
      });

      for (const p of paths) {
        registerPage(p, 'pages', seo, bodyHtml);
      }
    })
  );

  // 2. Store Category Pages
  for (const col of STORE_COLLECTIONS) {
    if (col.id === 'all') continue;
    const seo = resolveSeoMetadata({
      activeRoute: 'tienda',
      storeFilter: { ...DEFAULT_STORE_FILTER, collection: col.id as StoreCollectionId },
      selectedIndustry: 'clinicas',
      selectedProduct: defaultProd,
      origin
    });
    const colProducts = products.filter(col.match);
    registerPage(
      `/tienda/${col.id}`,
      'categories',
      seo,
      buildSemanticBodyHtml({
        eyebrow: `COLECCIÓN ${col.number} · ${col.label.toUpperCase()}`,
        heading: seo.title.split('|')[0].trim(),
        subheading: seo.description,
        bullets: colProducts.slice(0, 18).map((p) => `${p.name} — $${p.basePrice.toLocaleString('es-MX')} MXN`)
      })
    );
  }

  // 3. Industry Pages
  for (const sec of INDUSTRY_SECTORS) {
    const seo = resolveSeoMetadata({
      activeRoute: 'industria-detalle',
      storeFilter: DEFAULT_STORE_FILTER,
      selectedIndustry: sec.slug as SectorSlug,
      selectedProduct: defaultProd,
      origin
    });
    registerPage(
      `/industrias/${sec.slug}`,
      'industries',
      seo,
      buildSemanticBodyHtml({
        eyebrow: `${sec.number} · ${sec.subtitle}`,
        heading: sec.title,
        subheading: sec.description,
        bodyParagraph: `Especificación típica: ${sec.typicalSpec}. ${sec.metricLabel}: ${sec.metricValue}.`,
        bullets: sec.recommendedItems
      })
    );
  }

  // 4. Individual Product Pages
  for (const product of products) {
    const prodSlug = slugifyProduct(product);
    const seo = resolveSeoMetadata({
      activeRoute: 'producto',
      storeFilter: DEFAULT_STORE_FILTER,
      selectedIndustry: 'clinicas',
      selectedProduct: product,
      origin
    });
    registerPage(
      `/producto/${prodSlug}`,
      'products',
      seo,
      buildSemanticBodyHtml({
        eyebrow: `${product.masterCategory} · ${product.subcategory}`,
        heading: product.name,
        subheading: product.plainText || seo.description,
        bullets: [
          `Precio desde $${product.basePrice.toLocaleString('es-MX')} MXN`,
          product.sku ? `SKU: ${product.sku}` : '',
          product.leadEquivalency ? `Equivalencia en plomo: ${product.leadEquivalency}` : '',
          product.normCompliance ? `Normativa: ${product.normCompliance}` : 'Norma NOM-229-SSA1-2002'
        ].filter(Boolean)
      })
    );
  }

  // 5. Dynamic Supabase: Ciudades (/ciudades/:slug)
  for (const entry of ciudades) {
    const seo = resolveSeoMetadata({
      activeRoute: 'ciudad-landing',
      storeFilter: DEFAULT_STORE_FILTER,
      selectedIndustry: 'clinicas',
      selectedProduct: defaultProd,
      citySlug: entry.slug,
      cityLanding: entry,
      origin
    });
    registerPage(
      `/ciudades/${entry.slug}`,
      'ciudades',
      seo,
      buildSemanticBodyHtml({
        eyebrow: `COBERTURA MÉXICO · ${formatLandingUbicacion(entry.ciudad, entry.estado)}`,
        heading: entry.hook,
        subheading: entry.excerpt,
        bodyParagraph: entry.parrafoSeo,
        faqs: buildCityFaqItems(entry.ciudad)
      })
    );
  }

  // 6. Dynamic Supabase: Tiendas (/tiendas/:slug)
  for (const entry of tiendas) {
    const seo = resolveSeoMetadata({
      activeRoute: 'tienda-landing',
      storeFilter: DEFAULT_STORE_FILTER,
      selectedIndustry: 'clinicas',
      selectedProduct: defaultProd,
      tiendaSlug: entry.slug,
      tiendaLanding: entry,
      origin
    });
    registerPage(
      `/tiendas/${entry.slug}`,
      'tiendas',
      seo,
      buildSemanticBodyHtml({
        eyebrow: `TIENDA & ENVÍOS ASEGURADOS · ${formatLandingUbicacion(entry.ciudad, entry.estado)}`,
        heading: entry.hook,
        subheading: entry.excerpt,
        bodyParagraph: entry.parrafoSeo
      })
    );
  }

  // 7. Dynamic Supabase: Vidrios Emplomados (/vidrios/:slug + legacy /vidrio-personalizado/:slug)
  for (const entry of vidrios) {
    const seo = resolveSeoMetadata({
      activeRoute: 'vidrio-landing',
      storeFilter: DEFAULT_STORE_FILTER,
      selectedIndustry: 'clinicas',
      selectedProduct: defaultProd,
      vidrioSlug: entry.slug,
      vidrioLanding: entry,
      origin
    });
    const body = buildSemanticBodyHtml({
      eyebrow: `VIDRIOS EMPLOMADOS A MEDIDA · ${formatLandingUbicacion(entry.ciudad, entry.estado)}`,
      heading: entry.hook,
      subheading: entry.excerpt,
      bodyParagraph: entry.parrafoSeo,
      faqs: buildGlassFaqItems({
        ciudad: entry.ciudad,
        estado: entry.estado,
        fraseBusqueda: entry.fraseBusqueda || 'vidrios emplomados para rayos X'
      })
    });
    registerPage(`/vidrios/${entry.slug}`, 'vidrios', seo, body);
    registerPage(`/vidrio-personalizado/${entry.slug}`, 'vidrios', seo, body);
  }

  // 8. Dynamic Supabase: Láminas de Plomo (/laminas/:slug + legacy /blindaje-personalizado/:slug)
  for (const entry of laminas) {
    const seo = resolveSeoMetadata({
      activeRoute: 'lamina-landing',
      storeFilter: DEFAULT_STORE_FILTER,
      selectedIndustry: 'clinicas',
      selectedProduct: defaultProd,
      laminaSlug: entry.slug,
      laminaLanding: entry,
      origin
    });
    const body = buildSemanticBodyHtml({
      eyebrow: `BLINDAJE EN LÁMINAS DE PLOMO · ${formatLandingUbicacion(entry.ciudad, entry.estado)}`,
      heading: entry.hook,
      subheading: entry.excerpt,
      bodyParagraph: entry.parrafoSeo,
      faqs: buildLandingFaqItems(entry)
    });
    registerPage(`/laminas/${entry.slug}`, 'laminas', seo, body);
    registerPage(`/blindaje-personalizado/${entry.slug}`, 'laminas', seo, body);
  }

  const pages = Array.from(pagesMap.values());
  const counts: Record<PrerenderPageOutput['group'], number> = {
    pages: 0,
    categories: 0,
    industries: 0,
    products: 0,
    ciudades: 0,
    tiendas: 0,
    vidrios: 0,
    laminas: 0
  };
  for (const page of pages) {
    counts[page.group] += 1;
  }

  return { origin, pages, counts };
}
