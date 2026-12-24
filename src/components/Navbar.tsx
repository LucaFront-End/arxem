import React, { useState, useEffect, useRef } from 'react';
import {
  Shield,
  Sliders,
  ShoppingBag,
  ChevronDown,
  Menu,
  X,
  ArrowUpRight,
  Layers,
  Maximize2,
  PhoneCall,
  User
} from 'lucide-react';
import { ArxemLogo } from './ArxemLogo';
import { StorePillar, SectorSlug } from '../data/catalogData';
import { INDUSTRY_SECTORS } from '../data/taxonomyData';
import { buildArxemWhatsAppUrl } from '../data/taxonomyData';
import { useCatalog } from '../context/CatalogContext';
import { useAuth } from '../context/AuthContext';

export type ActiveRoute =
  | 'home'
  | 'nosotros'
  | 'tienda'
  | 'industrias'
  | 'industria-detalle'
  | 'vidrio-personalizado'
  | 'blindaje-personalizado'
  | 'campana-vidrio'
  | 'contacto'
  | 'producto'
  | 'thank-you'
  | 'admin-meta'
  | 'zonas'
  | 'ciudad-landing'
  | 'tienda-landing'
  | 'vidrio-landing'
  | 'lamina-landing'
  | 'demo-tipografia'
  | 'cuenta'
  | 'politica-envios'
  | 'politica-devoluciones'
  | 'aviso-privacidad';

