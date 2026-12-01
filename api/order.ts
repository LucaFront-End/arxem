import { DEFAULT_WIX_SITE_ID } from '../src/lib/wixHeadless.js';
import { fetchNormalizedWixOrder } from '../src/lib/wixOrder.js';

interface OrderRequest {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
}

interface OrderResponse {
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

export default async function handler(req: OrderRequest, res: OrderResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, max-age=0, must-revalidate');

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end('');
    return;
  }

  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    return;
  }

  const rawQueryOrder = req.query?.orderId;
  let orderId = Array.isArray(rawQueryOrder)
    ? rawQueryOrder[0] || ''
    : rawQueryOrder || '';
  if (!orderId && req.url) {
    try {
      const parsed = new URL(req.url, 'https://arxem.vercel.app');
      orderId = parsed.searchParams.get('orderId') || '';
    } catch {
      orderId = '';
    }
  }

  if (!orderId.trim()) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Missing orderId parameter' }));
    return;
  }

  const apiKey = getEnv('WIX_API_KEY');
  if (!apiKey) {
    res.statusCode = 404;
    res.end(
      JSON.stringify({
        error: 'Order lookup requires WIX_API_KEY',
        orderId
      })
    );
    return;
  }

  const normalized = await fetchNormalizedWixOrder({
    orderId: orderId.trim(),
    apiKey,
    siteId: getEnv('WIX_SITE_ID') || DEFAULT_WIX_SITE_ID
  });

  if (!normalized) {
    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'Order not found', orderId }));
    return;
  }

  res.statusCode = 200;
  res.end(JSON.stringify(normalized));
}
