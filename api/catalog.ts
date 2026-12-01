import {
  DEFAULT_FX_MARGIN_MXN,
  DEFAULT_WIX_CLIENT_ID,
  fetchLiveCatalogWithWixAndBanxico
} from '../src/lib/wixHeadless.js';

interface CatalogRequest {
  method?: string;
}

interface CatalogResponse {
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
  req: CatalogRequest,
  res: CatalogResponse
) {
  try {
    const clientId = getEnv('WIX_CLIENT_ID') || DEFAULT_WIX_CLIENT_ID;
    const banxicoToken = getEnv('BANXICO_TOKEN') || undefined;
    const rawMarginEnv = getEnv('FX_MARGIN_MXN');
    const parsedMargin = rawMarginEnv !== '' ? Number(rawMarginEnv) : NaN;
    const marginMxn =
      Number.isFinite(parsedMargin) && parsedMargin >= 0
        ? parsedMargin
        : DEFAULT_FX_MARGIN_MXN;

    const liveCatalog = await fetchLiveCatalogWithWixAndBanxico({
      clientId,
      banxicoToken,
      marginMxn
    });

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, max-age=0, must-revalidate'
    );
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader(
      'X-FX-Base-Rate',
      String(liveCatalog.exchangeRate.baseRate)
    );
    res.setHeader(
      'X-FX-Margin-MXN',
      String(liveCatalog.exchangeRate.marginMxn)
    );
    res.setHeader(
      'X-FX-Effective-Rate',
      String(liveCatalog.exchangeRate.effectiveRate)
    );
    res.setHeader('X-FX-Source', liveCatalog.exchangeRate.source);
    res.setHeader(
      'X-Wix-CMS-USD-Items',
      String(liveCatalog.cmsUsdItemsCount)
    );

    if (req.method === 'HEAD') {
      res.end('');
      return;
    }

    res.end(JSON.stringify(liveCatalog));
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error: 'Live catalog sync failed',
        message: err instanceof Error ? err.message : 'Unknown error'
      })
    );
  }
}
