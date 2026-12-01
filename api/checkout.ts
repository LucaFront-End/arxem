import {
  DEFAULT_FX_MARGIN_MXN,
  DEFAULT_WIX_CLIENT_ID,
  DEFAULT_WIX_SITE_ID,
  WIX_CHECKOUT_BASE_URL
} from '../src/lib/wixHeadless.js';
import {
  createArxemWixCheckout,
  type CheckoutLineRequest
} from '../src/lib/wixCheckout.js';

interface CheckoutRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array>;
}

interface CheckoutResponse {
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

function decodeUtf8(chunks: Uint8Array[]): string {
  const totalLen = chunks.reduce((sum, c) => sum + c.byteLength, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

async function readJsonBody(req: CheckoutRequest): Promise<{
  items?: CheckoutLineRequest[];
  origin?: string;
  visitorAccessToken?: string;
}> {
  if (req.body && typeof req.body === 'object') {
    return req.body as {
      items?: CheckoutLineRequest[];
      origin?: string;
      visitorAccessToken?: string;
    };
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body);
  }
  if (typeof req[Symbol.asyncIterator] === 'function') {
    const chunks: Uint8Array[] = [];
    for await (const chunk of req as AsyncIterable<Uint8Array>) {
      chunks.push(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk));
    }
    const raw = decodeUtf8(chunks).trim();
    if (raw) {
      return JSON.parse(raw);
    }
  }
  return {};
}

export default async function handler(
  req: CheckoutRequest,
  res: CheckoutResponse
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, max-age=0, must-revalidate');

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end('');
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  try {
    const body = await readJsonBody(req);
    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'Missing items for checkout' }));
      return;
    }

    const fwdHost = req.headers['x-forwarded-host'];
    const hostHdr = req.headers.host;
    const rawHost =
      (Array.isArray(fwdHost) ? fwdHost[0] : fwdHost) ||
      (Array.isArray(hostHdr) ? hostHdr[0] : hostHdr) ||
      'arxem.vercel.app';
    const proto =
      rawHost.startsWith('localhost') || rawHost.startsWith('127.')
        ? 'http'
        : 'https';
    const origin =
      body.origin && /^https?:\/\//i.test(body.origin)
        ? body.origin.replace(/\/+$/, '')
        : `${proto}://${rawHost}`;

    const rawMarginEnv = getEnv('FX_MARGIN_MXN');
    const parsedMargin = rawMarginEnv !== '' ? Number(rawMarginEnv) : NaN;
    const marginMxn =
      Number.isFinite(parsedMargin) && parsedMargin >= 0
        ? parsedMargin
        : DEFAULT_FX_MARGIN_MXN;

    const result = await createArxemWixCheckout({
      items,
      origin,
      visitorAccessToken: body.visitorAccessToken,
      apiKey: getEnv('WIX_API_KEY') || undefined,
      siteId: getEnv('WIX_SITE_ID') || DEFAULT_WIX_SITE_ID,
      clientId: getEnv('WIX_CLIENT_ID') || DEFAULT_WIX_CLIENT_ID,
      banxicoToken: getEnv('BANXICO_TOKEN') || undefined,
      marginMxn,
      checkoutBaseUrl: getEnv('WIX_CHECKOUT_BASE_URL') || WIX_CHECKOUT_BASE_URL
    });

    res.statusCode = 200;
    res.setHeader('X-Checkout-Mode', result.mode);
    res.setHeader('X-FX-Effective-Rate', String(result.exchangeRate.effectiveRate));
    res.end(JSON.stringify(result));
  } catch (err) {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        error: 'Checkout creation failed',
        message: err instanceof Error ? err.message : 'Unknown error'
      })
    );
  }
}
