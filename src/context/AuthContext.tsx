import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { supabase } from '../lib/supabase';
import { saveQuoteToCMS } from '../data/taxonomyData';
import {
  getOrCreateVisitorToken,
  syncArxemLeadAndQuote,
} from '../lib/wixVisitorSession';
import {
  DEFAULT_WIX_CLIENT_ID,
  WIX_CHECKOUT_BASE_URL,
} from '../lib/wixHeadless';

export type SocialAuthProvider = 'google' | 'facebook';

export interface ArxemUserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  city: string;
  rfc?: string;
  fiscalRegime?: string;
  avatarUrl?: string;
  authProvider?: 'email' | 'google' | 'facebook' | 'wix';
  wixMemberId?: string;
  createdAt: string;
}

interface StoredLocalAccount extends ArxemUserProfile {
  passwordHash: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  phone: string;
  company?: string;
  city: string;
  rfc?: string;
  password: string;
}

interface AuthResult {
  ok: boolean;
  error?: string;
  message?: string;
}

interface AuthContextValue {
  user: ArxemUserProfile | null;
  loading: boolean;
  socialLoading: SocialAuthProvider | null;
  oauthExchanging: boolean;
  oauthError: string | null;
  clearOauthError: () => void;
  login: (email: string, password: string) => Promise<AuthResult>;
  loginWithWixSocial: (provider: SocialAuthProvider) => Promise<AuthResult>;
  register: (input: RegisterInput) => Promise<AuthResult>;
  updateProfile: (
    updates: Partial<Omit<ArxemUserProfile, 'id' | 'email' | 'createdAt'>>
  ) => Promise<AuthResult>;
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
}

const ACTIVE_USER_KEY = 'arxem_active_user_v1';
const LOCAL_ACCOUNTS_KEY = 'arxem_accounts_v1';
const CALC_LEAD_STORAGE_KEY = 'arxem_calc_lead_v1';
const WIX_SESSION_STORAGE_KEY = 'arxem_wix_tokens_v1';
const WIX_OAUTH_PKCE_KEY = 'arxem_wix_oauth_pkce_v1';

interface StoredPkceState {
  codeVerifier: string;
  state: string;
  redirectUri: string;
  provider: SocialAuthProvider;
  createdAt: number;
}

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function generateRandomToken(byteLength = 48): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return base64UrlEncode(bytes);
}

async function createPkceChallenge(verifier: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const data = new TextEncoder().encode(verifier);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return base64UrlEncode(new Uint8Array(digest));
  }
  return verifier;
}

function savePkceState(payload: StoredPkceState): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(payload);
  try {
    window.sessionStorage.setItem(WIX_OAUTH_PKCE_KEY, serialized);
  } catch {
    // Ignore sessionStorage error
  }
  try {
    window.localStorage.setItem(WIX_OAUTH_PKCE_KEY, serialized);
  } catch {
    // Ignore localStorage error
  }
}

