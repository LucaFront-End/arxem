import {
  DEFAULT_SITEMAP_SITE_URL,
  generateArxemSitemapXml
} from '../src/lib/sitemapGenerator.js';
import {
  DEFAULT_FX_MARGIN_MXN,
  DEFAULT_WIX_CLIENT_ID
} from '../src/lib/wixHeadless.js';

interface SitemapRequest {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  headers: Record<string, string | string[] | undefined>;
}

interface SitemapResponse {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  end(chunk?: string): unknown;
}

function getEnv(name: string): string {
  const proc = (
    globalThis as unknown as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process;
  return proc?.env?.[name]?.trim() ?? '';
}

export default async function handler(
  req: SitemapRequest,
  res: SitemapResponse
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0, s-maxage=0'
  );

  try {
    const parsedUrl = new URL(req.url || '/api/sitemap', DEFAULT_SITEMAP_SITE_URL);
    const rawQueryType = req.query?.type;
    let type = Array.isArray(rawQueryType)
      ? rawQueryType[0] || ''
      : rawQueryType || '';

    if (!type) {
      type = parsedUrl.searchParams.get('type') || '';
    }

    // Fallback inference if invoked via direct /sitemap-*.xml pathname
    if (!type) {
      const p = parsedUrl.pathname.toLowerCase();
      if (p.includes('sitemap-pages')) type = 'pages';
      else if (p.includes('sitemap-landings')) type = 'landings';
      else if (p.includes('sitemap-tiendas')) type = 'tiendas';
      else if (p.includes('sitemap-vidrios')) type = 'vidrios';
      else if (p.includes('sitemap-laminas')) type = 'laminas';
      else if (p.includes('sitemap-zonas')) type = 'zonas';
      else if (p.includes('sitemap-categorias')) type = 'categorias';
      else if (p.includes('sitemap-industrias')) type = 'industrias';
      else if (p.includes('sitemap-productos')) type = 'productos';
      else type = 'index';
    }

    const envSiteUrl = getEnv('PUBLIC_SITE_URL');
    const fwdHost = req.headers['x-forwarded-host'];
    const hostHdr = req.headers.host;
    const rawHost =
      (Array.isArray(fwdHost) ? fwdHost[0] : fwdHost) ||
      (Array.isArray(hostHdr) ? hostHdr[0] : hostHdr) ||
      '';
    const inferredSiteUrl =
      rawHost && !rawHost.includes('localhost') && !rawHost.startsWith('127.')
        ? `https://${rawHost}`
        : DEFAULT_SITEMAP_SITE_URL;
    const rawSiteUrl = (envSiteUrl || inferredSiteUrl).replace(/\/+$/, '');
    const siteUrl =
      rawSiteUrl === 'https://arxem.mx' ? 'https://www.arxem.mx' : rawSiteUrl;

    const rawMarginEnv = getEnv('FX_MARGIN_MXN');
    const parsedMargin = rawMarginEnv !== '' ? Number(rawMarginEnv) : NaN;
    const marginMxn =
      Number.isFinite(parsedMargin) && parsedMargin >= 0
        ? parsedMargin
        : DEFAULT_FX_MARGIN_MXN;

    const xml = await generateArxemSitemapXml({
      type,
      siteUrl,
      clientId: getEnv('WIX_CLIENT_ID') || DEFAULT_WIX_CLIENT_ID,
      banxicoToken: getEnv('BANXICO_TOKEN') || undefined,
      marginMxn
    });

    res.statusCode = 200;
    res.end(req.method === 'HEAD' ? '' : xml);
  } catch (err) {
    res.statusCode = 500;
    const safeMsg = (err instanceof Error ? err.message : 'Sitemap error')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    res.end(`<?xml version="1.0" encoding="UTF-8"?><error>${safeMsg}</error>`);
  }
}
