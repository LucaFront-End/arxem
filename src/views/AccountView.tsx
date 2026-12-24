import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingBag,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useAuth, type SocialAuthProvider } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import {
  getSavedCMSQuotes,
  openWhatsAppWithQuote,
  type CMSQuoteRecord,
} from '../data/taxonomyData';
import type { CatalogProduct, SectorSlug, StorePillar } from '../data/catalogData';
import type { CartItem } from '../components/Overlays';
import type { ActiveRoute } from '../components/Navbar';
import { ARXEM_LAST_CHECKOUT_KEY, type StoredCheckoutSnapshot } from '../lib/wixVisitorSession';
import {
  sanitizeCityInput,
  sanitizeEmailInput,
  sanitizeNameInput,
  sanitizePhoneInput,
} from '../lib/leadValidation';

interface AccountViewProps {
  initialMode?: 'login' | 'register';
  cartItems: CartItem[];
  onOpenCart: () => void;
  onNavigate: (
    route: ActiveRoute,
    options?: {
      pillar?: StorePillar;
      category?: string;
      subcategory?: string;
      sector?: SectorSlug;
      industrySlug?: SectorSlug;
      productId?: string;
      citySlug?: string;
      tiendaSlug?: string;
      vidrioSlug?: string;
      laminaSlug?: string;
      authMode?: 'login' | 'register';
    }
  ) => void;
}

type AuthTabMode = 'login' | 'register' | 'reset';
type DashboardTab = 'quotes' | 'cart' | 'profile';

const GoogleLogoIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path
      fill="#4285F4"
      d="M23.49 12.275c0-.85-.075-1.665-.215-2.455H12v4.645h6.45c-.28 1.5-1.125 2.77-2.395 3.62v3.005h3.875c2.265-2.085 3.56-5.155 3.56-8.815z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.955-1.075 7.94-2.91l-3.875-3.005c-1.075.72-2.45 1.15-4.065 1.15-3.125 0-5.77-2.11-6.715-4.945H1.28v3.1C3.255 21.31 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.285 14.29A7.22 7.22 0 0 1 4.91 12c0-.795.135-1.57.375-2.29V6.61H1.28A11.995 11.995 0 0 0 0 12c0 1.935.465 3.765 1.28 5.39l4.005-3.1z"
    />
    <path
      fill="#EA4335"
      d="M12 4.765c1.76 0 3.34.605 4.585 1.795l3.435-3.435C17.95 1.19 15.235 0 12 0 7.31 0 3.255 2.69 1.28 6.61l4.005 3.1C6.23 6.875 8.875 4.765 12 4.765z"
    />
  </svg>
);

const FacebookLogoIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
    <path
      fill="currentColor"
      d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.026 4.388 11.021 10.125 11.927v-8.437H7.078v-3.49h3.047V9.413c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.971h-1.513c-1.491 0-1.956.93-1.956 1.886v2.264h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.099 24 12.073z"
    />
  </svg>
);