function consumePkceState(): StoredPkceState | null {
  if (typeof window === 'undefined') return null;
  let raw: string | null = null;
  try {
    raw =
      window.sessionStorage.getItem(WIX_OAUTH_PKCE_KEY) ||
      window.localStorage.getItem(WIX_OAUTH_PKCE_KEY);
    window.sessionStorage.removeItem(WIX_OAUTH_PKCE_KEY);
    window.localStorage.removeItem(WIX_OAUTH_PKCE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as StoredPkceState;
    if (
      parsed?.codeVerifier &&
      Date.now() - (parsed.createdAt || 0) < 30 * 60 * 1000
    ) {
      return parsed;
    }
  } catch {
    // Ignore malformed PKCE payload
  }
  return null;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function hashPassword(password: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(`arxem_mx::${password}`);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < password.length; i++) {
    h ^= password.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb_${(h >>> 0).toString(16)}`;
}

function readActiveUser(): ArxemUserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ArxemUserProfile>;
    if (parsed?.email && parsed?.name) {
      return {
        id: parsed.id || parsed.email,
        name: parsed.name,
        email: parsed.email,
        phone: parsed.phone || '',
        company: parsed.company || 'Clínica / Particular',
        city: parsed.city || 'México',
        rfc: parsed.rfc || '',
        fiscalRegime: parsed.fiscalRegime || '',
        avatarUrl: parsed.avatarUrl || '',
        authProvider: parsed.authProvider,
        wixMemberId: parsed.wixMemberId,
        createdAt: parsed.createdAt || new Date().toISOString(),
      };
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeActiveUser(profile: ArxemUserProfile | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!profile) {
      window.localStorage.removeItem(ACTIVE_USER_KEY);
    } else {
      window.localStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(profile));
      window.sessionStorage.setItem(
        CALC_LEAD_STORAGE_KEY,
        JSON.stringify({
          clientName: profile.name,
          clientEmail: profile.email,
          clientPhone: profile.phone,
          clientCompany: profile.company,
          clientCity: profile.city,
        })
      );
    }
  } catch {
    // Ignore storage quota errors
  }
}

function readLocalAccounts(): Record<string, StoredLocalAccount> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, StoredLocalAccount>;
  } catch {
    return {};
  }
}

function writeLocalAccount(account: StoredLocalAccount): void {
  if (typeof window === 'undefined') return;
  try {
    const accounts = readLocalAccounts();
    accounts[account.email.toLowerCase()] = account;
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

function toPublicProfile(account: StoredLocalAccount): ArxemUserProfile {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    phone: account.phone,
    company: account.company,
    city: account.city,
    rfc: account.rfc || '',
    fiscalRegime: account.fiscalRegime || '',
    avatarUrl: account.avatarUrl || '',
    authProvider: account.authProvider,
    wixMemberId: account.wixMemberId,
    createdAt: account.createdAt,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<ArxemUserProfile | null>(() => readActiveUser());
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<SocialAuthProvider | null>(
    null
  );
  const [oauthExchanging, setOauthExchanging] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('code'));
  });
  const [oauthError, setOauthError] = useState<string | null>(null);
  const oauthHandledRef = useRef(false);

  const clearOauthError = useCallback(() => {
    setOauthError(null);
  }, []);

  // Handle Wix Headless OAuth 2.0 PKCE return (?code=...&state=... or ?error=...)
  useEffect(() => {
    if (typeof window === 'undefined' || oauthHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const returnedState = params.get('state');
    const errParam = params.get('error');
    const errDesc = params.get('error_description');

    if (!code && !errParam) return;
    oauthHandledRef.current = true;

    const cleanUrl = () => {
      const next = new URL(window.location.href);
      next.searchParams.delete('code');
      next.searchParams.delete('state');
      next.searchParams.delete('error');
      next.searchParams.delete('error_description');
      window.history.replaceState(
        window.history.state,
        '',
        `${next.pathname}${next.search}${next.hash}`
      );
    };

    if (errParam) {
      cleanUrl();
      consumePkceState();
      setOauthExchanging(false);
      setOauthError(
        errParam === 'access_denied'
          ? 'Se canceló la autorización con Google / Facebook. Puedes intentar nuevamente.'
          : errDesc || 'No se pudo completar el inicio de sesión social.'
      );
      return;
    }

    if (!code) return;

    const pkce = consumePkceState();
    cleanUrl();

    if (!pkce) {
      setOauthExchanging(false);
      setOauthError(
        'La sesión de autenticación expiró. Por favor vuelve a seleccionar Google o Facebook.'
      );
      return;
    }

    if (pkce.state && returnedState && pkce.state !== returnedState) {
      setOauthExchanging(false);
      setOauthError(
        'No pudimos verificar el estado de seguridad de la sesión. Intenta iniciar sesión nuevamente.'
      );
      return;
    }

    setOauthExchanging(true);
    setOauthError(null);

    const finalizeOAuth = async () => {
      try {
        const redirectUri =
          pkce.redirectUri || `${window.location.origin}/cuenta`;

        let tokens: {
          accessToken: string;
          refreshToken?: string;
          expiresIn?: number;
        } | null = null;
        let memberData: {
          id: string;
          name: string;
          email: string;
          phone?: string;
          company?: string;
          city?: string;
          avatarUrl?: string;
          createdAt?: string;
        } | null = null;

        const apiRes = await fetch('/api/wix-auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'exchange',
            code,
            codeVerifier: pkce.codeVerifier,
            redirectUri,
            provider: pkce.provider,
          }),
        });

        const contentType = apiRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const json = (await apiRes.json()) as {
            ok?: boolean;
            error?: string;
            tokens?: {
              accessToken: string;
              refreshToken?: string;
              expiresIn?: number;
            };
            member?: {
              id: string;
              name: string;
              email: string;
              phone?: string;
              company?: string;
              city?: string;
              avatarUrl?: string;
              createdAt?: string;
            };
          };

          if (!json.ok || !json.tokens?.accessToken) {
            throw new Error(
              json.error ||
                'No pudimos validar tu acceso con Wix. Intenta nuevamente.'
            );
          }

          tokens = json.tokens;
          memberData = json.member || null;
        } else {
          // Local Vite dev fallback if /api/wix-auth is not mounted
          const directTokenRes = await fetch(
            'https://www.wixapis.com/oauth2/token',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                clientId: DEFAULT_WIX_CLIENT_ID,
                grantType: 'authorization_code',
                code,
                redirectUri,
                codeVerifier: pkce.codeVerifier,
              }),
            }
          );
          if (!directTokenRes.ok) {
            throw new Error(
              'No se pudo canjear el código de autorización con Wix.'
            );
          }
          const tJson = (await directTokenRes.json()) as {
            access_token?: string;
            refresh_token?: string;
            expires_in?: number;
          };
          if (!tJson.access_token) {
            throw new Error('Wix no devolvió un token de miembro válido.');
          }
          tokens = {
            accessToken: tJson.access_token,
            refreshToken: tJson.refresh_token,
            expiresIn: tJson.expires_in ?? 14400,
          };
        }

        if (tokens?.accessToken) {
          try {
            window.localStorage.setItem(
              WIX_SESSION_STORAGE_KEY,
              JSON.stringify({
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken,
                expiresAt: Date.now() + (tokens.expiresIn || 14400) * 1000,
              })
            );
          } catch {
            // Ignore localStorage quota
          }
        }

        const resolvedEmail = (
          memberData?.email ||
          `miembro-${(memberData?.id || Date.now().toString(36)).slice(0, 8)}@wix.arxem.mx`
        )
          .trim()
          .toLowerCase();

        const accounts = readLocalAccounts();
        const existingLocal = accounts[resolvedEmail];
        const isFirstLogin = !existingLocal;

        const profile: ArxemUserProfile = {
          id: memberData?.id || existingLocal?.id || `wix-${Date.now().toString(36)}`,
          wixMemberId: memberData?.id,
          name:
            memberData?.name ||
            existingLocal?.name ||
            resolvedEmail.split('@')[0],
          email: resolvedEmail,
          phone: memberData?.phone || existingLocal?.phone || '',
          company:
            existingLocal?.company &&
            existingLocal.company !== 'Clínica / Particular'
              ? existingLocal.company
              : memberData?.company || 'Clínica / Particular',
          city:
            existingLocal?.city && existingLocal.city !== 'México'
              ? existingLocal.city
              : memberData?.city || 'México',
          rfc: existingLocal?.rfc || '',
          fiscalRegime: existingLocal?.fiscalRegime || '',
          avatarUrl: memberData?.avatarUrl || existingLocal?.avatarUrl || '',
          authProvider: pkce.provider || 'wix',
          createdAt:
            existingLocal?.createdAt ||
            memberData?.createdAt ||
            new Date().toISOString(),
        };

        writeLocalAccount({
          ...profile,
          passwordHash: existingLocal?.passwordHash || '',
        });
        setUser(profile);
        writeActiveUser(profile);

        if (isFirstLogin && !resolvedEmail.endsWith('@wix.arxem.mx')) {
          const providerLabel =
            pkce.provider === 'google' ? 'Google (Wix)' : 'Facebook (Wix)';
          const saved = saveQuoteToCMS({
            type: 'REGISTRO_USUARIO',
            clientName: profile.name,
            clientEmail: profile.email,
            clientCompany: profile.company,
            clientPhone: profile.phone || 'Pendiente capturar',
            clientCity: profile.city,
            summary: `Acceso social ${providerLabel} (${profile.name})`,
            specs: {
              correo: profile.email,
              metodo: providerLabel,
              wixMemberId: profile.wixMemberId || profile.id,
            },
            estimatedTotalMXN: 0,
            status: 'GUARDADO_EN_CMS',
          });

          void syncArxemLeadAndQuote(saved.id, {
            action: 'create',
            folio: saved.id,
            quoteType: 'REGISTRO_USUARIO',
            clientName: profile.name,
            clientEmail: profile.email,
            clientCompany: profile.company,
            clientPhone: profile.phone,
            clientCity: profile.city,
            summary: `Usuario autenticado con ${providerLabel}: ${profile.name}`,
            status: 'GUARDADO_EN_CMS',
            estimatedTotalMXN: 0,
            specs: {
              origen: `Portal Usuario ARXEM · ${providerLabel}`,
              wixMemberId: profile.wixMemberId || profile.id,
            },
          }).catch(() => {});
        }
      } catch (err) {
        setOauthError(
          err instanceof Error
            ? err.message
            : 'No pudimos completar el inicio de sesión con Google / Facebook.'
        );
      } finally {
        setOauthExchanging(false);
      }
    };

    void finalizeOAuth();
  }, []);

  // Sync active Supabase session on boot when present
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active || !data?.session?.user) return;
        const sbUser = data.session.user;
        const email = (sbUser.email || '').toLowerCase();
        if (!email) return;
        const localAccounts = readLocalAccounts();
        const existingLocal = localAccounts[email];
        const meta = (sbUser.user_metadata || {}) as Record<string, string | undefined>;
        const merged: ArxemUserProfile = {
          id: sbUser.id,
          name: existingLocal?.name || meta.full_name || email.split('@')[0],
          email,
          phone: existingLocal?.phone || meta.phone || '',
          company: existingLocal?.company || meta.company || 'Clínica / Particular',
          city: existingLocal?.city || meta.city || 'México',
          rfc: existingLocal?.rfc || meta.rfc || '',
          fiscalRegime: existingLocal?.fiscalRegime || meta.fiscalRegime || '',
          createdAt:
            existingLocal?.createdAt || sbUser.created_at || new Date().toISOString(),
        };
        setUser(merged);
        writeActiveUser(merged);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const register = useCallback(async (input: RegisterInput): Promise<AuthResult> => {
    const email = input.email.trim().toLowerCase();
    const name = input.name.trim();
    const phone = input.phone.trim();
    const company = (input.company || '').trim() || 'Clínica / Particular';
    const city = input.city.trim() || 'México';
    const rfc = (input.rfc || '').trim().toUpperCase();
    const password = input.password;

    if (!name || name.length < 2) {
      return { ok: false, error: 'Ingresa tu nombre completo.' };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return { ok: false, error: 'Ingresa un correo electrónico válido.' };
    }
    if (phone.replace(/\D/g, '').length < 10) {
      return { ok: false, error: 'Ingresa tu teléfono / WhatsApp a 10 dígitos.' };
    }
    if (password.length < 6) {
      return {
        ok: false,
        error: 'La contraseña debe tener al menos 6 caracteres.',
      };
    }

    setLoading(true);
    try {
      const accounts = readLocalAccounts();
      const existing = accounts[email];
      if (existing) {
        return {
          ok: false,
          error: 'Ya existe una cuenta registrada con este correo. Inicia sesión.',
        };
      }

      const passwordHash = await hashPassword(password);
      let resolvedId = `arx-${Date.now().toString(36)}`;

      if (supabase) {
        try {
          const { data } = await supabase.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo:
                typeof window !== 'undefined'
                  ? `${window.location.origin}/cuenta`
                  : undefined,
              data: {
                full_name: name,
                phone,
                company,
                city,
                rfc,
              },
            },
          });
          if (data?.user?.id) {
            resolvedId = data.user.id;
          }
        } catch {
          // Proceed with resilient local + Wix CRM sync even if SMTP throttle occurs
        }
      }

      const storedAccount: StoredLocalAccount = {
        id: resolvedId,
        name,
        email,
        phone,
        company,
        city,
        rfc,
        fiscalRegime: '',
        createdAt: new Date().toISOString(),
        passwordHash,
      };

      writeLocalAccount(storedAccount);
      const profile = toPublicProfile(storedAccount);
      setUser(profile);
      writeActiveUser(profile);

      const saved = saveQuoteToCMS({
        type: 'REGISTRO_USUARIO',
        clientName: name,
        clientEmail: email,
        clientCompany: company,
        clientPhone: phone,
        clientCity: city,
        summary: `Registro de cuenta web ARXEM (${company})`,
        specs: {
          correo: email,
          empresa: company,
          ciudad: city,
          rfc: rfc || 'Sin capturar',
        },
        estimatedTotalMXN: 0,
        status: 'GUARDADO_EN_CMS',
      });

      void syncArxemLeadAndQuote(saved.id, {
        action: 'create',
        folio: saved.id,
        quoteType: 'REGISTRO_USUARIO',
        clientName: name,
        clientEmail: email,
        clientCompany: company,
        clientPhone: phone,
        clientCity: city,
        summary: `Nuevo usuario registrado: ${name} (${company})`,
        status: 'GUARDADO_EN_CMS',
        estimatedTotalMXN: 0,
        specs: {
          origen: 'Portal Usuario ARXEM',
          rfc: rfc || 'Por definir',
        },
      }).catch(() => {});

      return { ok: true };
    } finally {
      setLoading(false);
    }
  }, []);

  const login = useCallback(
    async (rawEmail: string, password: string): Promise<AuthResult> => {
      const email = rawEmail.trim().toLowerCase();
      if (!email || !password) {
        return { ok: false, error: 'Ingresa tu correo y contraseña.' };
      }

      setLoading(true);
      try {
        const accounts = readLocalAccounts();
        const localMatch = accounts[email];

        if (supabase) {
          try {
            const { data, error } = await supabase.auth.signInWithPassword({
              email,
              password,
            });
            if (!error && data?.user) {
              const meta = (data.user.user_metadata || {}) as Record<
                string,
                string | undefined
              >;
              const profile: ArxemUserProfile = {
                id: data.user.id,
                name: localMatch?.name || meta.full_name || email.split('@')[0],
                email,
                phone: localMatch?.phone || meta.phone || '',
                company:
                  localMatch?.company || meta.company || 'Clínica / Particular',
                city: localMatch?.city || meta.city || 'México',
                rfc: localMatch?.rfc || meta.rfc || '',
                fiscalRegime:
                  localMatch?.fiscalRegime || meta.fiscalRegime || '',
                createdAt:
                  localMatch?.createdAt ||
                  data.user.created_at ||
                  new Date().toISOString(),
              };
              const passwordHash = await hashPassword(password);
              writeLocalAccount({ ...profile, passwordHash });
              setUser(profile);
              writeActiveUser(profile);
              return { ok: true };
            }
          } catch {
            // Fall through to local credential verification
          }
        }

        if (localMatch) {
          const passwordHash = await hashPassword(password);
          if (localMatch.passwordHash === passwordHash) {
            const profile = toPublicProfile(localMatch);
            setUser(profile);
            writeActiveUser(profile);
            return { ok: true };
          }
        }

        return {
          ok: false,
          error:
            'Correo o contraseña incorrectos. Verifica tus datos o crea una cuenta nueva.',
        };
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const updateProfile = useCallback(
    async (
      updates: Partial<Omit<ArxemUserProfile, 'id' | 'email' | 'createdAt'>>
    ): Promise<AuthResult> => {
      if (!user) return { ok: false, error: 'No hay sesión activa.' };

      const updatedProfile: ArxemUserProfile = {
        ...user,
        name: updates.name !== undefined ? updates.name.trim() || user.name : user.name,
        phone: updates.phone !== undefined ? updates.phone.trim() : user.phone,
        company:
          updates.company !== undefined
            ? updates.company.trim() || 'Clínica / Particular'
            : user.company,
        city: updates.city !== undefined ? updates.city.trim() || 'México' : user.city,
        rfc:
          updates.rfc !== undefined
            ? updates.rfc.trim().toUpperCase()
            : user.rfc,
        fiscalRegime:
          updates.fiscalRegime !== undefined
            ? updates.fiscalRegime.trim()
            : user.fiscalRegime,
      };

      const accounts = readLocalAccounts();
      const existing = accounts[user.email.toLowerCase()];
      writeLocalAccount({
        ...updatedProfile,
        passwordHash: existing?.passwordHash || '',
      });
      setUser(updatedProfile);
      writeActiveUser(updatedProfile);

      if (supabase) {
        try {
          await supabase.auth.updateUser({
            data: {
              full_name: updatedProfile.name,
              phone: updatedProfile.phone,
              company: updatedProfile.company,
              city: updatedProfile.city,
              rfc: updatedProfile.rfc,
              fiscalRegime: updatedProfile.fiscalRegime,
            },
          });
        } catch {
          // Local update already persisted
        }
      }

      return { ok: true };
    },
    [user]
  );

  const requestPasswordReset = useCallback(
    async (rawEmail: string): Promise<AuthResult> => {
      const email = rawEmail.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return { ok: false, error: 'Ingresa un correo electrónico válido.' };
      }

      if (supabase) {
        try {
          await supabase.auth.resetPasswordForEmail(email, {
            redirectTo:
              typeof window !== 'undefined'
                ? `${window.location.origin}/cuenta`
                : undefined,
          });
        } catch {
          // Avoid leaking account existence or throwing SMTP rate-limit errors
        }
      }

      return {
        ok: true,
        message:
          'Si el correo está registrado, enviamos las instrucciones de recuperación. También puedes contactarnos directo al 55 1313 5860.',
      };
    },
    []
  );

  const loginWithWixSocial = useCallback(
    async (provider: SocialAuthProvider): Promise<AuthResult> => {
      if (typeof window === 'undefined') {
        return { ok: false, error: 'Disponible únicamente en navegador.' };
      }

      setSocialLoading(provider);
      setOauthError(null);

      try {
        const redirectUri = `${window.location.origin}/cuenta`;
        const codeVerifier = generateRandomToken(48);
        const codeChallenge = await createPkceChallenge(codeVerifier);
        const state = generateRandomToken(24);

        savePkceState({
          codeVerifier,
          state,
          redirectUri,
          provider,
          createdAt: Date.now(),
        });

        const visitorAccessToken = await getOrCreateVisitorToken();

        const apiRes = await fetch('/api/wix-auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'start',
            redirectUri,
            codeChallenge,
            state,
            provider,
            visitorAccessToken,
          }),
        });

        const contentType = apiRes.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const data = (await apiRes.json()) as {
            ok?: boolean;
            authUrl?: string;
            error?: string;
          };

          if (data.ok && data.authUrl) {
            window.location.assign(data.authUrl);
            return { ok: true };
          }

          consumePkceState();
          setSocialLoading(null);
          return {
            ok: false,
            error:
              data.error ||
              'No fue posible abrir el inicio de sesión de Wix con Google / Facebook.',
          };
        }

        // Local Vite dev fallback when /api/wix-auth is not mounted
        if (visitorAccessToken) {
          const directRes = await fetch(
            'https://www.wixapis.com/_api/redirects-api/v1/redirect-session',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: visitorAccessToken,
              },
              body: JSON.stringify({
                auth: {
                  authRequest: {
                    redirectUri,
                    clientId: DEFAULT_WIX_CLIENT_ID,
                    codeChallenge,
                    codeChallengeMethod: 'S256',
                    responseMode: 'query',
                    responseType: 'code',
                    scope: 'offline_access',
                    state,
                    prompt: 'login',
                  },
                },
              }),
            }
          );

          if (directRes.ok) {
            const rJson = (await directRes.json()) as {
              redirectSession?: { fullUrl?: string };
            };
            if (rJson?.redirectSession?.fullUrl) {
              const parsed = new URL(rJson.redirectSession.fullUrl);
              parsed.host = new URL(WIX_CHECKOUT_BASE_URL).host;
              parsed.searchParams.set('lang', 'es');
              window.location.assign(parsed.toString());
              return { ok: true };
            }
          }
        }

        consumePkceState();
        setSocialLoading(null);
        return {
          ok: false,
          error:
            'No pudimos conectar con el servidor de autenticación Wix. Intenta nuevamente.',
        };
      } catch (err) {
        consumePkceState();
        setSocialLoading(null);
        return {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Error de red al iniciar sesión social.',
        };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    setUser(null);
    writeActiveUser(null);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(WIX_SESSION_STORAGE_KEY);
        window.localStorage.removeItem(WIX_OAUTH_PKCE_KEY);
        window.sessionStorage.removeItem(WIX_OAUTH_PKCE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore network errors on sign out
      }
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        socialLoading,
        oauthExchanging,
        oauthError,
        clearOauthError,
        login,
        loginWithWixSocial,
        register,
        updateProfile,
        requestPasswordReset,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de AuthProvider');
  }
  return ctx;
}
