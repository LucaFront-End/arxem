import React, { useEffect, useState, useCallback } from 'react';
import {
  MapPin,
  Search,
  ArrowUpRight,
  RefreshCw,
  ShieldCheck,
  Database,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import {
  getLandingsHub,
  POPULAR_STATES,
  type DynamicLandingEntry,
  type DynamicLandingKind,
} from '../lib/landingService';
import {
  DEFAULT_LANDINGS_TABLE,
  DEFAULT_TIENDAS_TABLE,
  DEFAULT_VIDRIOS_TABLE,
  DEFAULT_LAMINAS_TABLE,
  isSupabaseConfigured,
} from '../lib/supabase';
import { type ActiveRoute } from '../components/Navbar';
import { type SectorSlug, type StorePillar } from '../data/catalogData';

interface ZonasViewProps {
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
    }
  ) => void;
}

const PAGE_SIZE = 24;

export const ZonasView: React.FC<ZonasViewProps> = ({ onNavigate }) => {
  const [hubKind, setHubKind] = useState<DynamicLandingKind>(() => {
    if (typeof window === 'undefined') return 'ciudad';
    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    const params = new URLSearchParams(window.location.search);
    if (cleanPath === '/tiendas' || params.get('tab') === 'tiendas') {
      return 'tienda';
    }
    if (cleanPath === '/vidrios' || params.get('tab') === 'vidrios') {
      return 'vidrio';
    }
    if (cleanPath === '/laminas' || params.get('tab') === 'laminas') {
      return 'lamina';
    }
    return 'ciudad';
  });
  const [items, setItems] = useState<DynamicLandingEntry[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [stateFilter, setStateFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [isDemo, setIsDemo] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchHub = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }
      const res = await getLandingsHub({
        page,
        pageSize: PAGE_SIZE,
        stateFilter,
        search: searchQuery,
        kind: hubKind,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
      setIsDemo(res.isDemo);
      setErrorMsg(res.error ?? null);
      setLoading(false);
    },
    [page, stateFilter, searchQuery, hubKind]
  );

  const handleTabSwitch = (nextKind: DynamicLandingKind) => {
    if (nextKind === hubKind) return;
    setPage(1);
    setHubKind(nextKind);
  };

  useEffect(() => {
    void fetchHub(false);

    const handleFocus = () => {
      void fetchHub(true);
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchHub]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleSelectState = (estado: string) => {
    setPage(1);
    setStateFilter((prev) => (prev === estado ? '' : estado));
  };

  const clearFilters = () => {
    setPage(1);
    setStateFilter('');
    setSearchInput('');
    setSearchQuery('');
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0D1117] pt-8 sm:pt-14 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Hero Header */}
        <div className="max-w-3xl mb-10 sm:mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-black/10 shadow-xs mb-4">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0052FF]" />
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-black/65">
              Cobertura Nacional · Envío Asegurado en Caja de Madera
            </span>
          </div>

          <h1
            style={{ fontFamily: "'Outfit', sans-serif" }}
            className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#0D1117] leading-[1.05]"
          >
            Zonas de Cobertura y Landings Regionales ARXEM
          </h1>

          <p className="mt-4 text-base sm:text-lg text-black/65 leading-relaxed">
            Directorio dinámico de ciudades y estados donde distribuimos vidrios emplomados certificados (1.6 – 3.2 mm Pb), equipos de rayos X y blindaje radiológico con entrega asegurada en todo México.
          </p>

          {/* Repeater Hub Switcher: 4 tablas dinámicas */}
          <div className="mt-6 inline-flex flex-wrap gap-2 p-1.5 rounded-2xl sm:rounded-full bg-white border border-black/10 shadow-xs">
            <button
              type="button"
              onClick={() => handleTabSwitch('ciudad')}
              className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all ${
                hubKind === 'ciudad'
                  ? 'bg-[#0D1117] text-white shadow-xs'
                  : 'text-black/65 hover:text-[#0D1117]'
              }`}
            >
              Landings Home
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('tienda')}
              className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all ${
                hubKind === 'tienda'
                  ? 'bg-[#0052FF] text-white shadow-xs'
                  : 'text-black/65 hover:text-[#0D1117]'
              }`}
            >
              Tiendas Rayos X
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('vidrio')}
              className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all ${
                hubKind === 'vidrio'
                  ? 'bg-[#0052FF] text-white shadow-xs'
                  : 'text-black/65 hover:text-[#0D1117]'
              }`}
            >
              Vidrios Emplomados
            </button>
            <button
              type="button"
              onClick={() => handleTabSwitch('lamina')}
              className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all ${
                hubKind === 'lamina'
                  ? 'bg-[#0052FF] text-white shadow-xs'
                  : 'text-black/65 hover:text-[#0D1117]'
              }`}
            >
              Láminas de Plomo
            </button>
          </div>
        </div>

        {/* Setup Banner ONLY when Supabase env vars are not yet connected */}
        {isDemo && (
          <div className="mb-8 rounded-2xl bg-[#0D1117] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-9 h-9 rounded-xl bg-blue-500/20 flex items-center justify-center shrink-0 mt-0.5">
                <Database className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">
                  Modo vista previa local (10 ciudades de ejemplo)
                </p>
                <p className="text-xs text-white/70 mt-1 leading-relaxed">
                  Conecta <code className="text-blue-300">NEXT_PUBLIC_SUPABASE_URL</code> y{' '}
                  <code className="text-blue-300">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> apuntando a tus tablas{' '}
                  <code className="text-blue-300">
                    {hubKind === 'tienda'
                      ? DEFAULT_TIENDAS_TABLE
                      : hubKind === 'vidrio'
                        ? DEFAULT_VIDRIOS_TABLE
                        : hubKind === 'lamina'
                          ? DEFAULT_LAMINAS_TABLE
                          : DEFAULT_LANDINGS_TABLE}
                  </code>{' '}
                  para sincronizar en tiempo real cada fila agregada, editada o eliminada.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Search + State Filter Repeater Controls */}
        <div className="rounded-3xl bg-white border border-black/[0.08] p-5 sm:p-6 shadow-xs mb-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <form
              onSubmit={handleSearchSubmit}
              className="relative flex-1 max-w-xl flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-black/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Buscar ciudad, estado o proyecto (ej. Guadalajara, Monterrey, Querétaro)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-full bg-[#F5F5F4] border border-transparent focus:border-[#0052FF]/40 focus:bg-white text-sm text-[#0D1117] placeholder:text-black/40 outline-none transition-all"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2.5 rounded-full bg-[#0D1117] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#0052FF] transition-colors shrink-0"
              >
                Buscar
              </button>
            </form>

            <div className="flex items-center gap-3 text-xs text-black/55">
              <span className="font-mono uppercase tracking-wider">
                {totalCount} {totalCount === 1 ? 'zona activa' : 'zonas activas'}
              </span>
              {(stateFilter || searchQuery) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-black/5 hover:bg-black/10 text-[#0D1117] font-medium transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  Limpiar filtros
                </button>
              )}
              {isSupabaseConfigured && (
                <button
                  type="button"
                  onClick={() => void fetchHub(false)}
                  title="Sincronizar con Supabase"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-black/10 hover:border-black/25 text-[#0D1117] font-medium transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                  Actualizar
                </button>
              )}
            </div>
          </div>

          {/* State Pills */}
          <div className="mt-4 pt-4 border-t border-black/[0.06] flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setStateFilter('');
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${
                stateFilter === ''
                  ? 'bg-[#0D1117] text-white'
                  : 'bg-[#F5F5F4] text-black/65 hover:bg-black/10'
              }`}
            >
              Todos los Estados
            </button>
            {POPULAR_STATES.map((st) => {
              const active = stateFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleSelectState(st)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#0052FF] text-white font-semibold'
                      : 'bg-[#F5F5F4] text-black/65 hover:bg-black/10'
                  }`}
                >
                  {st}
                </button>
              );
            })}
          </div>
        </div>

        {/* Error notice */}
        {errorMsg && (
          <div className="mb-6 rounded-2xl bg-red-50 border border-red-200 px-5 py-4 text-sm text-red-700">
            Error consultando Supabase: <span className="font-mono">{errorMsg}</span>
          </div>
        )}

        {/* Loading Grid Skeleton */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-52 rounded-3xl bg-white border border-black/[0.06] p-6 animate-pulse flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="h-4 w-24 rounded-full bg-black/10" />
                  <div className="h-6 w-3/4 rounded-lg bg-black/10" />
                  <div className="h-4 w-full rounded-lg bg-black/5" />
                </div>
                <div className="h-4 w-32 rounded-full bg-black/10" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-3xl bg-white border border-black/10 p-12 text-center">
            <MapPin className="w-8 h-8 text-black/30 mx-auto mb-3" />
            <h2
              style={{ fontFamily: "'Outfit', sans-serif" }}
              className="text-xl font-bold text-[#0D1117]"
            >
              No encontramos zonas con ese filtro
            </h2>
            <p className="mt-2 text-sm text-black/55 max-w-md mx-auto">
              Realizamos envíos asegurados en caja de madera a los 32 estados de la República. Prueba limpiar el buscador o contáctanos directo.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <button
                type="button"
                onClick={clearFilters}
                className="px-5 py-2.5 rounded-full bg-[#0D1117] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#0052FF] transition-colors"
              >
                Ver todas las zonas
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contacto')}
                className="px-5 py-2.5 rounded-full border border-black/15 text-[#0D1117] text-xs font-bold uppercase tracking-wider hover:bg-black/5 transition-colors"
              >
                Solicitar cotización
              </button>
            </div>
          </div>
        ) : (
          /* Repeater Grid */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {items.map((item) => {
              const prefix =
                hubKind === 'tienda'
                  ? 'tiendas'
                  : hubKind === 'vidrio'
                    ? 'vidrios'
                    : hubKind === 'lamina'
                      ? 'laminas'
                      : 'ciudades';
              const targetPath = `/${prefix}/${item.slug}`;
              const ctaText =
                hubKind === 'tienda'
                  ? `Abrir tienda en ${item.ciudad}`
                  : hubKind === 'vidrio'
                    ? `Cotizar vidrio en ${item.ciudad}`
                    : hubKind === 'lamina'
                      ? `Cotizar láminas en ${item.ciudad}`
                      : `Ver landing de ${item.ciudad}`;

              return (
                <a
                  key={item.slug}
                  href={targetPath}
                  onClick={(e) => {
                    e.preventDefault();
                    if (hubKind === 'tienda') {
                      onNavigate('tienda-landing', { tiendaSlug: item.slug });
                    } else if (hubKind === 'vidrio') {
                      onNavigate('vidrio-landing', { vidrioSlug: item.slug });
                    } else if (hubKind === 'lamina') {
                      onNavigate('lamina-landing', { laminaSlug: item.slug });
                    } else {
                      onNavigate('ciudad-landing', { citySlug: item.slug });
                    }
                  }}
                  className="group rounded-3xl bg-white border border-black/[0.08] p-6 flex flex-col justify-between hover:border-[#0052FF]/45 hover:shadow-lg hover:shadow-black/[0.04] transition-all duration-200"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F5F5F4] text-[11px] font-bold uppercase tracking-wider text-black/65">
                        <MapPin className="w-3 h-3 text-[#0052FF]" />
                        {item.estado}
                      </span>
                      <span className="text-[11px] font-mono text-black/35 group-hover:text-[#0052FF] transition-colors">
                        /{prefix}/{item.slug.slice(0, 14)}
                        {item.slug.length > 14 ? '…' : ''}
                      </span>
                    </div>

                    <h2
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-xl font-extrabold text-[#0D1117] group-hover:text-[#0052FF] transition-colors leading-snug"
                    >
                      {item.title}
                    </h2>

                    <p className="mt-2 text-sm font-medium text-[#0D1117]/80 line-clamp-2">
                      {item.hook}
                    </p>

                    <p className="mt-2 text-xs text-black/55 line-clamp-2 leading-relaxed">
                      {item.excerpt}
                    </p>
                  </div>

                  <div className="mt-5 pt-4 border-t border-black/[0.06] flex items-center justify-between text-xs font-bold uppercase tracking-wider text-[#0D1117] group-hover:text-[#0052FF] transition-colors">
                    <span>{ctaText}</span>
                    <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </a>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-black/15 text-xs font-bold uppercase tracking-wider disabled:opacity-35 hover:bg-black/5 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Anterior
            </button>

            <span className="font-mono text-xs text-black/60 px-2">
              Página {page} de {totalPages}
            </span>

            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-black/15 text-xs font-bold uppercase tracking-wider disabled:opacity-35 hover:bg-black/5 transition-colors"
            >
              Siguiente
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
