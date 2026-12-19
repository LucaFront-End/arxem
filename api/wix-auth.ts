import {
  DEFAULT_WIX_CLIENT_ID,
  DEFAULT_WIX_SITE_ID,
  WIX_CHECKOUT_BASE_URL,
  getWixAnonymousToken
} from '../src/lib/wixHeadless.js';

interface WixAuthRequest {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array>;
}

interface WixAuthResponse {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  end(chunk?: string): unknown;
}

interface WixAuthBody {
  action?: 'start' | 'exchange' | 'me';
  redirectUri?: string;
  codeChallenge?: string;
  codeVerifier?: string;
  code?: string;
  state?: string;
  provider?: 'google' | 'facebook' | 'wix';
  visitorAccessToken?: string;
  accessToken?: string;
}

const whitelistedUrisCache = new Set<string>();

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

async function readJsonBody(req: WixAuthRequest): Promise<WixAuthBody> {
  if (req.body && typeof req.body === 'object') {
    return req.body as WixAuthBody;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as WixAuthBody;
  }
  if (typeof req[Symbol.asyncIterator] === 'function') {
    const chunks: Uint8Array[] = [];
    for await (const chunk of req as AsyncIterable<Uint8Array>) {
      chunks.push(chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk));
    }
    const raw = decodeUtf8(chunks).trim();
    if (raw) {
      return JSON.parse(raw) as WixAuthBody;
    }
  }
  return {};
}

