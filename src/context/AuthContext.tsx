import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { saveQuoteToCMS } from '../data/taxonomyData';
import { syncArxemLeadAndQuote } from '../lib/wixVisitorSession';

export interface ArxemUserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  city: string;
  rfc?: string;
  fiscalRegime?: string;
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
  login: (email: string, password: string) => Promise<AuthResult>;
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
    createdAt: account.createdAt,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<ArxemUserProfile | null>(() => readActiveUser());
  const [loading, setLoading] = useState(false);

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

  const logout = useCallback(async () => {
    setUser(null);
    writeActiveUser(null);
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
        login,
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
