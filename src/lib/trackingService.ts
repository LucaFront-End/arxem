import { DEFAULT_WIX_CLIENT_ID, getWixAnonymousToken } from './wixHeadless';

export const AUTHORIZED_META_ADMIN_EMAIL = 'wixpartner@dilodigitalmx.com';
export const TRACKING_CONFIG_STORAGE_KEY = 'arxem_tracking_config_v1';
export const META_ADMIN_TOKEN_KEY = 'arxem_meta_admin_token_v1';
export const TRACKING_CONFIG_EVENT = 'arxem-tracking-config-updated';

const MEMBER_FLAG = 'arxem_is_member';
const TOKEN_KEY = 'arxem_wix_token_v1';

export interface TrackingConfig {
  slug: string;
  title: string;
  metaPixelId: string;
  metaEnabled: boolean;
  metaCustomCode: string;
  customHeadCode: string;
  customBodyCode: string;
  customEnabled: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface AdminMemberInfo {
  id: string;
  email: string;
  name: string;
  status: string;
  loginEmailVerified: boolean;
  roleLabel: string;
  photoUrl?: string;
}

export interface AdminSessionStatus {
  authorized: boolean;
  status: 'unauthenticated' | 'authorized' | 'forbidden' | 'expired' | 'error';
  email: string;
  member: AdminMemberInfo | null;
  message: string;
}

export const DEFAULT_TRACKING_CONFIG: TrackingConfig = {
  slug: 'global-meta-config',
  title: 'Configuración Global Meta Pixel y Código Personalizado',
  metaPixelId: '',
  metaEnabled: false,
  metaCustomCode: '',
  customHeadCode: '',
  customBodyCode: '',
  customEnabled: false,
  updatedBy: '',
  updatedAt: ''
};

export function normalizeTrackingEmail(email?: string): string {
  return String(email || '')
    .replace(/\s+/g, '')
    .trim()
    .toLowerCase();
}

export function normalizeTrackingConfig(
  raw: Partial<TrackingConfig> | Record<string, unknown> = {}
): TrackingConfig {
  const cleanPixelId = String(raw.metaPixelId || '')
    .replace(/\D/g, '')
    .slice(0, 24);

  return {
    slug: 'global-meta-config',
    title: 'Configuración Global Meta Pixel y Código Personalizado',
    metaPixelId: cleanPixelId,
    metaEnabled: Boolean(raw.metaEnabled),
    metaCustomCode: String(raw.metaCustomCode || ''),
    customHeadCode: String(raw.customHeadCode || ''),
    customBodyCode: String(raw.customBodyCode || ''),
    customEnabled: Boolean(raw.customEnabled),
    updatedBy: String(raw.updatedBy || ''),
    updatedAt: String(raw.updatedAt || '')
  };
}

function getStoredMetaAdminToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(META_ADMIN_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function persistMetaAdminToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (token) {
      window.localStorage.setItem(META_ADMIN_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(META_ADMIN_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function getStoredWixMemberAccessToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    if (window.localStorage.getItem(MEMBER_FLAG) !== 'true') return '';
    const raw = window.localStorage.getItem(TOKEN_KEY);
    if (!raw) return '';
    const parsed = JSON.parse(raw) as { accessToken?: { value?: string } };
    return parsed?.accessToken?.value || '';
  } catch {
    return '';
  }
}

function getActiveAdminAuthToken(): string {
  return getStoredMetaAdminToken() || getStoredWixMemberAccessToken();
}

export function getCachedTrackingConfig(): TrackingConfig {
  if (typeof window === 'undefined') return { ...DEFAULT_TRACKING_CONFIG };
  try {
    const raw = window.localStorage.getItem(TRACKING_CONFIG_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TRACKING_CONFIG };
    return normalizeTrackingConfig(
      JSON.parse(raw) as Record<string, unknown>
    );
  } catch {
    return { ...DEFAULT_TRACKING_CONFIG };
  }
}

export function setCachedTrackingConfig(
  config: Partial<TrackingConfig> | Record<string, unknown>
): TrackingConfig {
  const normalized = normalizeTrackingConfig(config);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        TRACKING_CONFIG_STORAGE_KEY,
        JSON.stringify(normalized)
      );
    } catch {
      // ignore storage quota errors
    }
  }
  return normalized;
}