interface NavbarProps {
  activeRoute: ActiveRoute;
  activeIndustry?: SectorSlug;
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
  cartCount: number;
  onOpenCart: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeRoute,
  activeIndustry,
  onNavigate,
  cartCount,
  onOpenCart
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [customDropdownOpen, setCustomDropdownOpen] = useState(false);
  const [industriesDropdownOpen, setIndustriesDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [, setWaTick] = useState(0);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const industriesRef = useRef<HTMLDivElement>(null);
  const { currency, setCurrency, exchangeRate, effectiveRate } = useCatalog();
  const { user } = useAuth();
  const userFirstName = user ? user.name.split(/\s+/)[0] : '';
  const userInitials = user
    ? user.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('')
    : '';

  useEffect(() => {
    const onWaHook = () => setWaTick((n) => n + 1);
    window.addEventListener('arxem-wa-hook-updated', onWaHook);
    return () => window.removeEventListener('arxem-wa-hook-updated', onWaHook);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setCustomDropdownOpen(false);
      }
      if (industriesRef.current && !industriesRef.current.contains(e.target as Node)) {
        setIndustriesDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  const isCustomActive =
    activeRoute === 'vidrio-personalizado' ||
    activeRoute === 'blindaje-personalizado' ||
    activeRoute === 'vidrio-landing' ||
    activeRoute === 'lamina-landing';
  const isIndustriesActive =
    activeRoute === 'industrias' || activeRoute === 'industria-detalle';

  return (
    <>
      {/* Top Clinical Telemetry Bar */}
      <div className="bg-[#0D1117] text-white/80 text-[11px] font-mono border-b border-white/10 relative z-50">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-9 flex items-center justify-between">
          <div className="flex items-center gap-4 overflow-hidden">
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="sm:hidden">NOM-229-SSA1</span>
              <span className="hidden sm:inline">NORMA NOM-229-SSA1-2002</span>
            </span>
            <span className="hidden md:inline text-white/30">|</span>
            <span className="hidden md:inline text-white/70 truncate">
              +14 Años Protegiendo Clínicas, Hospitales y Constructoras en México · Sin Conmutadores
            </span>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {exchangeRate && (
              <>
                <span className="hidden lg:inline-flex items-center gap-1.5 text-white/60">
                  <span>TC Banxico:</span>
                  <strong className="text-white font-semibold">
                    ${effectiveRate.toFixed(2)} MXN
                  </strong>
                </span>
                <span className="text-white/20 hidden lg:inline">|</span>
              </>
            )}
            <a
              href={buildArxemWhatsAppUrl(
                'Hola ARXEM®, solicito asesoría técnica en protección radiológica.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] text-white hover:text-[#60A5FA] transition-colors"
            >
              <PhoneCall className="w-3 h-3 text-[#60A5FA]" />
              <span>55 1313 5860</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Sticky Architectural Header */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${scrolled
          ? 'bg-[#F7F7F4]/90 backdrop-blur-xl border-b border-[#0D1117]/10 shadow-[0_10px_30px_-15px_rgba(13,17,23,0.08)] py-2 sm:py-3'
          : 'bg-[#F7F7F4]/80 backdrop-blur-md border-b border-[#0D1117]/5 py-2.5 sm:py-4'
          }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand Logo */}
          <button
            onClick={() => onNavigate('home')}
            className="text-left focus:outline-none"
            aria-label="Ir al inicio de ARXEM"
          >
            <ArxemLogo showSubtitle />
          </button>

          {/* Primary Navigation (Exact Menu Structure Requested) */}
          <nav className="hidden lg:flex items-center gap-1 bg-white/80 border border-[#0D1117]/10 rounded-full p-1.5 shadow-sm">
            <button
              onClick={() => onNavigate('home')}
              className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all ${activeRoute === 'home'
                ? 'bg-[#0D1117] text-white shadow-sm'
                : 'text-[#0D1117]/75 hover:text-[#0D1117] hover:bg-[#0D1117]/5'
                }`}
            >
              Home
            </button>

            <button
              onClick={() => onNavigate('nosotros')}
              className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all ${activeRoute === 'nosotros'
                ? 'bg-[#0D1117] text-white shadow-sm'
                : 'text-[#0D1117]/75 hover:text-[#0D1117] hover:bg-[#0D1117]/5'
                }`}
            >
              Nosotros
            </button>

            <button
              onClick={() => onNavigate('tienda', { pillar: 'catalogo-general' })}
              className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5 ${activeRoute === 'tienda' || activeRoute === 'producto' || activeRoute === 'tienda-landing'
                ? 'bg-[#0D1117] text-white shadow-sm'
                : 'text-[#0D1117]/75 hover:text-[#0D1117] hover:bg-[#0D1117]/5'
                }`}
            >
              <span>Tienda</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-[#0052FF]/15 text-[#0052FF]">
                3 Líneas
              </span>
            </button>

            {/* Industrias Mega Dropdown (Hub + 5 Specialized Landings) */}
            <div
              className="relative"
              ref={industriesRef}
              onMouseEnter={() => setIndustriesDropdownOpen(true)}
              onMouseLeave={() => setIndustriesDropdownOpen(false)}
            >
              <button
                onClick={() => {
                  setIndustriesDropdownOpen(false);
                  onNavigate('industrias');
                }}
                className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5 ${isIndustriesActive
                  ? 'bg-[#0D1117] text-white shadow-sm'
                  : 'text-[#0D1117]/75 hover:text-[#0D1117] hover:bg-[#0D1117]/5'
                  }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>Industrias</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${industriesDropdownOpen ? 'rotate-180' : ''
                    }`}
                />
              </button>

              {industriesDropdownOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 pt-3 w-[560px] z-50">
                  <div className="bg-white rounded-3xl border border-[#0D1117]/12 shadow-[0_30px_70px_-15px_rgba(13,17,23,0.18)] p-4 space-y-3">
                    <button
                      type="button"
                      onClick={() => {
                        setIndustriesDropdownOpen(false);
                        onNavigate('industrias');
                      }}
                      className="w-full px-3.5 py-3 rounded-2xl bg-[#F7F7F4] hover:bg-[#0D1117] hover:text-white transition-all flex items-center justify-between group text-left"
                    >
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] opacity-55 block">
                          ATLAS DE DOSIMETRÍA APLICADA · 5 SECTORES
                        </span>
                        <span className="font-display font-bold text-sm">
                          Ver Ecosistema General de Industrias
                        </span>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-[#0052FF] group-hover:text-white transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      {INDUSTRY_SECTORS.map((sec) => {
                        const isSecActive =
                          activeRoute === 'industria-detalle' &&
                          activeIndustry === sec.slug;
                        return (
                          <button
                            key={sec.slug}
                            type="button"
                            onClick={() => {
                              setIndustriesDropdownOpen(false);
                              onNavigate('industria-detalle', {
                                industrySlug: sec.slug
                              });
                            }}
                            className={`group p-3 rounded-2xl border text-left transition-all flex items-start justify-between gap-2 ${isSecActive
                              ? 'bg-[#0052FF]/8 border-[#0052FF]'
                              : 'bg-white hover:bg-[#F7F7F4] border-[#0D1117]/8'
                              }`}
                          >
                            <div className="min-w-0">
                              <div className="font-mono text-[10px] text-[#0052FF] font-semibold">
                                {sec.number} · {sec.metricValue}
                              </div>
                              <div className="font-display font-bold text-xs text-[#0D1117] truncate mt-0.5">
                                {sec.title}
                              </div>
                              <div className="text-[11px] text-[#0D1117]/55 truncate">
                                {sec.subtitle}
                              </div>
                            </div>
                            <ArrowUpRight className="w-3.5 h-3.5 text-[#0D1117]/35 group-hover:text-[#0052FF] shrink-0 mt-0.5" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Medidas Personalizadas Mega Dropdown with the 2 Options */}
            <div
              className="relative"
              ref={dropdownRef}
              onMouseEnter={() => setCustomDropdownOpen(true)}
              onMouseLeave={() => setCustomDropdownOpen(false)}
            >
              <button
                onClick={() => setCustomDropdownOpen((prev) => !prev)}
                className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5 ${isCustomActive
                  ? 'bg-[#0052FF] text-white shadow-sm'
                  : 'text-[#0D1117]/85 hover:text-[#0052FF] hover:bg-[#0052FF]/5'
                  }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Medidas Personalizadas</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${customDropdownOpen ? 'rotate-180' : ''
                    }`}
                />
              </button>

              {customDropdownOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 pt-3 w-[540px] z-50">
                  <div className="bg-white rounded-3xl border border-[#0D1117]/12 shadow-[0_30px_70px_-15px_rgba(13,17,23,0.18)] p-4 grid grid-cols-2 gap-3">
                    <div className="col-span-2 px-2 pb-2 border-b border-[#0D1117]/10 flex items-center justify-between">
                      <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#0D1117]/50">
                        Calculadoras de Ingeniería · Cotización Directa
                      </span>
                      <span className="text-[10px] font-mono text-[#0052FF] font-semibold">
                        NOM-229-SSA1
                      </span>
                    </div>

                    {/* Option 1: Vidrios Emplomados Personalizados */}
                    <button
                      onClick={() => {
                        setCustomDropdownOpen(false);
                        onNavigate('vidrio-personalizado');
                      }}
                      className={`group text-left p-4 rounded-2xl border transition-all ${activeRoute === 'vidrio-personalizado'
                        ? 'bg-[#0052FF]/5 border-[#0052FF]'
                        : 'bg-[#F7F7F4]/70 hover:bg-[#0D1117] hover:text-white border-[#0D1117]/10'
                        }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center group-hover:bg-amber-400 group-hover:text-[#0D1117] transition-colors">
                          <Maximize2 className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-mono uppercase tracking-wider opacity-60">
                          OPCIÓN 01
                        </span>
                      </div>
                      <div className="font-display font-bold text-sm mb-1 flex items-center gap-1">
                        <span>Vidrios Emplomados</span>
                        <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </div>
                      <p className="text-xs opacity-70 leading-relaxed mb-3">
                        Consulta medidas estándar o calcula ancho × alto en espesores de 8 mm, 10 mm y 12 mm.
                      </p>
                      <div className="text-[10px] font-mono text-[#0052FF] group-hover:text-amber-300">
                        1.7 a 2.9 mm Pb · Configurar a medida →
                      </div>
                    </button>

                    {/* Option 2: Blindaje Personalizado */}
                    <button
                      onClick={() => {
                        setCustomDropdownOpen(false);
                        onNavigate('blindaje-personalizado');
                      }}
                      className={`group text-left p-4 rounded-2xl border transition-all ${activeRoute === 'blindaje-personalizado'
                        ? 'bg-[#0052FF]/5 border-[#0052FF]'
                        : 'bg-[#F7F7F4]/70 hover:bg-[#0D1117] hover:text-white border-[#0D1117]/10'
                        }`}
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-9 h-9 rounded-xl bg-[#0052FF]/15 text-[#0052FF] flex items-center justify-center group-hover:bg-[#0052FF] group-hover:text-white transition-colors">
                          <Layers className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] font-mono uppercase tracking-wider opacity-60">
                          OPCIÓN 02
                        </span>
                      </div>
                      <div className="font-display font-bold text-sm mb-1 flex items-center gap-1">
                        <span>Blindaje Personalizado</span>
                        <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </div>
                      <p className="text-xs opacity-70 leading-relaxed mb-3">
                        Dimensiona muros, puertas y láminas de plomo (1mm, 1.5mm y 2mm) por tipo de sala.
                      </p>
                      <div className="text-[10px] font-mono text-[#0052FF] group-hover:text-blue-300">
                        Pureza 99.9% Pb · Dimensionar sala →
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => onNavigate('contacto')}
              className={`px-4 py-2 rounded-full text-xs font-semibold tracking-wide transition-all ${activeRoute === 'contacto'
                ? 'bg-[#0D1117] text-white shadow-sm'
                : 'text-[#0D1117]/75 hover:text-[#0D1117] hover:bg-[#0D1117]/5'
                }`}
            >
              Contacto
            </button>
          </nav>

          {/* Right Action Controls (Currency Switcher + Apoyo Visual + Cart/Quote Drawer) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            {/* Minimalist Currency Switcher MXN | USD */}
            <div
              role="group"
              aria-label="Cambiar moneda"
              title={`Tipo de cambio activo: 1 USD = $${effectiveRate.toFixed(2)} MXN`}
              className="hidden sm:inline-flex items-center bg-white border border-[#0D1117]/12 rounded-full p-0.5 shadow-sm"
            >
              {(['MXN', 'USD'] as const).map((curr) => {
                const active = currency === curr;
                return (
                  <button
                    key={curr}
                    type="button"
                    onClick={() => setCurrency(curr)}
                    className={`px-2.5 py-1.5 rounded-full font-mono text-[11px] tracking-[0.08em] transition-all ${active
                      ? 'bg-[#0D1117] text-white font-bold shadow-xs'
                      : 'text-[#0D1117]/55 hover:text-[#0D1117]'
                      }`}
                  >
                    {curr}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onNavigate('cuenta')}
              aria-label={user ? `Mi cuenta (${user.name})` : 'Iniciar sesión o registrarse'}
              title={user ? `Cuenta · ${user.name}` : 'Usuario / Registro'}
              className={`h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-full border text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 transition-all shadow-sm ${
                activeRoute === 'cuenta'
                  ? 'bg-[#0052FF] text-white border-[#0052FF]'
                  : user
                    ? 'bg-white text-[#0D1117] border-[#0052FF]/35 hover:border-[#0052FF]'
                    : 'bg-white text-[#0D1117] border-[#0D1117]/15 hover:border-[#0052FF] hover:text-[#0052FF]'
              }`}
            >
              {user ? (
                <>
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.name}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-[#0052FF] text-white font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                      {userInitials || 'AR'}
                    </span>
                  )}
                  <span className="hidden sm:inline max-w-[92px] truncate">{userFirstName}</span>
                </>
              ) : (
                <>
                  <User className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Usuario</span>
                </>
              )}
            </button>

            <button
              onClick={onOpenCart}
              className="inline-flex items-center gap-1.5 sm:gap-2.5 px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white text-xs font-semibold transition-all shadow-sm shrink-0"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span className="sm:hidden">Carrito</span>
              <span className="hidden sm:inline">Carrito / Cotizar</span>
              <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-white/20 text-white font-mono text-[11px]">
                {cartCount}
              </span>
            </button>

            {/* Mobile Menu Trigger */}
            <button
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-full bg-white border border-[#0D1117]/12 text-[#0D1117] shrink-0"
              aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Backdrop + Scrollable Menu */}
        {mobileMenuOpen && (
          <>
            <div
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden fixed inset-0 top-full bg-[#0D1117]/35 backdrop-blur-[2px] z-30"
              aria-hidden="true"
            />
            <div className="lg:hidden relative z-40 bg-white border-b border-[#0D1117]/10 px-5 py-5 max-h-[calc(100dvh-76px)] overflow-y-auto overscroll-contain shadow-xl space-y-3 animate-fadeIn">
            <div className="px-3 py-2.5 rounded-2xl bg-[#F7F7F4] border border-[#0D1117]/10">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('cuenta');
                  }}
                  className="w-full flex items-center justify-between gap-3 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {user.avatarUrl ? (
                      <img
                        src={user.avatarUrl}
                        alt={user.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <span className="w-8 h-8 rounded-full bg-[#0052FF] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0">
                        {userInitials || 'AR'}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0D1117] truncate">
                        {user.name}
                      </div>
                      <div className="font-mono text-[10px] text-[#0052FF] truncate">
                        Ver cotizaciones &amp; perfil →
                      </div>
                    </div>
                  </div>
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('cuenta', { authMode: 'login' });
                    }}
                    className="py-2 px-3 rounded-xl bg-[#0D1117] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>Iniciar Sesión</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('cuenta', { authMode: 'register' });
                    }}
                    className="py-2 px-3 rounded-xl bg-white border border-[#0052FF] text-[#0052FF] text-xs font-bold"
                  >
                    Registrarse
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-3 py-2.5 rounded-2xl bg-[#F7F7F4] border border-[#0D1117]/8">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#0D1117]/50 block">
                  Moneda de Catálogo
                </span>
                <span className="font-mono text-[11px] text-[#0D1117]/75">
                  TC: 1 USD = ${effectiveRate.toFixed(2)} MXN
                </span>
              </div>
              <div className="inline-flex items-center bg-white border border-[#0D1117]/12 rounded-full p-0.5">
                {(['MXN', 'USD'] as const).map((curr) => {
                  const active = currency === curr;
                  return (
                    <button
                      key={curr}
                      type="button"
                      onClick={() => setCurrency(curr)}
                      className={`px-3 py-1 rounded-full font-mono text-[11px] transition-all ${active
                        ? 'bg-[#0D1117] text-white font-bold'
                        : 'text-[#0D1117]/55'
                        }`}
                    >
                      {curr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('home');
                }}
                className={`p-3 rounded-2xl text-left font-semibold text-sm transition-colors ${activeRoute === 'home' ? 'bg-[#0D1117] text-white' : 'bg-[#F7F7F4] text-[#0D1117]'}`}
              >
                Home
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('nosotros');
                }}
                className={`p-3 rounded-2xl text-left font-semibold text-sm transition-colors ${activeRoute === 'nosotros' ? 'bg-[#0D1117] text-white' : 'bg-[#F7F7F4] text-[#0D1117]'}`}
              >
                Nosotros
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('tienda');
                }}
                className={`p-3 rounded-2xl text-left font-semibold text-sm transition-colors ${activeRoute === 'tienda' ? 'bg-[#0D1117] text-white' : 'bg-[#F7F7F4] text-[#0D1117]'}`}
              >
                Tienda (3 Líneas)
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigate('contacto');
                }}
                className={`p-3 rounded-2xl text-left font-semibold text-sm transition-colors ${activeRoute === 'contacto' ? 'bg-[#0D1117] text-white' : 'bg-[#F7F7F4] text-[#0D1117]'}`}
              >
                Contacto
              </button>
            </div>

