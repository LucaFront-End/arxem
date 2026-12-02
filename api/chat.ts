/**
 * Wix Inbox + CRM Chat API for ARXEM
 * Replicates Kamibi's direct Wix REST integration (/contacts/v4 + /inbox/v2).
 */
import { DEFAULT_WIX_SITE_ID } from '../src/lib/wixHeadless.js';

const WIX_API_BASE = 'https://www.wixapis.com';

interface ChatRequest {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array>;
}

interface ChatResponse {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  end(chunk?: string): unknown;
}

interface WixApiError extends Error {
  status?: number;
  data?: unknown;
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

async function readJsonBody(
  req: ChatRequest
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  if (typeof req[Symbol.asyncIterator] === 'function') {
    const chunks: Uint8Array[] = [];
    for await (const chunk of req as AsyncIterable<Uint8Array>) {
      chunks.push(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk));
    }
    const raw = decodeUtf8(chunks).trim();
    if (raw) {
      return JSON.parse(raw) as Record<string, unknown>;
    }
  }
  return {};
}

function sendJson(
  res: ChatResponse,
  statusCode: number,
  payload: unknown
): void {
  res.statusCode = statusCode;
  res.end(JSON.stringify(payload));
}

async function wixFetch<T = Record<string, unknown>>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const apiKey = getEnv('WIX_API_KEY');
  const siteId = getEnv('WIX_SITE_ID') || DEFAULT_WIX_SITE_ID;

  const url = `${WIX_API_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: apiKey,
      'wix-site-id': siteId,
      ...((options.headers as Record<string, string>) || {})
    }
  });

  const text = await res.text();
  let data: Record<string, unknown>;
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new Error(
      `Wix API returned non-JSON (status ${res.status}): ${text.slice(0, 300)}`
    );
  }

  if (!res.ok) {
    const details = data.details as
      | {
          validationError?: {
            fieldViolations?: Array<{ description?: string }>;
          };
          applicationError?: { description?: string };
        }
      | undefined;

    const msg =
      (typeof data.message === 'string' && data.message) ||
      details?.validationError?.fieldViolations?.[0]?.description ||
      details?.applicationError?.description ||
      JSON.stringify(data);

    const err: WixApiError = new Error(`Wix API error ${res.status}: ${msg}`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data as T;
}

export default async function handler(req: ChatRequest, res: ChatResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, max-age=0, must-revalidate');

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end('');
    return;
  }

  try {
    const parsedUrl = new URL(req.url || '/api/chat', 'https://arxem.mx');
    const body = req.method === 'POST' ? await readJsonBody(req) : {};

    const rawQueryAction = req.query?.action;
    const queryAction = Array.isArray(rawQueryAction)
      ? rawQueryAction[0]
      : rawQueryAction;
    const action =
      queryAction ||
      parsedUrl.searchParams.get('action') ||
      (typeof body.action === 'string' ? body.action : '');

    if (!action) {
      sendJson(res, 400, { error: 'Missing action parameter' });
      return;
    }

    const apiKey = getEnv('WIX_API_KEY');
    const siteId = getEnv('WIX_SITE_ID') || DEFAULT_WIX_SITE_ID;

    if (!apiKey || !siteId) {
      sendJson(res, 500, {
        error:
          'Wix credentials not configured. Set WIX_API_KEY (and optional WIX_SITE_ID) in Vercel.'
      });
      return;
    }

    // ─── DIAGNOSTIC ──────────────────────────────────────────────────────────
    if (action === 'diagnostic') {
      const diag = {
        siteIdLength: siteId.length,
        siteIdStart: siteId.slice(0, 8) + '...',
        siteIdIsGuid:
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
            siteId.trim()
          ),
        apiKeyLength: apiKey.length,
        apiKeyStart: apiKey.slice(0, 10) + '...',
        apiKeyPrefix: apiKey.slice(0, 4),
        apiKeyLooksValid:
          apiKey.trim().startsWith('IST.') && apiKey.trim().length > 50
      };

      let testResult: Record<string, unknown> | null = null;
      try {
        const testRes = await wixFetch<{ contacts?: unknown[] }>(
          '/contacts/v4/contacts/query',
          {
            method: 'POST',
            body: JSON.stringify({
              query: { paging: { limit: 1 } }
            })
          }
        );
        testResult = {
          success: true,
          count: testRes.contacts?.length || 0
        };
      } catch (err) {
        const wErr = err as WixApiError;
        testResult = {
          success: false,
          error: wErr.message,
          status: wErr.status,
          wixData: wErr.data
        };
      }

      sendJson(res, 200, { diagnostic: diag, testResult });
      return;
    }

    // ─── INIT ────────────────────────────────────────────────────────────────
    if (action === 'init') {
      const name = typeof body.name === 'string' ? body.name : '';
      const email = typeof body.email === 'string' ? body.email : '';
      const phone = typeof body.phone === 'string' ? body.phone : '';
      const city = typeof body.city === 'string' ? body.city : '';

      if (!email.trim()) {
        sendJson(res, 400, {
          error: 'El correo electrónico es obligatorio para iniciar el chat'
        });
        return;
      }

      const cleanEmail = email.trim().toLowerCase();
      const cleanNameParts = (name.trim() || 'Visitante ARXEM')
        .split(/\s+/)
        .filter(Boolean);
      const firstName = cleanNameParts[0] || 'Visitante';
      const lastName = cleanNameParts.slice(1).join(' ') || undefined;

      let contactId: string | null = null;

      // 1. Query existing contacts by email
      try {
        const queryRes = await wixFetch<{
          contacts?: Array<{ id?: string; _id?: string }>;
        }>('/contacts/v4/contacts/query', {
          method: 'POST',
          body: JSON.stringify({
            query: {
              filter: { 'primaryInfo.email': { $eq: cleanEmail } },
              paging: { limit: 1 }
            }
          })
        });
        const items = queryRes.contacts || [];
        if (items.length > 0) {
          contactId = items[0].id || items[0]._id || null;
        }
      } catch {
        // Fall through to create contact
      }

      // 2. Create contact if not found
      if (!contactId) {
        try {
          const contactInfo: Record<string, unknown> = {
            name: {
              first: firstName,
              ...(lastName ? { last: lastName } : {})
            },
            emails: {
              items: [{ tag: 'MAIN', email: cleanEmail }]
            }
          };

          if (phone.trim()) {
            contactInfo.phones = {
              items: [{ tag: 'MOBILE', phone: phone.trim() }]
            };
          }

          if (city.trim()) {
            contactInfo.addresses = {
              items: [
                {
                  tag: 'SHIPPING',
                  address: {
                    city: city.trim(),
                    country: 'MX'
                  }
                }
              ]
            };
          }

          const createRes = await wixFetch<{
            contact?: { id?: string; _id?: string };
          }>('/contacts/v4/contacts', {
            method: 'POST',
            body: JSON.stringify({
              info: contactInfo,
              allowDuplicates: true
            })
          });
          contactId =
            createRes.contact?.id || createRes.contact?._id || null;
        } catch (err) {
          const wErr = err as WixApiError;
          sendJson(res, 500, {
            error: `Failed to create contact in CRM: ${wErr.message}`,
            details: wErr.message,
            wixData: wErr.data
          });
          return;
        }
      }

      if (!contactId) {
        sendJson(res, 500, {
          error: 'Could not retrieve or create contact ID'
        });
        return;
      }

      // 3. Get or create Wix Inbox conversation
      try {
        const convoRes = await wixFetch<{
          conversation?: { id?: string };
          conversationId?: string;
          id?: string;
        }>('/inbox/v2/conversations', {
          method: 'POST',
          body: JSON.stringify({
            participantId: { contactId }
          })
        });
        const conversationId =
          convoRes.conversation?.id || convoRes.conversationId || convoRes.id;
        sendJson(res, 200, { conversationId, contactId });
        return;
      } catch (err) {
        const wErr = err as WixApiError;
        sendJson(res, 500, {
          error: `Failed to initialize conversation: ${wErr.message}`,
          details: wErr.message,
          wixData: wErr.data
        });
        return;
      }
    }

    // ─── LIST MESSAGES ───────────────────────────────────────────────────────
    if (action === 'list') {
      const rawQueryConvo = req.query?.conversationId;
      const queryConvo = Array.isArray(rawQueryConvo)
        ? rawQueryConvo[0]
        : rawQueryConvo;
      const conversationId =
        queryConvo ||
        parsedUrl.searchParams.get('conversationId') ||
        (typeof body.conversationId === 'string' ? body.conversationId : '');

      if (!conversationId) {
        sendJson(res, 400, { error: 'conversationId is required' });
        return;
      }

      try {
        const msgRes = await wixFetch(
          `/inbox/v2/messages?conversationId=${encodeURIComponent(
            conversationId
          )}&visibility=BUSINESS_AND_PARTICIPANT`,
          { method: 'GET' }
        );
        sendJson(res, 200, msgRes);
        return;
      } catch (err) {
        const wErr = err as WixApiError;
        sendJson(res, 500, {
          error: 'Failed to list messages',
          details: wErr.message
        });
        return;
      }
    }

    // ─── SEND MESSAGE ────────────────────────────────────────────────────────
    if (action === 'send') {
      const conversationId =
        typeof body.conversationId === 'string' ? body.conversationId : '';
      const text = typeof body.text === 'string' ? body.text : '';

      if (!conversationId || !text.trim()) {
        sendJson(res, 400, {
          error: 'conversationId and text are required'
        });
        return;
      }

      try {
        const sendRes = await wixFetch('/inbox/v2/messages', {
          method: 'POST',
          body: JSON.stringify({
            conversationId,
            conversation_id: conversationId,
            message: {
              content: {
                basic: {
                  items: [{ text: text.trim() }]
                }
              },
              direction: 'PARTICIPANT_TO_BUSINESS',
              visibility: 'BUSINESS_AND_PARTICIPANT'
            },
            sendAs: 'PARTICIPANT',
            send_as: 'PARTICIPANT'
          })
        });
        sendJson(res, 200, sendRes);
        return;
      } catch (err) {
        const wErr = err as WixApiError;
        sendJson(res, 500, {
          error: 'Failed to send message',
          details: wErr.message
        });
        return;
      }
    }

    sendJson(res, 400, { error: `Unknown action: ${action}` });
  } catch (globalErr) {
    sendJson(res, 500, {
      error: 'Internal Server Error',
      details:
        globalErr instanceof Error ? globalErr.message : 'Unexpected chat error'
    });
  }
}