export async function fetchPublicTrackingConfig(): Promise<{
  config: TrackingConfig;
  source: string;
}> {
  try {
    const res = await fetch('/api/tracking-config', { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as {
        config?: Record<string, unknown>;
        source?: string;
      };
      if (data?.config) {
        const cached = setCachedTrackingConfig(data.config);
        return { config: cached, source: data.source || 'api' };
      }
    }
  } catch {
    // fallback to local cache
  }

  return { config: getCachedTrackingConfig(), source: 'local-cache' };
}

export async function verifyMetaAdminSession(): Promise<AdminSessionStatus> {
  const token = getActiveAdminAuthToken();
  if (!token) {
    return {
      authorized: false,
      status: 'unauthenticated',
      email: '',
      member: null,
      message: `Inicia sesión con tu cuenta autorizada (${AUTHORIZED_META_ADMIN_EMAIL}).`
    };
  }

  try {
    const res = await fetch('/api/tracking-config?verify=1', {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    });
    const data = (await res.json().catch(() => ({}))) as {
      authorized?: boolean;
      reason?: string;
      email?: string;
      member?: AdminMemberInfo;
      message?: string;
    };

    if (res.ok && data?.authorized && data.member) {
      return {
        authorized: true,
        status: 'authorized',
        email: data.member.email || AUTHORIZED_META_ADMIN_EMAIL,
        member: data.member,
        message: 'Acceso autorizado.'
      };
    }

    if (res.status === 403 || data?.reason === 'unauthorized_role') {
      return {
        authorized: false,
        status: 'forbidden',
        email: data.email || '',
        member: null,
        message:
          data.message ||
          `La cuenta actual no tiene acceso. Exclusivo para ${AUTHORIZED_META_ADMIN_EMAIL}.`
      };
    }

    if (res.status === 401) {
      persistMetaAdminToken(null);
    }

    return {
      authorized: false,
      status: 'expired',
      email: data.email || '',
      member: null,
      message:
        data.message || 'Tu sesión expiró. Inicia sesión nuevamente.'
    };
  } catch (err) {
    return {
      authorized: false,
      status: 'error',
      email: '',
      member: null,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo validar tu sesión con el servidor.'
    };
  }
}

export async function loginStrictMetaAdmin(params: {
  email: string;
  password: string;
}): Promise<{
  success: boolean;
  member?: AdminMemberInfo;
  errorCode?: string;
  message?: string;
}> {
  const cleanEmail = normalizeTrackingEmail(params.email);
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return {
      success: false,
      message: 'Ingresa un correo electrónico válido.'
    };
  }

  if (cleanEmail !== AUTHORIZED_META_ADMIN_EMAIL) {
    return {
      success: false,
      errorCode: 'unauthorizedEmail',
      message: `Acceso denegado. Solo el usuario autorizado (${AUTHORIZED_META_ADMIN_EMAIL}) puede ingresar.`
    };
  }

  if (!params.password) {
    return {
      success: false,
      errorCode: 'invalidPassword',
      message: 'Ingresa la contraseña de acceso.'
    };
  }

  try {
    const serverRes = await fetch('/api/tracking-config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'admin_login',
        email: cleanEmail,
        password: params.password
      })
    });
    const serverData = (await serverRes.json().catch(() => ({}))) as {
      ok?: boolean;
      token?: string;
      member?: AdminMemberInfo;
      reason?: string;
      message?: string;
    };

    if (serverRes.ok && serverData?.ok && serverData?.token) {
      persistMetaAdminToken(serverData.token);
      return {
        success: true,
        member: serverData.member
      };
    }

    return {
      success: false,
      errorCode: serverData?.reason || 'invalidPassword',
      message: serverData?.message || 'Contraseña incorrecta.'
    };
  } catch (err) {
    return {
      success: false,
      message:
        err instanceof Error
          ? err.message
          : 'No se pudo validar el acceso administrativo.'
    };
  }
}

export async function startWixAdminOAuthLogin(
  returnPath = '/admin-meta'
): Promise<{ success: boolean; redirected?: boolean }> {
  if (typeof window === 'undefined') return { success: false };
  try {
    const visitorToken = await getWixAnonymousToken(DEFAULT_WIX_CLIENT_ID);
    if (!visitorToken) return { success: false };

    const postFlowUrl = `${window.location.origin}${returnPath}`;
    const res = await fetch(
      'https://www.wixapis.com/redirects-api/v1/redirect-session',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: visitorToken
        },
        body: JSON.stringify({
          login: {},
          callbacks: { postFlowUrl },
          preferences: { additionalQueryParameters: { lang: 'es' } }
        })
      }
    );
    if (!res.ok) return { success: false };
    const data = (await res.json()) as {
      redirectSession?: { fullUrl?: string };
    };
    if (data.redirectSession?.fullUrl) {
      window.location.href = data.redirectSession.fullUrl;
      return { success: true, redirected: true };
    }
  } catch {
    // Fallback quietly
  }
  return { success: false };
}

export async function logoutMetaAdmin(): Promise<void> {
  persistMetaAdminToken(null);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(MEMBER_FLAG);
      window.localStorage.removeItem(TOKEN_KEY);
    } catch {
      // ignore
    }
  }
}

export async function saveTrackingConfig(
  configPayload: TrackingConfig
): Promise<{
  success: boolean;
  status?: number;
  config?: TrackingConfig;
  itemId?: string | null;
  message?: string;
}> {
  const token = getActiveAdminAuthToken();
  if (!token) {
    return {
      success: false,
      message:
        'Tu sesión expiró. Vuelve a iniciar sesión con tu cuenta autorizada.'
    };
  }

  const res = await fetch('/api/tracking-config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(configPayload)
  });

  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    config?: TrackingConfig;
    itemId?: string;
    message?: string;
  };

  if (!res.ok || !data?.ok) {
    return {
      success: false,
      status: res.status,
      message:
        data?.message || 'No se pudo guardar la configuración en Wix CMS.'
    };
  }

  const savedConfig = setCachedTrackingConfig(data.config || configPayload);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(TRACKING_CONFIG_EVENT, { detail: savedConfig })
    );
  }

  return {
    success: true,
    config: savedConfig,
    itemId: data.itemId || null
  };
}