function isAllowedArxemRedirectUri(rawUri: string): boolean {
  try {
    const u = new URL(rawUri);
    if (u.pathname !== '/cuenta') return false;
    if (
      u.protocol === 'http:' &&
      (u.hostname === 'localhost' || u.hostname === '127.0.0.1')
    ) {
      return true;
    }
    if (u.protocol !== 'https:') return false;
    return (
      u.hostname === 'arxem.mx' ||
      u.hostname === 'www.arxem.mx' ||
      u.hostname.endsWith('.arxem.mx') ||
      (u.hostname.startsWith('arxem') && u.hostname.endsWith('.vercel.app'))
    );
  } catch {
    return false;
  }
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 5500
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function ensureRedirectUriWhitelisted(opts: {
  clientId: string;
  siteId: string;
  apiKey: string;
  accountId?: string;
  redirectUri: string;
}): Promise<{
  ensured: boolean;
  source: string;
  status?: number;
  appKeys?: string[];
}> {
  const { clientId, siteId, apiKey, accountId, redirectUri } = opts;
  if (whitelistedUrisCache.has(redirectUri)) {
    return { ensured: true, source: 'memory_cache' };
  }
  if (!apiKey) {
    return { ensured: false, source: 'no_api_key' };
  }

  const defaultCanonicalUris = [
    'https://www.arxem.mx/cuenta',
    'https://arxem.mx/cuenta',
    'https://arxem.vercel.app/cuenta',
    redirectUri
  ];

  const headerVariants: Record<string, string>[] = [
    {
      'Content-Type': 'application/json',
      Authorization: apiKey,
      'wix-site-id': siteId,
      ...(accountId ? { 'wix-account-id': accountId } : {})
    },
    {
      'Content-Type': 'application/json',
      Authorization: apiKey,
      ...(accountId ? { 'wix-account-id': accountId } : {})
    },
    {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'wix-site-id': siteId,
      ...(accountId ? { 'wix-account-id': accountId } : {})
    }
  ];

  const endpoint = `https://www.wixapis.com/oauth-app/v1/oauth-apps/${encodeURIComponent(
    clientId
  )}`;

  let lastStatus = 0;
  let observedKeys: string[] = [];

  const extractUrisFromApp = (
    app: Record<string, unknown> | undefined
  ): string[] => {
    if (!app) return [];
    for (const k of [
      'allowedAuthorizationRedirectUris',
      'allowedRedirectUris',
      'authorizationRedirectUris',
      'redirectUris'
    ]) {
      const val = app[k];
      if (Array.isArray(val)) {
        return val.filter((v): v is string => typeof v === 'string');
      }
    }
    return [];
  };

  for (const headers of headerVariants) {
    try {
      const getRes = await fetchWithTimeout(
        endpoint,
        { method: 'GET', headers },
        4500
      );
      lastStatus = getRes.status;
      if (!getRes.ok) {
        continue;
      }

      const data = (await getRes.json()) as Record<string, unknown>;
      const topKeys = Object.keys(data || {});
      const wrapperKey =
        topKeys.find((k) => k.toLowerCase() === 'oauthapp') || 'oAuthApp';

      const rawWrapper = data?.[wrapperKey];
      const appObj =
        rawWrapper && typeof rawWrapper === 'object'
          ? (rawWrapper as Record<string, unknown>)
          : data;
      if (appObj) {
        observedKeys = Object.keys(appObj);
      }

      const existing = extractUrisFromApp(appObj);
      if (existing.includes(redirectUri)) {
        whitelistedUrisCache.add(redirectUri);
        return {
          ensured: true,
          source: 'already_whitelisted',
          status: 200,
          appKeys: observedKeys
        };
      }

      const appId =
        (typeof appObj?.id === 'string' && appObj.id) || clientId;
      const merged = Array.from(new Set([...existing, ...defaultCanonicalUris]));

      // Determine candidate field names prioritized by any key actually present on oAuthApp
      const candidateFieldNames = Array.from(
        new Set([
          ...observedKeys.filter((k) => /uri/i.test(k)),
          'allowedAuthorizationRedirectUris',
          'allowedRedirectUris'
        ])
      );

      for (const fieldName of candidateFieldNames) {
        const snakeFieldName = fieldName.replace(
          /[A-Z]/g,
          (m) => `_${m.toLowerCase()}`
        );
        const patchAttempts: Array<{
          url: string;
          body: Record<string, unknown>;
        }> = [
          {
            url: endpoint,
            body: {
              [wrapperKey]: {
                id: appId,
                [fieldName]: merged
              },
              mask: fieldName
            }
          },
          {
            url: endpoint,
            body: {
              [wrapperKey]: {
                id: appId,
                [fieldName]: merged
              },
              mask: { paths: [fieldName] }
            }
          },
          {
            url: endpoint,
            body: {
              [wrapperKey]: {
                id: appId,
                [fieldName]: merged
              },
              mask: snakeFieldName
            }
          },
          {
            url: endpoint,
            body: {
              [wrapperKey]: {
                id: appId,
                [fieldName]: merged
              },
              mask: { paths: [snakeFieldName] }
            }
          }
        ];

        for (const attempt of patchAttempts) {
          const patchRes = await fetchWithTimeout(
            attempt.url,
            {
              method: 'PATCH',
              headers,
              body: JSON.stringify(attempt.body)
            },
            4500
          );
          lastStatus = patchRes.status;
          if (!patchRes.ok) continue;

          const patchedJson = (await patchRes.json().catch(() => ({}))) as Record<
            string,
            unknown
          >;
          const patchedApp =
            (patchedJson?.[wrapperKey] as Record<string, unknown> | undefined) ||
            patchedJson;
          const updatedUris = extractUrisFromApp(patchedApp);
          if (updatedUris.includes(redirectUri)) {
            for (const u of updatedUris) whitelistedUrisCache.add(u);
            return {
              ensured: true,
              source: `patched_${wrapperKey}.${fieldName}`,
              status: patchRes.status,
              appKeys: Object.keys(patchedApp || {})
            };
          }
        }
      }
    } catch {
      // Try next header variant
    }
  }

  return {
    ensured: false,
    source: 'patch_did_not_persist',
    status: lastStatus,
    appKeys: observedKeys
  };
}

function normalizeManagedAuthUrl(fullUrl: string, checkoutBaseUrl: string): string {
  try {
    const base = new URL(checkoutBaseUrl);
    const parsed = new URL(fullUrl);
    parsed.protocol = 'https:';
    parsed.host = base.host;
    if (!parsed.searchParams.get('lang')) {
      parsed.searchParams.set('lang', 'es');
    }
    return parsed.toString();
  } catch {
    return fullUrl;
  }
}

interface WixMemberApiShape {
  member?: {
    id?: string;
    loginEmail?: string;
    contactId?: string;
    createdDate?: string;
    profile?: {
      nickname?: string;
      photo?: { url?: string };
    };
    contact?: {
      firstName?: string;
      lastName?: string;
      phones?: string[];
      emails?: string[];
      company?: string;
      addresses?: Array<{ city?: string; subdivision?: string }>;
    };
  };
}

async function resolveWixMemberProfile(opts: {
  memberAccessToken: string;
  apiKey: string;
  siteId: string;
}) {
  const { memberAccessToken, apiKey, siteId } = opts;
  const memberEndpoint =
    'https://www.wixapis.com/members/v1/members/my?fieldsets=FULL';

  let memberPayload: WixMemberApiShape | null = null;
  for (const authHeader of [memberAccessToken, `Bearer ${memberAccessToken}`]) {
    try {
      const mRes = await fetchWithTimeout(
        memberEndpoint,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: authHeader
          }
        },
        5000
      );
      if (mRes.ok) {
        memberPayload = (await mRes.json()) as WixMemberApiShape;
        if (memberPayload?.member) break;
      }
    } catch {
      // Continue fallback
    }
  }

  const member = memberPayload?.member;
  const memberId = member?.id || `wix-${Date.now().toString(36)}`;
  const contactId = member?.contactId || '';

  let email = (
    member?.loginEmail ||
    member?.contact?.emails?.[0] ||
    ''
  )
    .trim()
    .toLowerCase();
  let firstName = (member?.contact?.firstName || '').trim();
  let lastName = (member?.contact?.lastName || '').trim();
  let phone = (member?.contact?.phones?.[0] || '').trim();
  let company = (member?.contact?.company || '').trim();
  let city = (member?.contact?.addresses?.[0]?.city || '').trim();
  const avatarUrl = (member?.profile?.photo?.url || '').trim();
  const createdAt = member?.createdDate || new Date().toISOString();

  // Optional CRM contact enrichment when WIX_API_KEY is available
  if (contactId && apiKey && (!email || !phone || (!firstName && !lastName))) {
    try {
      const cRes = await fetchWithTimeout(
        `https://www.wixapis.com/contacts/v4/contacts/${encodeURIComponent(
          contactId
        )}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: apiKey,
            'wix-site-id': siteId
          }
        },
        4000
      );
      if (cRes.ok) {
        const cData = (await cRes.json()) as {
          contact?: {
            primaryInfo?: { email?: string; phone?: string };
            info?: {
              name?: { first?: string; last?: string };
              company?: string;
              emails?: { items?: Array<{ email?: string }> };
              phones?: { items?: Array<{ phone?: string }> };
              addresses?: { items?: Array<{ address?: { city?: string } }> };
            };
          };
        };
        const c = cData.contact;
        if (!email) {
          email = (
            c?.primaryInfo?.email ||
            c?.info?.emails?.items?.[0]?.email ||
            ''
          )
            .trim()
            .toLowerCase();
        }
        if (!phone) {
          phone = (
            c?.primaryInfo?.phone ||
            c?.info?.phones?.items?.[0]?.phone ||
            ''
          ).trim();
        }
        if (!firstName && c?.info?.name?.first) {
          firstName = c.info.name.first.trim();
        }
        if (!lastName && c?.info?.name?.last) {
          lastName = c.info.name.last.trim();
        }
        if (!company && c?.info?.company) {
          company = c.info.company.trim();
        }
        if (!city && c?.info?.addresses?.items?.[0]?.address?.city) {
          city = c.info.addresses.items[0].address.city.trim();
        }
      }
    } catch {
      // Non-fatal CRM enrichment
    }
  }

  const fullName =
    [firstName, lastName].filter(Boolean).join(' ').trim() ||
    (member?.profile?.nickname || '').trim() ||
    (email ? email.split('@')[0] : 'Cliente ARXEM');

  return {
    id: memberId,
    contactId,
    name: fullName,
    email,
    phone,
    company: company || 'Clínica / Particular',
    city: city || 'México',
    avatarUrl,
    createdAt
  };
}

export default async function handler(
  req: WixAuthRequest,
  res: WixAuthResponse
) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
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

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed' }));
    return;
  }

  const clientId = getEnv('WIX_CLIENT_ID') || DEFAULT_WIX_CLIENT_ID;
  const siteId = getEnv('WIX_SITE_ID') || DEFAULT_WIX_SITE_ID;
  const apiKey = getEnv('WIX_API_KEY');
  const accountId = getEnv('WIX_ACCOUNT_ID');
  const checkoutBaseUrl =
    getEnv('WIX_CHECKOUT_BASE_URL') || WIX_CHECKOUT_BASE_URL;

  try {
    const body = await readJsonBody(req);
    const action = body.action || 'start';

    if (action === 'start') {
      const redirectUri = (body.redirectUri || '').trim();
      const codeChallenge = (body.codeChallenge || '').trim();
      const state = (body.state || '').trim();

      if (!redirectUri || !codeChallenge || !state) {
        res.statusCode = 400;
        res.end(
          JSON.stringify({
            ok: false,
            error: 'Parámetros OAuth PKCE incompletos.'
          })
        );
        return;
      }

      if (!isAllowedArxemRedirectUri(redirectUri)) {
        res.statusCode = 400;
        res.end(
          JSON.stringify({
            ok: false,
            error: 'URL de retorno no permitida para autenticación ARXEM.'
          })
        );
        return;
      }

      const whitelistAttempt = await ensureRedirectUriWhitelisted({
        clientId,
        siteId,
        apiKey,
        accountId,
        redirectUri
      });

      const visitorToken =
        body.visitorAccessToken?.trim() ||
        (await getWixAnonymousToken(clientId));

      if (!visitorToken) {
        res.statusCode = 502;
        res.end(
          JSON.stringify({
            ok: false,
            error: 'No se pudo inicializar el token de sesión con Wix.'
          })
        );
        return;
      }

      const redirectPayload = {
        auth: {
          authRequest: {
            redirectUri,
            clientId,
            codeChallenge,
            codeChallengeMethod: 'S256',
            responseMode: 'query',
            responseType: 'code',
            scope: 'offline_access',
            state,
            prompt: 'login'
          }
        }
      };

      const redirectEndpoints = [
        'https://www.wixapis.com/_api/redirects-api/v1/redirect-session',
        'https://www.wixapis.com/redirects-api/v1/redirect-session'
      ];

      let fullUrl = '';
      let lastErr = '';

      for (const endpoint of redirectEndpoints) {
        try {
          const rRes = await fetchWithTimeout(
            endpoint,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: visitorToken
              },
              body: JSON.stringify(redirectPayload)
            },
            5000
          );
          if (rRes.ok) {
            const rData = (await rRes.json()) as {
              redirectSession?: { fullUrl?: string };
            };
            if (rData?.redirectSession?.fullUrl) {
              fullUrl = rData.redirectSession.fullUrl;
              break;
            }
          } else {
            lastErr = `${rRes.status}`;
          }
        } catch (err) {
          lastErr = err instanceof Error ? err.message : 'network_error';
        }
      }

      if (!fullUrl) {
        res.statusCode = 502;
        res.end(
          JSON.stringify({
            ok: false,
            error: `No fue posible abrir el inicio de sesión social de Wix (${lastErr}).`
          })
        );
        return;
      }

      const authUrl = normalizeManagedAuthUrl(fullUrl, checkoutBaseUrl);

      // Server-side preflight check so the user never lands on a raw Wix 400 error page
      try {
        const preflight = await fetchWithTimeout(
          authUrl,
          { method: 'GET', redirect: 'manual' },
          4500
        );
        if (preflight.status >= 400) {
          const errText = await preflight.text();
          if (/redirect\s*uri|allowed\s*uri/i.test(errText)) {
            res.statusCode = 200;
            res.end(
              JSON.stringify({
                ok: false,
                code: 'REDIRECT_URI_NOT_WHITELISTED',
                requiredUri: redirectUri,
                whitelistAttempt,
                error: `Para habilitar el acceso con Google y Facebook en Wix, agrega "${redirectUri}" en Wix Headless Settings → OAuth Apps → Allowed Authorization Redirect URIs.`
              })
            );
            return;
          }
        } else {
          whitelistedUrisCache.add(redirectUri);
        }
      } catch {
        // If preflight times out, still return authUrl so browser can proceed
      }

      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: true,
          authUrl,
          whitelistAttempt
        })
      );
      return;
    }

    if (action === 'exchange') {
      const code = (body.code || '').trim();
      const codeVerifier = (body.codeVerifier || '').trim();
      const redirectUri = (body.redirectUri || '').trim();

      if (!code || !codeVerifier || !redirectUri) {
        res.statusCode = 400;
        res.end(
          JSON.stringify({
            ok: false,
            error: 'Código de autorización o verificador PKCE faltante.'
          })
        );
        return;
      }

      const tokenRes = await fetchWithTimeout(
        'https://www.wixapis.com/oauth2/token',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            clientId,
            grantType: 'authorization_code',
            code,
            redirectUri,
            codeVerifier
          })
        },
        6000
      );

      if (!tokenRes.ok) {
        const errBody = await tokenRes.text();
        res.statusCode = 400;
        res.end(
          JSON.stringify({
            ok: false,
            error: 'El código de inicio de sesión expiró o ya fue utilizado. Intenta nuevamente.',
            detail: errBody.slice(0, 240)
          })
        );
        return;
      }

      const tokenJson = (await tokenRes.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
        accessToken?: string;
        refreshToken?: string;
        expiresIn?: number;
      };

      const accessToken = tokenJson.access_token || tokenJson.accessToken || '';
      const refreshToken =
        tokenJson.refresh_token || tokenJson.refreshToken || '';
      const expiresIn = Number(
        tokenJson.expires_in ?? tokenJson.expiresIn ?? 14400
      );

      if (!accessToken) {
        res.statusCode = 502;
        res.end(
          JSON.stringify({
            ok: false,
            error: 'Wix no devolvió un token de acceso válido.'
          })
        );
        return;
      }

      const member = await resolveWixMemberProfile({
        memberAccessToken: accessToken,
        apiKey,
        siteId
      });

      res.statusCode = 200;
      res.end(
        JSON.stringify({
          ok: true,
          tokens: {
            accessToken,
            refreshToken,
            expiresIn
          },
          member
        })
      );
      return;
    }

    if (action === 'me') {
      const accessToken = (body.accessToken || '').trim();
      if (!accessToken) {
        res.statusCode = 400;
        res.end(JSON.stringify({ ok: false, error: 'Missing accessToken' }));
        return;
      }
      const member = await resolveWixMemberProfile({
        memberAccessToken: accessToken,
        apiKey,
        siteId
      });
      res.statusCode = 200;
      res.end(JSON.stringify({ ok: true, member }));
      return;
    }

    res.statusCode = 400;
    res.end(JSON.stringify({ ok: false, error: 'Unsupported action' }));
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Error interno en autenticación Wix';
    res.statusCode = 500;
    res.end(JSON.stringify({ ok: false, error: message }));
  }
}
