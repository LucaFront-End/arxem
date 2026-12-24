import {
  DEFAULT_WIX_CLIENT_ID,
  DEFAULT_WIX_SITE_ID
} from '../src/lib/wixHeadless.js';
import {
  COLLECTION_TO_ROUTE,
  ensureWixPolicyCollectionSchema,
  queryAndSyncWixPolicyCollection,
  type ResolvedPolicyDocument,
  type WixPolicyCollectionId
} from '../src/lib/wixPolicies.js';

interface PoliciesApiRequest {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array>;
}

interface PoliciesApiResponse {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  end(chunk?: string): unknown;
}

const VALID_COLLECTIONS: WixPolicyCollectionId[] = [
  'Politicadeenvios',
  'Devoluciones',
  'Avisodeprivacidad'
];

function isValidCollectionId(val: string): val is WixPolicyCollectionId {
  return (VALID_COLLECTIONS as string[]).includes(val);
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
  req: PoliciesApiRequest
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

function getQueryParam(req: PoliciesApiRequest, name: string): string {
  const direct = req.query?.[name];
  if (typeof direct === 'string') return direct.trim();
  if (Array.isArray(direct) && direct[0]) return direct[0].trim();

  if (req.url) {
    try {
      const parsed = new URL(req.url, 'https://www.arxem.mx');
      return (parsed.searchParams.get(name) || '').trim();
    } catch {
      return '';
    }
  }
  return '';
}

export default async function handler(
  req: PoliciesApiRequest,
  res: PoliciesApiResponse
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    'no-store, no-cache, max-age=0, must-revalidate'
  );

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end('');
    return;
  }

  const clientId = getEnv('WIX_CLIENT_ID') || DEFAULT_WIX_CLIENT_ID;
  const siteId = getEnv('WIX_SITE_ID') || DEFAULT_WIX_SITE_ID;
  const apiKey = getEnv('WIX_API_KEY');

  try {
    if (req.method === 'GET') {
      const requestedCollection = getQueryParam(req, 'collection');

      if (requestedCollection && requestedCollection !== 'all') {
        if (!isValidCollectionId(requestedCollection)) {
          res.statusCode = 400;
          res.end(
            JSON.stringify({
              ok: false,
              error: `Colección desconocida: ${requestedCollection}`
            })
          );
          return;
        }

        const policy = await queryAndSyncWixPolicyCollection({
          collectionId: requestedCollection,
          apiKey,
          siteId,
          clientId,
          seedIfEmpty: true
        });

        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: true,
            collectionId: requestedCollection,
            routeSlug: COLLECTION_TO_ROUTE[requestedCollection],
            policy
          })
        );
        return;
      }

      // Return all 3 policy collections in parallel
      const results = await Promise.all(
        VALID_COLLECTIONS.map((collectionId) =>
          queryAndSyncWixPolicyCollection({
            collectionId,
            apiKey,
            siteId,
            clientId,
            seedIfEmpty: true
          })
        )
      );

      const policies: Record<string, ResolvedPolicyDocument> = {};
      for (const doc of results) {
        policies[doc.meta.collectionId] = doc;
      }

      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: true,
          policies
        })
      );
      return;
    }

    if (req.method === 'POST') {
      const body = await readJsonBody(req);
      const action = String(body.action || 'seed').trim();
      const targetCol = String(body.collectionId || 'all').trim();
      const force = Boolean(body.force);

      const collectionsToProcess: WixPolicyCollectionId[] =
        targetCol !== 'all' && isValidCollectionId(targetCol)
          ? [targetCol]
          : [...VALID_COLLECTIONS];

      if (action === 'seed' || action === 'ensure-schema') {
        const schemaReport: Record<string, string[]> = {};
        for (const colId of collectionsToProcess) {
          const r = await ensureWixPolicyCollectionSchema({
            collectionId: colId,
            apiKey,
            siteId
          });
          schemaReport[colId] = r.addedFields;
        }

        if (action === 'ensure-schema') {
          res.statusCode = 200;
          res.end(JSON.stringify({ ok: true, schemaReport }));
          return;
        }

        const synced = await Promise.all(
          collectionsToProcess.map((collectionId) =>
            queryAndSyncWixPolicyCollection({
              collectionId,
              apiKey,
              siteId,
              clientId,
              seedIfEmpty: true,
              forceReseed: force
            })
          )
        );

        res.statusCode = 200;
        res.end(
          JSON.stringify({
            ok: true,
            schemaReport,
            collections: synced.map((doc) => ({
              collectionId: doc.meta.collectionId,
              source: doc.source,
              sectionCount: doc.sections.length,
              totalCmsItems: doc.totalCmsItems,
              lastUpdatedLabel: doc.lastUpdatedLabel
            }))
          })
        );
        return;
      }

      res.statusCode = 400;
      res.end(JSON.stringify({ ok: false, error: 'Unsupported action' }));
      return;
    }

    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed' }));
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Error interno al consultar políticas Wix CMS';
    res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, error: message }));
  }
}
