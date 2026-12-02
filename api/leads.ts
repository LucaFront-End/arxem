import {
  DEFAULT_WIX_CLIENT_ID,
  DEFAULT_WIX_SITE_ID
} from '../src/lib/wixHeadless.js';
import {
  syncLeadWithWix,
  type WixLeadPayload
} from '../src/lib/wixLeads.js';

interface LeadsRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array>;
}

interface LeadsResponse {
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

async function readJsonBody(req: LeadsRequest): Promise<Partial<WixLeadPayload>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Partial<WixLeadPayload>;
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

export default async function handler(req: LeadsRequest, res: LeadsResponse) {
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
    if (!body.clientName || !body.clientPhone) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'Missing required contact fields' }));
      return;
    }

    const payload: WixLeadPayload = {
      action: body.action === 'update' ? 'update' : 'create',
      folio: body.folio || `WIX-CMS-${Date.now().toString(36).toUpperCase()}`,
      quoteType: body.quoteType || 'VIDRIO_PERSONALIZADO',
      clientName: String(body.clientName),
      clientEmail: body.clientEmail ? String(body.clientEmail) : undefined,
      clientCompany: body.clientCompany ? String(body.clientCompany) : undefined,
      clientPhone: String(body.clientPhone),
      clientCity: String(body.clientCity || 'México'),
      roomType: body.roomType ? String(body.roomType) : undefined,
      summary: String(body.summary || ''),
      status:
        body.status === 'ENVIADO_WHATSAPP'
          ? 'ENVIADO_WHATSAPP'
          : 'GUARDADO_EN_CMS',
      estimatedTotalMXN: Number(body.estimatedTotalMXN || 0),
      specs: body.specs ?? {},
      wixItemId: body.wixItemId,
      wixCollectionId: body.wixCollectionId,
      wixContactId: body.wixContactId,
      visitorAccessToken: body.visitorAccessToken
    };

    const result = await syncLeadWithWix(payload, {
      wixClientId: getEnv('WIX_CLIENT_ID') || DEFAULT_WIX_CLIENT_ID,
      wixSiteId: getEnv('WIX_SITE_ID') || DEFAULT_WIX_SITE_ID,
      wixApiKey: getEnv('WIX_API_KEY')
    });

    res.statusCode = 200;
    res.end(JSON.stringify(result));
  } catch (err) {
    res.statusCode = 500;
    res.end(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Error syncing Wix lead'
      })
    );
  }
}