export const AccountView: React.FC<AccountViewProps> = ({
  initialMode = 'login',
  cartItems,
  onOpenCart,
  onNavigate,
}) => {
  const {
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
  } = useAuth();
  const { formatPrice } = useCatalog();

  const [authTab, setAuthTab] = useState<AuthTabMode>(initialMode);
  const [showPass, setShowPass] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regCompany, setRegCompany] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regRfc, setRegRfc] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Reset field
  const [resetEmail, setResetEmail] = useState('');

  // Dashboard state
  const [dashTab, setDashTab] = useState<DashboardTab>('quotes');
  const [quotes, setQuotes] = useState<CMSQuoteRecord[]>(() =>
    getSavedCMSQuotes().filter((q) => q.type !== 'REGISTRO_USUARIO')
  );
  const [lastOrder, setLastOrder] = useState<StoredCheckoutSnapshot | null>(null);

  // Profile edit fields
  const [profName, setProfName] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profCompany, setProfCompany] = useState('');
  const [profCity, setProfCity] = useState('');
  const [profRfc, setProfRfc] = useState('');
  const [profRegime, setProfRegime] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    setAuthTab(initialMode);
    setFormError(null);
    setResetMessage(null);
  }, [initialMode]);

  useEffect(() => {
    const refreshQuotes = () => {
      setQuotes(getSavedCMSQuotes().filter((q) => q.type !== 'REGISTRO_USUARIO'));
    };
    window.addEventListener('arxem-cms-updated', refreshQuotes);
    return () => window.removeEventListener('arxem-cms-updated', refreshQuotes);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw =
        window.sessionStorage.getItem(ARXEM_LAST_CHECKOUT_KEY) ||
        window.localStorage.getItem(ARXEM_LAST_CHECKOUT_KEY);
      if (raw) {
        setLastOrder(JSON.parse(raw) as StoredCheckoutSnapshot);
      }
    } catch {
      setLastOrder(null);
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    setProfName(user.name);
    setProfPhone(user.phone);
    setProfCompany(user.company);
    setProfCity(user.city);
    setProfRfc(user.rfc || '');
    setProfRegime(user.fiscalRegime || '');
  }, [user]);

  const handleSocialLogin = async (provider: SocialAuthProvider) => {
    setFormError(null);
    clearOauthError();
    const res = await loginWithWixSocial(provider);
    if (!res.ok && res.error) {
      setFormError(res.error);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    clearOauthError();
    const res = await login(loginEmail, loginPassword);
    if (!res.ok) {
      setFormError(res.error || 'No pudimos iniciar sesión.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    clearOauthError();
    const res = await register({
      name: regName,
      email: regEmail,
      phone: regPhone,
      company: regCompany,
      city: regCity,
      rfc: regRfc,
      password: regPassword,
    });
    if (!res.ok) {
      setFormError(res.error || 'No pudimos crear tu cuenta.');
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setResetMessage(null);
    const res = await requestPasswordReset(resetEmail);
    if (!res.ok) {
      setFormError(res.error || 'No pudimos procesar la solicitud.');
    } else {
      setResetMessage(res.message || 'Instrucciones enviadas.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaved(false);
    const res = await updateProfile({
      name: profName,
      phone: profPhone,
      company: profCompany,
      city: profCity,
      rfc: profRfc,
      fiscalRegime: profRegime,
    });
    if (res.ok) {
      setProfileSaved(true);
      window.setTimeout(() => setProfileSaved(false), 3000);
    }
  };

  /* ------------------------------------------------------------------------ */
  /*                     UNAUTHENTICATED: LOGIN / REGISTER                    */
  /* ------------------------------------------------------------------------ */
  if (!user) {
    return (
      <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117] pt-8 sm:pt-12 pb-28">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            {/* LEFT EDITORIAL COLUMN */}
            <div className="lg:col-span-5 space-y-6">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[#0052FF] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF]" />
                <span>PORTAL DE CLIENTES &amp; INGENIERÍA · ARXEM®</span>
              </div>

              <h1
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-4xl sm:text-5xl tracking-[-0.035em] leading-[1.02] text-[#0D1117]"
              >
                <span className="font-extralight text-[#1E293B] block">Tu Cuenta</span>
                <span className="font-extrabold block mt-1">
                  Clínica y Proyectos<span className="text-[#0052FF]">.</span>
                </span>
              </h1>

              <p className="text-sm sm:text-base text-[#1E293B] leading-relaxed">
                Regístrate o inicia sesión para guardar tus configuraciones de vidrio
                emplomado y láminas de plomo, agilizar tu facturación CFDI 4.0 y dar
                seguimiento a tus cotizaciones.
              </p>

              <div className="space-y-3 pt-2">
                <div className="p-4 rounded-2xl bg-white border border-[#0D1117]/[0.08] flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <div
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-sm font-bold text-[#0D1117]"
                    >
                      01 · Historial de Cotizaciones 3D
                    </div>
                    <p className="text-xs text-[#334155] mt-0.5 leading-relaxed">
                      Consulta tus cálculos de vidrios emplomados y lámina de plomo y
                      retómalos directo con un ingeniero por WhatsApp.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#0D1117]/[0.08] flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-sm font-bold text-[#0D1117]"
                    >
                      02 · Datos Fiscales CFDI 4.0 Precargados
                    </div>
                    <p className="text-xs text-[#334155] mt-0.5 leading-relaxed">
                      Tus calculadoras y solicitudes de catálogo toman automáticamente tu
                      nombre, clínica, ciudad y RFC.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white border border-[#0D1117]/[0.08] flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <div
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-sm font-bold text-[#0D1117]"
                    >
                      03 · Atención Directa sin Conmutadores
                    </div>
                    <p className="text-xs text-[#334155] mt-0.5 leading-relaxed">
                      Comunicación directa con planta en Tecámac · 55 1313 5860 · Envíos
                      en caja de madera a 32 estados.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT AUTH FORM CARD */}
            <div className="lg:col-span-7">
              <div className="rounded-[28px] bg-white border border-[#0D1117]/10 p-6 sm:p-9 shadow-[0_24px_60px_-28px_rgba(13,17,23,0.12)]">
                {/* Mode Switcher */}
                <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#F7F7F4] border border-[#0D1117]/10 mb-6">
                  <button
                    type="button"
                    disabled={oauthExchanging}
                    onClick={() => {
                      setAuthTab('login');
                      setFormError(null);
                      setResetMessage(null);
                      clearOauthError();
                    }}
                    className={`py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-[0.1em] transition-all flex items-center justify-center gap-2 ${
                      authTab === 'login' || authTab === 'reset'
                        ? 'bg-[#0D1117] text-white shadow-xs'
                        : 'text-[#334155] hover:text-[#0D1117]'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Iniciar Sesión</span>
                  </button>
                  <button
                    type="button"
                    disabled={oauthExchanging}
                    onClick={() => {
                      setAuthTab('register');
                      setFormError(null);
                      setResetMessage(null);
                      clearOauthError();
                    }}
                    className={`py-2.5 px-4 rounded-xl text-xs font-bold uppercase tracking-[0.1em] transition-all flex items-center justify-center gap-2 ${
                      authTab === 'register'
                        ? 'bg-[#0052FF] text-white shadow-xs'
                        : 'text-[#334155] hover:text-[#0D1117]'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Crear Cuenta</span>
                  </button>
                </div>

                {oauthExchanging && (
                  <div className="py-12 px-6 text-center space-y-3">
                    <Loader2 className="w-8 h-8 text-[#0052FF] animate-spin mx-auto" />
                    <div
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-base font-extrabold text-[#0D1117]"
                    >
                      Vinculando tu cuenta con Wix...
                    </div>
                    <p className="text-xs text-[#334155] max-w-sm mx-auto">
                      Estamos sincronizando tu acceso seguro de Google / Facebook con tu
                      perfil clínico ARXEM®.
                    </p>
                  </div>
                )}

                {!oauthExchanging && (formError || oauthError) && (
                  <div className="mb-5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium leading-relaxed">
                    {formError || oauthError}
                  </div>
                )}

                {!oauthExchanging && resetMessage && (
                  <div className="mb-5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
                    {resetMessage}
                  </div>
                )}

                {/* WIX SOCIAL LOGIN (GOOGLE & FACEBOOK) */}
                {!oauthExchanging &&
                  (authTab === 'login' || authTab === 'register') && (
                    <div className="mb-6 space-y-3.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={Boolean(socialLoading) || loading}
                          onClick={() => void handleSocialLogin('google')}
                          className="h-11 px-4 rounded-xl bg-white hover:bg-[#F7F7F4] disabled:opacity-60 border border-[#0D1117]/15 hover:border-[#0D1117]/35 text-[#0D1117] text-xs font-bold transition-all flex items-center justify-center gap-2.5 shadow-2xs"
                        >
                          {socialLoading === 'google' ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[#0052FF]" />
                          ) : (
                            <GoogleLogoIcon className="w-4 h-4 shrink-0" />
                          )}
                          <span>
                            {socialLoading === 'google'
                              ? 'Conectando...'
                              : 'Continuar con Google'}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={Boolean(socialLoading) || loading}
                          onClick={() => void handleSocialLogin('facebook')}
                          className="h-11 px-4 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-60 border border-[#1877F2] text-white text-xs font-bold transition-all flex items-center justify-center gap-2.5 shadow-2xs"
                        >
                          {socialLoading === 'facebook' ? (
                            <Loader2 className="w-4 h-4 animate-spin text-white" />
                          ) : (
                            <FacebookLogoIcon className="w-4 h-4 shrink-0" />
                          )}
                          <span>
                            {socialLoading === 'facebook'
                              ? 'Conectando...'
                              : 'Continuar con Facebook'}
                          </span>
                        </button>
                      </div>

                      <div className="relative flex items-center py-1">
                        <div className="grow border-t border-[#0D1117]/10" />
                        <span className="shrink-0 mx-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[#475569]">
                          o con tu correo electrónico
                        </span>
                        <div className="grow border-t border-[#0D1117]/10" />
                      </div>
                    </div>
                  )}

                {/* LOGIN FORM */}
                {!oauthExchanging && authTab === 'login' && (
                  <form onSubmit={handleLoginSubmit} className="space-y-4">
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#334155] font-semibold mb-1.5">
                        Correo Electrónico
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="email"
                          required
                          autoComplete="email"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(sanitizeEmailInput(e.target.value))}
                          placeholder="ingenieria@clinica.mx"
                          className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117] focus:outline-none focus:border-[#0052FF]"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#334155] font-semibold">
                          Contraseña
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setResetEmail(loginEmail);
                            setAuthTab('reset');
                            setFormError(null);
                          }}
                          className="font-mono text-[10px] text-[#0052FF] hover:underline"
                        >
                          ¿Olvidaste tu contraseña?
                        </button>
                      </div>
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-[#475569] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full h-11 pl-10 pr-11 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117] focus:outline-none focus:border-[#0052FF]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          aria-label={showPass ? 'Ocultar contraseña' : 'Ver contraseña'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0D1117]"
                        >
                          {showPass ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="w-full h-12 rounded-full bg-[#0D1117] hover:bg-[#0052FF] disabled:opacity-60 text-white text-xs font-extrabold uppercase tracking-[0.16em] transition-colors shadow-sm"
                    >
                      {loading ? 'Verificando...' : 'Entrar a mi Cuenta'}
                    </button>

                    <p className="text-center text-xs text-[#334155] pt-2">
                      ¿Aún no tienes cuenta en ARXEM?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab('register');
                          setFormError(null);
                        }}
                        className="font-bold text-[#0052FF] hover:underline"
                      >
                        Regístrate aquí
                      </button>
                    </p>
                  </form>
                )}

                {/* PASSWORD RESET FORM */}
                {!oauthExchanging && authTab === 'reset' && (
                  <form onSubmit={handleResetSubmit} className="space-y-4">
                    <div>
                      <h2
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                        className="text-lg font-extrabold text-[#0D1117]"
                      >
                        Recuperar Contraseña
                      </h2>
                      <p className="text-xs text-[#334155] mt-1">
                        Ingresa el correo asociado a tu cuenta para recibir el enlace de
                        restablecimiento.
                      </p>
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#334155] font-semibold mb-1.5">
                        Correo Electrónico
                      </label>
                      <input
                        type="email"
                        required
                        value={resetEmail}
                        onChange={(e) => setResetEmail(sanitizeEmailInput(e.target.value))}
                        placeholder="tu@correo.mx"
                        className="w-full h-11 px-4 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117] focus:outline-none focus:border-[#0052FF]"
                      />
                    </div>

                    <button
                      type="submit"
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="w-full h-11 rounded-full bg-[#0052FF] hover:bg-[#0D1117] text-white text-xs font-extrabold uppercase tracking-[0.14em] transition-colors"
                    >
                      Enviar Instrucciones
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setAuthTab('login');
                        setFormError(null);
                      }}
                      className="w-full text-center font-mono text-[11px] uppercase tracking-wider text-[#334155] hover:text-[#0D1117] py-1"
                    >
                      ← Volver a Iniciar Sesión
                    </button>
                  </form>
                )}

                {/* REGISTER FORM */}
                {!oauthExchanging && authTab === 'register' && (
                  <form onSubmit={handleRegisterSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                          Nombre Completo *
                        </label>
                        <input
                          type="text"
                          required
                          autoComplete="name"
                          value={regName}
                          onChange={(e) => setRegName(sanitizeNameInput(e.target.value))}
                          placeholder="Dr. Alejandro Mendoza"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117] focus:outline-none focus:border-[#0052FF]"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                          Teléfono / WhatsApp (10 dígitos) *
                        </label>
                        <input
                          type="tel"
                          required
                          autoComplete="tel"
                          value={regPhone}
                          onChange={(e) => setRegPhone(sanitizePhoneInput(e.target.value))}
                          placeholder="55 1234 5678"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117] focus:outline-none focus:border-[#0052FF]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                        Correo Electrónico *
                      </label>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(sanitizeEmailInput(e.target.value))}
                        placeholder="contacto@clinica.mx"
                        className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117] focus:outline-none focus:border-[#0052FF]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                          Clínica / Hospital / Constructora
                        </label>
                        <input
                          type="text"
                          value={regCompany}
                          onChange={(e) => setRegCompany(e.target.value)}
                          placeholder="Imagenología Médica"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117] focus:outline-none focus:border-[#0052FF]"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                          Ciudad / Estado *
                        </label>
                        <input
                          type="text"
                          required
                          value={regCity}
                          onChange={(e) => setRegCity(sanitizeCityInput(e.target.value))}
                          placeholder="Guadalajara, Jalisco"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117] focus:outline-none focus:border-[#0052FF]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                          RFC (Opcional CFDI 4.0)
                        </label>
                        <input
                          type="text"
                          value={regRfc}
                          onChange={(e) =>
                            setRegRfc(e.target.value.toUpperCase().slice(0, 13))
                          }
                          placeholder="XAXX010101000"
                          className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm font-mono uppercase text-[#0D1117] focus:outline-none focus:border-[#0052FF]"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                          Contraseña (mín. 6 caracteres) *
                        </label>
                        <div className="relative">
                          <input
                            type={showPass ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full h-11 px-3.5 pr-10 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117] focus:outline-none focus:border-[#0052FF]"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPass((v) => !v)}
                            aria-label={showPass ? 'Ocultar' : 'Mostrar'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#475569] hover:text-[#0D1117]"
                          >
                            {showPass ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="w-full h-12 rounded-full bg-[#0052FF] hover:bg-[#0D1117] disabled:opacity-60 text-white text-xs font-extrabold uppercase tracking-[0.16em] transition-colors shadow-sm"
                    >
                      {loading ? 'Creando Cuenta...' : 'Crear Cuenta en ARXEM'}
                    </button>

                    <p className="text-center text-xs text-[#334155] pt-1">
                      ¿Ya tienes cuenta?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab('login');
                          setFormError(null);
                        }}
                        className="font-bold text-[#0052FF] hover:underline"
                      >
                        Inicia sesión aquí
                      </button>
                    </p>

                    <p className="text-center text-[11px] text-[#475569] pt-1">
                      Al crear tu cuenta aceptas nuestro{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('aviso-privacidad')}
                        className="text-[#0052FF] hover:underline font-medium"
                      >
                        Aviso de Privacidad
                      </button>
                      ,{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('politica-envios')}
                        className="text-[#0052FF] hover:underline font-medium"
                      >
                        Política de Envíos
                      </button>{' '}
                      y{' '}
                      <button
                        type="button"
                        onClick={() => onNavigate('politica-devoluciones')}
                        className="text-[#0052FF] hover:underline font-medium"
                      >
                        Devoluciones
                      </button>
                      .
                    </p>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ------------------------------------------------------------------------ */
  /*                       AUTHENTICATED: USER DASHBOARD                      */
  /* ------------------------------------------------------------------------ */
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117] pt-8 sm:pt-10 pb-28">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-10 space-y-8">
        {/* Top Account Header */}
        <header className="p-6 sm:p-8 rounded-[28px] bg-white border border-[#0D1117]/10 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-14 h-14 rounded-2xl object-cover border border-[#0D1117]/10 shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-[#0052FF] text-white font-mono text-lg font-bold flex items-center justify-center shrink-0">
                {initials || 'AR'}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0052FF] font-semibold">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>CUENTA ACTIVA ARXEM®</span>
                </div>
                {user.authProvider && user.authProvider !== 'email' && (
                  <span className="px-2 py-0.5 rounded-full bg-[#F7F7F4] border border-[#0D1117]/10 font-mono text-[10px] font-semibold text-[#334155]">
                    {user.authProvider === 'google'
                      ? 'Google · Wix'
                      : user.authProvider === 'facebook'
                        ? 'Facebook · Wix'
                        : 'Wix Members'}
                  </span>
                )}
              </div>
              <h1
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0D1117]"
              >
                {user.name}
              </h1>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#334155] mt-1">
                <span className="inline-flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5 text-[#0052FF]" />
                  {user.company}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#0052FF]" />
                  {user.city}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-[#475569]" />
                  {user.email}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('tienda')}
              className="px-4 py-2.5 rounded-full bg-[#F7F7F4] hover:bg-[#0D1117] hover:text-white text-xs font-bold uppercase tracking-wider transition-colors"
            >
              Ir a Tienda
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#0D1117]/15 hover:border-red-500 hover:text-red-600 text-xs font-bold uppercase tracking-wider transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </header>

        {/* Dashboard Section Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              {
                id: 'quotes' as DashboardTab,
                label: `Cotizaciones Guardadas (${quotes.length})`,
              },
              {
                id: 'cart' as DashboardTab,
                label: `Carrito Activo (${cartItems.reduce((a, b) => a + b.quantity, 0)})`,
              },
              { id: 'profile' as DashboardTab, label: 'Mi Perfil & CFDI 4.0' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setDashTab(t.id)}
              className={`px-4 py-2 rounded-full font-mono text-[11px] uppercase tracking-[0.12em] font-semibold transition-all ${
                dashTab === t.id
                  ? 'bg-[#0D1117] text-white'
                  : 'bg-white text-[#334155] border border-[#0D1117]/10 hover:border-[#0052FF]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* TAB 1: SAVED QUOTES */}
        {dashTab === 'quotes' && (
          <section className="space-y-4">
            {quotes.length === 0 ? (
              <div className="p-8 sm:p-10 rounded-[28px] bg-white border border-[#0D1117]/10 text-center space-y-4">
                <FileText className="w-9 h-9 text-[#0052FF] mx-auto" />
                <h2
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-xl font-extrabold text-[#0D1117]"
                >
                  Aún no tienes cotizaciones guardadas en este navegador
                </h2>
                <p className="text-sm text-[#334155] max-w-lg mx-auto">
                  Usa nuestras calculadoras 3D o cotiza piezas del catálogo para ver aquí
                  tus folios de vidrio emplomado y láminas de plomo.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => onNavigate('vidrio-personalizado')}
                    className="px-5 py-2.5 rounded-full bg-[#0D1117] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#0052FF] transition-colors"
                  >
                    Configurador Vidrio 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('blindaje-personalizado')}
                    className="px-5 py-2.5 rounded-full bg-[#0052FF] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#0D1117] transition-colors"
                  >
                    Calculadora Láminas 3D
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {quotes.map((q) => (
                  <article
                    key={q.id}
                    className="p-5 sm:p-6 rounded-2xl bg-white border border-[#0D1117]/10 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.12em]">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#0D1117] text-white font-bold">
                          {q.id}
                        </span>
                        <span className="text-[#475569]">{q.createdAt}</span>
                      </div>
                      <h3
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                        className="text-base font-extrabold text-[#0D1117]"
                      >
                        {q.summary}
                      </h3>
                      <div className="text-xs text-[#334155]">
                        {q.clientCompany} · {q.clientCity}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#0D1117]/10 flex items-center justify-between gap-3">
                      <div>
                        <span className="font-mono text-[10px] uppercase text-[#475569] block">
                          Total Estimado
                        </span>
                        <span
                          style={{ fontFamily: "'Outfit', sans-serif" }}
                          className="text-lg font-extrabold text-[#0052FF] tabular-nums"
                        >
                          {formatPrice(q.estimatedTotalMXN || 0, {
                            decimals: 2,
                            showCode: true,
                          })}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          openWhatsAppWithQuote(
                            `Hola ARXEM®, soy ${user.name} (${user.company}). Retomo mi cotización ${q.id}: ${q.summary}.`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white text-[11px] font-bold uppercase tracking-wider transition-colors"
                      >
                        <span>Retomar WhatsApp</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: CART & LAST ORDER */}
        {dashTab === 'cart' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-[24px] bg-white border border-[#0D1117]/10 space-y-4">
              <div className="flex items-center justify-between">
                <h2
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-lg font-extrabold text-[#0D1117] flex items-center gap-2"
                >
                  <ShoppingBag className="w-4 h-4 text-[#0052FF]" />
                  <span>Piezas en tu Carrito</span>
                </h2>
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="font-mono text-[11px] uppercase tracking-wider text-[#0052FF] font-semibold hover:underline"
                >
                  Abrir Carrito →
                </button>
              </div>

              {cartItems.length === 0 ? (
                <p className="text-sm text-[#334155]">
                  No tienes artículos en el carrito en este momento.
                </p>
              ) : (
                <div className="divide-y divide-[#0D1117]/10">
                  {cartItems.map((it) => (
                    <div
                      key={it.id}
                      className="py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#0D1117] truncate">
                          {it.product.name}
                        </div>
                        <div className="font-mono text-[10px] text-[#334155]">
                          {it.variantLabel} · {it.quantity} pza
                        </div>
                      </div>
                      <div className="font-mono text-xs font-bold text-[#0D1117] shrink-0">
                        {formatPrice(it.unitPrice * it.quantity, { decimals: 2 })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-6 rounded-[24px] bg-white border border-[#0D1117]/10 space-y-4">
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-lg font-extrabold text-[#0D1117]"
              >
                Último Checkout Iniciado
              </h2>
              {lastOrder ? (
                <div className="space-y-2 text-xs text-[#334155]">
                  <div className="font-mono text-[11px] text-[#0052FF] font-semibold">
                    Checkout ID: {lastOrder.checkoutId}
                  </div>
                  <div>Total: {formatPrice(lastOrder.totalAmount || 0, { decimals: 2, showCode: true })}</div>
                  <div>Artículos: {lastOrder.items.length}</div>
                </div>
              ) : (
                <p className="text-sm text-[#334155]">
                  Cuando inicies un pago en línea desde tu carrito, aquí verás el resumen
                  reciente de tu orden.
                </p>
              )}
            </div>
          </section>
        )}

        {/* TAB 3: PROFILE & CFDI */}
        {dashTab === 'profile' && (
          <section className="p-6 sm:p-8 rounded-[28px] bg-white border border-[#0D1117]/10 max-w-3xl">
            <h2
              style={{ fontFamily: "'Outfit', sans-serif" }}
              className="text-xl font-extrabold text-[#0D1117] mb-1"
            >
              Datos de Contacto y Facturación CFDI 4.0
            </h2>
            <p className="text-xs text-[#334155] mb-6">
              Esta información se pre-carga automáticamente al cotizar o descargar el
              catálogo en ARXEM.
            </p>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                    Nombre Completo
                  </label>
                  <input
                    type="text"
                    required
                    value={profName}
                    onChange={(e) => setProfName(sanitizeNameInput(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    required
                    value={profPhone}
                    onChange={(e) => setProfPhone(sanitizePhoneInput(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                    Razón Social / Clínica / Constructora
                  </label>
                  <input
                    type="text"
                    value={profCompany}
                    onChange={(e) => setProfCompany(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                    Ciudad / Estado de Entrega
                  </label>
                  <input
                    type="text"
                    value={profCity}
                    onChange={(e) => setProfCity(sanitizeCityInput(e.target.value))}
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                    RFC para Factura
                  </label>
                  <input
                    type="text"
                    value={profRfc}
                    onChange={(e) =>
                      setProfRfc(e.target.value.toUpperCase().slice(0, 13))
                    }
                    placeholder="XAXX010101000"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm font-mono uppercase text-[#0D1117]"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold mb-1.5">
                    Régimen Fiscal / Uso CFDI
                  </label>
                  <input
                    type="text"
                    value={profRegime}
                    onChange={(e) => setProfRegime(e.target.value)}
                    placeholder="Ej. G03 Gastos en general · 601"
                    className="w-full h-11 px-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/12 text-sm text-[#0D1117]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="submit"
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="px-6 py-3 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white text-xs font-extrabold uppercase tracking-[0.14em] transition-colors"
                >
                  Guardar Cambios
                </button>
                {profileSaved && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    Datos actualizados correctamente
                  </span>
                )}
              </div>
            </form>
          </section>
        )}
      </div>
    </div>
  );
};
