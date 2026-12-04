import React, { useEffect, useState, useCallback, useRef } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowLeft, MapPin, ShieldAlert } from 'lucide-react';
import { HomeView } from './HomeView';
import { getLandingBySlug, type DynamicLandingEntry } from '../lib/landingService';
import { type CatalogProduct, type SectorSlug, type StorePillar } from '../data/catalogData';
import { type ActiveRoute } from '../components/Navbar';

interface DynamicHomeLandingViewProps {
  slug: string;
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
    }
  ) => void;
  onSelectProduct: (product: CatalogProduct) => void;
  onAddToCart: (product: CatalogProduct, variantLabel?: string, price?: number) => void;
  onLandingResolved?: (entry: DynamicLandingEntry | null) => void;
}

export const DynamicHomeLandingView: React.FC<DynamicHomeLandingViewProps> = ({
  slug,
  onNavigate,
  onSelectProduct,
  onAddToCart,
  onLandingResolved,
}) => {
  const [loading, setLoading] = useState(true);
  const [landing, setLanding] = useState<DynamicLandingEntry | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const lastSerializedRef = useRef<string>('');

  const loadLanding = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        lastSerializedRef.current = '';
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
        }
      }
      setErrorMsg(null);
      const { entry, error } = await getLandingBySlug(slug);
      const serialized = entry ? JSON.stringify(entry) : 'null';

      if (!silent || serialized !== lastSerializedRef.current) {
        lastSerializedRef.current = serialized;
        setLanding(entry);
        onLandingResolved?.(entry);
      }

      setErrorMsg(error ?? null);
      if (!silent) {
        setLoading(false);
      }
    },
    [slug, onLandingResolved]
  );

  useEffect(() => {
    void loadLanding(false);

    const handleFocus = () => {
      void loadLanding(true);
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
      onLandingResolved?.(null);
    };
  }, [loadLanding, onLandingResolved]);

  useEffect(() => {
    if (loading || !landing) return;
    const rafId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    const timerId = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 250);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [loading, landing?.slug]);

  if (loading) {
    return (
      <div className="min-h-[82vh] bg-[#FAFAFA] flex flex-col items-center justify-center px-4 py-24">
        <div className="w-10 h-10 rounded-full border-2 border-[#0D1117]/15 border-t-[#0052FF] animate-spin mb-5" />
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-black/50">
          Cargando cobertura regional...
        </p>
      </div>
    );
  }

  if (!landing) {
    return (
      <div className="min-h-[80vh] bg-[#FAFAFA] flex items-center justify-center px-4 py-20">
        <div className="max-w-lg w-full rounded-3xl bg-white border border-black/10 p-8 sm:p-10 text-center shadow-sm">
          <div className="w-12 h-12 rounded-2xl bg-black/5 flex items-center justify-center mx-auto mb-5">
            <ShieldAlert className="w-6 h-6 text-[#0D1117]/70" />
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-black/45">
            Zona no encontrada · 404
          </span>
          <h1
            style={{ fontFamily: "'Outfit', sans-serif" }}
            className="mt-2 text-2xl sm:text-3xl font-extrabold text-[#0D1117]"
          >
            Esta landing regional no está disponible
          </h1>
          <p className="mt-3 text-sm text-black/60 leading-relaxed">
            La ruta <span className="font-mono text-xs bg-black/5 px-2 py-0.5 rounded">/ciudades/{slug}</span> no tiene una fila activa en Supabase o fue retirada del catálogo de zonas.
          </p>
          {errorMsg && (
            <p className="mt-3 text-xs font-mono text-red-600 bg-red-50 rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('zonas')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#0D1117] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#0052FF] transition-colors"
            >
              <MapPin className="w-4 h-4" />
              Explorar todas las zonas
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-black/15 text-[#0D1117] text-xs font-bold uppercase tracking-wider hover:bg-black/5 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Ir al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <HomeView
      onNavigate={onNavigate}
      onSelectProduct={onSelectProduct}
      onAddToCart={onAddToCart}
      landing={landing}
    />
  );
};