            <div className="pt-2 border-t border-[#0D1117]/10">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#0D1117]/50">
                  Soluciones por Industria
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('industrias');
                  }}
                  className="font-mono text-[10px] uppercase tracking-wider text-[#0052FF] font-semibold"
                >
                  Ver todas →
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {INDUSTRY_SECTORS.map((sec) => (
                  <button
                    key={sec.slug}
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onNavigate('industria-detalle', { industrySlug: sec.slug });
                    }}
                    className="px-3 py-2 rounded-xl bg-[#F7F7F4] hover:bg-[#0D1117] hover:text-white font-mono text-[11px] transition-colors"
                  >
                    {sec.number} {sec.shortTitle}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-[#0D1117]/10">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#0D1117]/50 mb-2">
                Calculadoras a Medida
              </div>
              <div className="grid grid-cols-1 gap-2">
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('vidrio-personalizado');
                  }}
                  className="p-3.5 rounded-2xl bg-[#0052FF]/10 border border-[#0052FF]/20 text-left flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-sm text-[#0D1117]">
                      1. Vidrios Emplomados Personalizados
                    </div>
                    <div className="text-xs text-[#0D1117]/65">
                      Calculadora de corte, espesor y equivalencia Pb
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#0052FF]" />
                </button>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onNavigate('blindaje-personalizado');
                  }}
                  className="p-3.5 rounded-2xl bg-[#0D1117] text-white text-left flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-sm">2. Blindaje Radiológico Personalizado</div>
                    <div className="text-xs text-white/70">
                      Calculadora de láminas de plomo para muros y salas
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-amber-400" />
                </button>
              </div>
            </div>
          </div>
          </>
        )}
      </header>
    </>
  );
};

