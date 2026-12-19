import React, { useState, useMemo, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Search,
  ArrowUpRight,
  Plus,
  Check,
  X,
  SlidersHorizontal
} from 'lucide-react';
import { CatalogProduct, SectorSlug, StorePillar } from '../data/catalogData';
import { useCatalog } from '../context/CatalogContext';
import { INDUSTRY_SECTORS, openWhatsAppWithQuote } from '../data/taxonomyData';
import { ActiveRoute } from '../components/Navbar';
import type { DynamicLandingEntry } from '../lib/landingService';
import {
  DEFAULT_STORE_FILTER,
  STORE_COLLECTIONS,
  slugifyStoreSegment,
  type StoreFilterState,
  type StoreSortBy
} from '../lib/storeUrl';
import { extractProductMeasure } from '../lib/productMeasure';
import { getPrimaryProductImage } from '../lib/productMedia';

interface StoreViewProps {
  filter: StoreFilterState;
  onFilterChange: (next: StoreFilterState, opts?: { replace?: boolean }) => void;
  onSelectProduct: (product: CatalogProduct) => void;
  onAddToCart: (product: CatalogProduct, variantLabel?: string, price?: number) => void;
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
  landing?: DynamicLandingEntry | null;
}

/** Maps known products to studio transparent cutouts when available */
function getStudioCutoutIfAvailable(product: CatalogProduct): string | null {
  const n = product.name.toLowerCase();
  if (n.includes('vidrio emplomado')) return '/products/orbit-01-vidrio.png';
  if (n.includes('lámina de plomo') || n.includes('lamina de plomo'))
    return '/products/orbit-02-lamina.png';
  if (n.includes('chaleco y falda')) return '/products/orbit-03-chaleco.png';
  if (n.includes('mandil') && !n.includes('porta'))
    return '/products/orbit-04-mandil.png';
  if (n.includes('lentes emplomados') || n.includes('goggle'))
    return '/products/orbit-05-lentes.png';
  if (n.includes('chasis')) return '/products/orbit-06-chasis.png';
  return null;
}

/* -------------------------------------------------------------------------- */
/*                   Frameless Minimalist Gallery Item                        */
/* -------------------------------------------------------------------------- */

const MinimalGalleryItem: React.FC<{
  product: CatalogProduct;
  index: number;
  onSelectProduct: (product: CatalogProduct) => void;
  onAddToCart: (product: CatalogProduct, variantLabel?: string, price?: number) => void;
}> = ({ product, index, onSelectProduct, onAddToCart }) => {
  const [variantIdx, setVariantIdx] = useState(0);
  const [added, setAdded] = useState(false);
  const { formatPrice } = useCatalog();

  const hasVariants = product.variants && product.variants.length > 0;
  const activeVariant = hasVariants ? product.variants[variantIdx] : null;
  const price = activeVariant ? activeVariant.price : product.basePrice;
  const priceUsd = activeVariant?.priceUsd ?? (!hasVariants ? product.priceUsd : undefined);
  const variantLabel = activeVariant ? activeVariant.label : 'Estándar de Línea';

  const cutout = getStudioCutoutIfAvailable(product);
  const primaryImg = getPrimaryProductImage(product.media);
  const hasRealMedia = Boolean(primaryImg);
  const imgSrc = primaryImg || cutout || '';
  const extractedMeasure = extractProductMeasure(product);
  const topBadge = extractedMeasure?.badge || product.leadEquivalency;

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    onAddToCart(product, variantLabel, price);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1400);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      onClick={() => onSelectProduct(product)}
      className="group cursor-pointer flex flex-col"
    >
      {/* Pure Uncluttered Canvas */}
      <div className="relative aspect-[1/1.04] rounded-[20px] bg-white overflow-hidden flex items-center justify-center p-6 sm:p-8 transition-shadow duration-500 group-hover:shadow-[0_24px_48px_-18px_rgba(13,17,23,0.08)]">
        {/* Whisper-quiet index & lead equivalency */}
        <span className="absolute top-3.5 left-3.5 sm:top-4 sm:left-4 font-mono text-[10px] font-medium text-[#475569]">
          {String(index + 1).padStart(2, '0')}
        </span>

        {topBadge && (
          <span className="absolute top-3 right-3 sm:top-3.5 sm:right-3.5 px-2 py-0.5 rounded-full bg-[#F7F7F4] border border-[#0052FF]/15 font-mono text-[10px] font-bold text-[#0052FF] max-w-[74%] truncate">
            {topBadge}
          </span>
        )}

        {/* Product Image */}
        <img
          src={imgSrc}
          alt={product.name}
          loading="lazy"
          className={`max-h-[72%] max-w-[78%] object-contain transition-transform duration-500 ease-out group-hover:scale-[1.05] ${
            !hasRealMedia && cutout
              ? 'drop-shadow-[0_14px_24px_rgba(13,17,23,0.12)]'
              : 'mix-blend-multiply'
          }`}
        />

        {/* Desktop Floating Quick-Add Bar (Hover on lg+) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="hidden lg:flex absolute inset-x-3 bottom-3 items-center justify-between gap-1.5 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300"
        >
          {hasVariants ? (
            <div className="flex items-center gap-1 bg-[#F7F7F4]/95 backdrop-blur-md px-2 py-1 rounded-full border border-[#0D1117]/[0.06] overflow-x-auto no-scrollbar max-w-[72%]">
              {product.variants.slice(0, 3).map((v, idx) => (
                <button
                  key={v.id || v.label}
                  type="button"
                  onClick={() => setVariantIdx(idx)}
                  className={`px-2 py-0.5 rounded-full font-mono text-[9px] shrink-0 transition-colors ${
                    idx === variantIdx
                      ? 'bg-[#0D1117] text-white font-semibold'
                      : 'text-[#334155] hover:text-[#0D1117]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={handleQuickAdd}
            aria-label={`Agregar ${product.name}`}
            className={`ml-auto h-8 px-3.5 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-1 transition-colors shadow-sm ${
              added
                ? 'bg-emerald-600 text-white'
                : 'bg-[#0D1117] text-white hover:bg-[#0052FF]'
            }`}
          >
            {added ? (
              <>
                <Check className="w-3 h-3" />
                <span>Listo</span>
              </>
            ) : (
              <>
                <Plus className="w-3 h-3" />
                <span>Agregar</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Touch-Friendly Quick-Add & Variant Bar Below Image (Mobile/Tablet < lg) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex lg:hidden items-center justify-between gap-2 pt-2.5"
      >
        {hasVariants ? (
          <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-full border border-[#0D1117]/[0.08] overflow-x-auto no-scrollbar min-w-0 flex-1">
            {product.variants.slice(0, 3).map((v, idx) => (
              <button
                key={v.id || v.label}
                type="button"
                onClick={() => setVariantIdx(idx)}
                className={`px-2.5 py-1 rounded-full font-mono text-[10px] shrink-0 transition-colors ${
                  idx === variantIdx
                    ? 'bg-[#0D1117] text-white font-semibold'
                    : 'text-[#334155]'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        ) : (
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#334155] truncate">
            {product.sku ? `SKU ${product.sku}` : 'En Stock'}
          </span>
        )}

        <button
          type="button"
          onClick={handleQuickAdd}
          aria-label={`Agregar ${product.name}`}
          className={`shrink-0 h-8 px-3.5 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-1 transition-colors shadow-sm ${
            added
              ? 'bg-emerald-600 text-white'
              : 'bg-[#0D1117] text-white active:bg-[#0052FF]'
          }`}
        >
          {added ? (
            <>
              <Check className="w-3 h-3" />
              <span>Listo</span>
            </>
          ) : (
            <>
              <Plus className="w-3 h-3" />
              <span>Agregar</span>
            </>
          )}
        </button>
      </div>

      {/* Frameless Caption Below Canvas */}
      <div className="pt-3.5 px-0.5 flex items-baseline justify-between gap-4">
        <div className="min-w-0">
          <h3
            style={{ fontFamily: "'Outfit', sans-serif" }}
            className="text-[15px] font-bold text-[#0D1117] group-hover:text-[#0052FF] transition-colors truncate"
          >
            {product.name}
          </h3>
          <p className="text-xs text-[#334155] truncate mt-0.5">
            {hasVariants
              ? `${variantLabel} · ${product.variants.length} medidas`
              : extractedMeasure
                ? `${extractedMeasure.badge}${
                    extractedMeasure.pbNote &&
                    !extractedMeasure.badge.includes(extractedMeasure.pbNote)
                      ? ` (${extractedMeasure.pbNote})`
                      : ''
                  } · ${product.subcategory}`
                : product.subcategory}
          </p>
        </div>

        <span
          style={{ fontFamily: "'Outfit', sans-serif" }}
          className="shrink-0 text-[15px] font-extrabold text-[#0D1117] tabular-nums"
        >
          {formatPrice(price, { priceUsd, decimals: 0 })}
        </span>
      </div>
    </motion.article>
  );
};

/* -------------------------------------------------------------------------- */
/*                           Main StoreView Component                         */
/* -------------------------------------------------------------------------- */

export const StoreView: React.FC<StoreViewProps> = ({
  filter,
  onFilterChange,
  onSelectProduct,
  onAddToCart,
  onNavigate,
  landing = null
}) => {
  const { products } = useCatalog();
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    if (!mobileFiltersOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileFiltersOpen]);

  const activeFiltersCount =
    (filter.collection !== 'all' ? 1 : 0) +
    (filter.subcategory ? 1 : 0) +
    (filter.sector ? 1 : 0);

  const activeCollectionObj =
    STORE_COLLECTIONS.find((c) => c.id === filter.collection) ||
    STORE_COLLECTIONS[0];

  const availableSubcategories = useMemo(() => {
    const subs = new Map<string, string>();
    for (const p of products) {
      if (!activeCollectionObj.match(p)) continue;
      if (p.subcategory) {
        const slug = slugifyStoreSegment(p.subcategory);
        if (slug && !subs.has(slug)) subs.set(slug, p.subcategory);
      }
    }
    return Array.from(subs.entries()).map(([slug, label]) => ({ slug, label }));
  }, [products, activeCollectionObj]);

  const filteredProducts = useMemo(() => {
    const activeSubSlug = filter.subcategory
      ? slugifyStoreSegment(filter.subcategory)
      : null;

    return products
      .filter((p) => {
        if (!activeCollectionObj.match(p)) return false;
        if (
          activeSubSlug &&
          slugifyStoreSegment(p.subcategory) !== activeSubSlug
        ) {
          return false;
        }
        if (filter.sector && !p.sectors.includes(filter.sector)) return false;
        if (filter.q.trim()) {
          const q = filter.q.toLowerCase();
          const matchName = p.name.toLowerCase().includes(q);
          const matchSku = p.sku.toLowerCase().includes(q);
          const matchSub = p.subcategory.toLowerCase().includes(q);
          const matchVariant = p.variants.some((v) =>
            v.label.toLowerCase().includes(q)
          );
          return matchName || matchSku || matchSub || matchVariant;
        }
        return true;
      })
      .sort((a, b) => {
        if (filter.sort === 'price-asc') return a.basePrice - b.basePrice;
        if (filter.sort === 'price-desc') return b.basePrice - a.basePrice;
        return 0;
      });
  }, [products, activeCollectionObj, filter]);

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117] pt-8 sm:pt-10 pb-28">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-10">
        {/* ===================================================================
            MINIMALIST EDITORIAL HEADER
        =================================================================== */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 sm:pb-10 border-b border-[#0D1117]/[0.08]">
          <div>
            {landing ? (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate('zonas')}
                  className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[#334155] hover:text-[#0052FF] transition-colors mb-3 text-left font-medium"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0052FF]" />
                  <span>
                    ARCHIVO &amp; TIENDA OFICIAL · {landing.ciudad}, {landing.estado} ·{' '}
                    <span className="text-[#0052FF] font-semibold">NOM-229-SSA1</span>
                  </span>
                </button>
                <h1
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-3xl sm:text-5xl font-extrabold tracking-[-0.035em] text-[#0D1117] leading-[1.06] max-w-3xl"
                >
                  {landing.hook}
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#1E293B] leading-relaxed max-w-2xl">
                  {landing.excerpt}
                </p>
              </>
            ) : (
              <>
                <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#334155] font-medium mb-3">
                  ARCHIVO &amp; TIENDA OFICIAL ·{' '}
                  <span className="text-[#0052FF] font-semibold">NOM-229-SSA1</span>
                </div>
                <h1
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-4xl sm:text-5xl tracking-[-0.035em] text-[#0D1117] leading-none"
                >
                  <span className="font-extralight text-[#1E293B]">Catálogo </span>
                  <span className="font-extrabold text-[#0D1117]">Clínico</span>
                  <span className="font-extrabold text-[#0052FF]">.</span>
                </h1>
              </>
            )}
          </div>

          {/* Minimalist Search & Sort Line */}
          <div className="w-full lg:w-auto flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6">
            <div className="relative w-full sm:w-72 border-b border-[#334155]/40 focus-within:border-[#0052FF] transition-colors pb-1.5">
              <Search className="w-3.5 h-3.5 text-[#334155] absolute left-0 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={filter.q}
                onChange={(e) =>
                  onFilterChange({ ...filter, q: e.target.value }, { replace: true })
                }
                placeholder="Buscar pieza, medida o SKU..."
                className="w-full pl-6 pr-6 bg-transparent text-xs sm:text-sm text-[#0D1117] placeholder:text-[#475569] focus:outline-none"
              />
              {filter.q && (
                <button
                  type="button"
                  onClick={() => onFilterChange({ ...filter, q: '' })}
                  className="absolute right-0 top-1/2 -translate-y-1/2 text-[#334155] hover:text-[#0D1117]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2.5 sm:gap-3">
              <select
                value={filter.sort}
                onChange={(e) =>
                  onFilterChange({ ...filter, sort: e.target.value as StoreSortBy })
                }
                aria-label="Ordenar productos"
                className="bg-transparent border-b border-[#334155]/40 pb-1 font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.08em] sm:tracking-[0.14em] text-[#1E293B] font-medium focus:outline-none cursor-pointer max-w-[168px] sm:max-w-none truncate"
              >
                <option value="featured">Orden: Destacados</option>
                <option value="price-asc">Precio: Menor a Mayor</option>
                <option value="price-desc">Precio: Mayor a Menor</option>
              </select>

              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className={`lg:hidden inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border font-mono text-[10px] uppercase tracking-[0.12em] transition-colors shrink-0 ${
                  activeFiltersCount > 0
                    ? 'bg-[#0D1117] text-white border-[#0D1117]'
                    : 'bg-white text-[#0D1117] border-[#0D1117]/15'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Filtros</span>
                {activeFiltersCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#0052FF] text-white text-[9px] leading-none">
                    {activeFiltersCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </header>

        {/* ===================================================================
            SPLIT SHOWROOM: LEFT STICKY INDEX + RIGHT FRAMELESS GALLERY
        =================================================================== */}
        <div className="pt-8 sm:pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* LEFT COLUMN: STICKY ARCHITECTURAL INDEX (Desktop lg+ only) */}
          <aside className="hidden lg:block lg:col-span-3 lg:sticky lg:top-24 space-y-10">
            {/* Collections List */}
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#1E293B] font-semibold mb-4">
                Colecciones
              </div>
              <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-2 lg:pb-0">
                {STORE_COLLECTIONS.map((col) => {
                  const active = filter.collection === col.id;
                  const count = products.filter(col.match).length;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() =>
                        onFilterChange({
                          ...filter,
                          collection: col.id,
                          subcategory: null
                        })
                      }
                      className={`group flex items-baseline justify-between gap-3 py-2 text-left transition-colors shrink-0 border-b border-transparent lg:border-[#0D1117]/[0.08] ${
                        active ? 'text-[#0D1117]' : 'text-[#334155] hover:text-[#0052FF]'
                      }`}
                    >
                      <div className="flex items-baseline gap-2.5">
                        <span
                          className={`font-mono text-[10px] ${
                            active
                              ? 'text-[#0052FF] font-bold'
                              : 'text-[#64748B] group-hover:text-[#0052FF]'
                          }`}
                        >
                          {col.number}
                        </span>
                        <span
                          style={{ fontFamily: "'Outfit', sans-serif" }}
                          className={`text-sm tracking-tight ${
                            active ? 'font-extrabold text-[#0D1117]' : 'font-normal'
                          }`}
                        >
                          {col.label}
                        </span>
                      </div>
                      <span
                        className={`font-mono text-[10px] ${
                          active ? 'text-[#0052FF] font-semibold' : 'text-[#475569]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Sector Filter */}
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#1E293B] font-semibold mb-3">
                Especialidad
              </div>
              <div className="flex flex-wrap lg:flex-col gap-1.5">
                {INDUSTRY_SECTORS.map((sec) => {
                  const active = filter.sector === sec.slug;
                  return (
                    <button
                      key={sec.slug}
                      type="button"
                      onClick={() =>
                        onFilterChange({
                          ...filter,
                          sector: active ? null : sec.slug
                        })
                      }
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className={`text-left text-xs py-1 transition-colors flex items-center justify-between ${
                        active
                          ? 'font-extrabold text-[#0052FF]'
                          : 'font-normal text-[#334155] hover:text-[#0052FF]'
                      }`}
                    >
                      <span>{sec.shortTitle}</span>
                      {active && <span className="font-mono text-[10px]">✕</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Minimalist Custom Engineering Links */}
            <div className="pt-6 border-t border-[#0D1117]/[0.1] space-y-3">
              <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#1E293B] font-semibold">
                Corte a Medida
              </div>
              <button
                type="button"
                onClick={() => onNavigate('vidrio-personalizado')}
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="group w-full flex items-center justify-between text-xs font-bold text-[#0D1117] hover:text-[#0052FF] transition-colors py-1"
              >
                <span>Cotizador de Vidrio PbO</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-50 group-hover:opacity-100 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('blindaje-personalizado')}
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="group w-full flex items-center justify-between text-xs font-bold text-[#0D1117] hover:text-[#0052FF] transition-colors py-1"
              >
                <span>Calculadora de Blindaje</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-50 group-hover:opacity-100 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </div>
          </aside>

          {/* RIGHT COLUMN: FRAMELESS 3-COLUMN GALLERY (Cols 4-12) */}
          <div className="lg:col-span-9">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#334155]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-[#1E293B]">
                  <span className="text-[#0052FF] font-bold">{activeCollectionObj.number}</span> —{' '}
                  {activeCollectionObj.label}
                </span>
                {filter.subcategory && (
                  <button
                    type="button"
                    onClick={() => onFilterChange({ ...filter, subcategory: null })}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-[#0D1117]/12 text-[#0D1117] hover:text-[#0052FF]"
                  >
                    <span>
                      {availableSubcategories.find(
                        (s) => s.slug === filter.subcategory
                      )?.label || filter.subcategory}
                    </span>
                    <span>✕</span>
                  </button>
                )}
                {filter.sector && (
                  <button
                    type="button"
                    onClick={() => onFilterChange({ ...filter, sector: null })}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0052FF]/10 text-[#0052FF]"
                  >
                    <span>
                      {INDUSTRY_SECTORS.find((s) => s.slug === filter.sector)
                        ?.shortTitle || filter.sector}
                    </span>
                    <span>✕</span>
                  </button>
                )}
              </div>
              <span className="font-semibold text-[#1E293B]">{filteredProducts.length} piezas</span>
            </div>

            {availableSubcategories.length > 1 && filter.collection !== 'all' && (
              <div className="hidden lg:flex flex-wrap items-center gap-1.5 mb-7">
                <button
                  type="button"
                  onClick={() => onFilterChange({ ...filter, subcategory: null })}
                  className={`px-3 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                    !filter.subcategory
                      ? 'bg-[#0D1117] text-white font-semibold'
                      : 'bg-white text-[#1E293B] border border-[#0D1117]/10 hover:border-[#0052FF] hover:text-[#0052FF]'
                  }`}
                >
                  Todas
                </button>
                {availableSubcategories.map((sub) => {
                  const active = filter.subcategory === sub.slug;
                  return (
                    <button
                      key={sub.slug}
                      type="button"
                      onClick={() =>
                        onFilterChange({
                          ...filter,
                          subcategory: active ? null : sub.slug
                        })
                      }
                      className={`px-3 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] transition-colors ${
                        active
                          ? 'bg-[#0052FF] text-white font-semibold'
                          : 'bg-white text-[#1E293B] border border-[#0D1117]/10 hover:border-[#0052FF] hover:text-[#0052FF]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  );
                })}
              </div>
            )}

            {filteredProducts.length === 0 ? (
              <div className="py-24 text-center">
                <p
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-xl font-light text-[#0D1117]/50 mb-4"
                >
                  No encontramos piezas con ese filtro.
                </p>
                <button
                  type="button"
                  onClick={() => onFilterChange(DEFAULT_STORE_FILTER)}
                  className="font-mono text-xs uppercase tracking-[0.18em] text-[#0D1117] border-b border-[#0D1117] pb-1"
                >
                  Ver todo el archivo
                </button>
              </div>
            ) : (
              <motion.div
                layout
                className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-x-7 gap-y-11"
              >
                <AnimatePresence mode="popLayout">
                  {filteredProducts.map((product, idx) => (
                    <MinimalGalleryItem
                      key={product.id}
                      product={product}
                      index={idx}
                      onSelectProduct={onSelectProduct}
                      onAddToCart={onAddToCart}
                    />
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        </div>

        {/* Dynamic Regional SEO Block for /tiendas/:slug */}
        {landing && (
          <section className="mt-16 sm:mt-24 pt-12 border-t border-[#0D1117]/[0.08]">
            <div className="rounded-3xl bg-white border border-[#0D1117]/[0.08] p-7 sm:p-10 shadow-xs">
              <div className="max-w-4xl">
                <div className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#0052FF] font-semibold mb-3">
                  COBERTURA COMERCIAL Y ENVÍOS ASEGURADOS · {landing.ciudad}, {landing.estado}
                </div>
                <h2
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0D1117] leading-tight"
                >
                  {landing.title}
                </h2>
                <p className="mt-3 text-sm sm:text-base text-[#0D1117]/70 leading-relaxed">
                  {landing.faqExcerpt || landing.excerpt}
                </p>
                {landing.parrafoSeo && (
                  <p className="mt-4 text-sm sm:text-base text-[#0D1117]/65 leading-relaxed">
                    {landing.parrafoSeo}
                  </p>
                )}

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsAppWithQuote(
                        `Hola ARXEM, busco cotizar equipos e insumos para rayos X en ${landing.ciudad}, ${landing.estado}.`
                      )
                    }
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#0D1117] text-white text-xs font-bold uppercase tracking-wider hover:bg-[#0052FF] transition-colors"
                  >
                    <span>Cotizar por WhatsApp</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('vidrio-personalizado')}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-[#0D1117]/15 text-[#0D1117] text-xs font-bold uppercase tracking-wider hover:bg-[#0D1117]/5 transition-colors"
                  >
                    <span>Vidrio a Medida</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('zonas')}
                    className="inline-flex items-center gap-1.5 px-4 py-3 text-xs font-medium text-[#0D1117]/65 hover:text-[#0052FF] transition-colors"
                  >
                    <span>Ver todas las zonas y tiendas</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
        {/* ===================================================================
            MOBILE SEPARATE FILTERS DRAWER (Colecciones + Subcategorías + Sector)
        =================================================================== */}
        <AnimatePresence>
          {mobileFiltersOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileFiltersOpen(false)}
              className="fixed inset-0 z-[85] lg:hidden bg-black/45 backdrop-blur-xs flex justify-end"
            >
              <motion.div
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[380px] h-[100dvh] bg-[#F7F7F4] text-[#0D1117] flex flex-col justify-between shadow-2xl"
              >
                {/* Drawer Header */}
                <div className="px-5 py-4 border-b border-[#0D1117]/10 flex items-center justify-between bg-white">
                  <div className="flex items-center gap-2.5">
                    <SlidersHorizontal className="w-4 h-4 text-[#0052FF]" />
                    <span
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-base font-extrabold tracking-tight"
                    >
                      Filtros del Catálogo
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {activeFiltersCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onFilterChange(DEFAULT_STORE_FILTER)}
                        className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#0052FF] font-semibold px-2 py-1"
                      >
                        Limpiar ({activeFiltersCount})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setMobileFiltersOpen(false)}
                      aria-label="Cerrar filtros"
                      className="p-2 rounded-full hover:bg-[#0D1117]/5 text-[#0D1117]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Scrollable Filter Sections */}
                <div className="flex-1 overflow-y-auto px-5 py-5 space-y-7 overscroll-contain">
                  {/* 01 Colecciones */}
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#334155] font-semibold mb-3">
                      01 // Colecciones
                    </div>
                    <div className="space-y-1.5">
                      {STORE_COLLECTIONS.map((col) => {
                        const active = filter.collection === col.id;
                        const count = products.filter(col.match).length;
                        return (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() =>
                              onFilterChange({
                                ...filter,
                                collection: col.id,
                                subcategory: null
                              })
                            }
                            className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-left transition-colors ${
                              active
                                ? 'bg-[#0D1117] text-white'
                                : 'bg-white text-[#1E293B] border border-[#0D1117]/[0.08]'
                            }`}
                          >
                            <div className="flex items-baseline gap-2.5 min-w-0">
                              <span
                                className={`font-mono text-[10px] shrink-0 ${
                                  active ? 'text-[#60A5FA]' : 'text-[#64748B]'
                                }`}
                              >
                                {col.number}
                              </span>
                              <span
                                style={{ fontFamily: "'Outfit', sans-serif" }}
                                className={`text-sm truncate ${
                                  active ? 'font-bold' : 'font-normal'
                                }`}
                              >
                                {col.label}
                              </span>
                            </div>
                            <span
                              className={`font-mono text-[10px] shrink-0 ${
                                active ? 'text-white/75' : 'text-[#475569]'
                              }`}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 02 Subcategorías (always grouped here on mobile) */}
                  {availableSubcategories.length > 0 && (
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#334155] font-semibold mb-3">
                        02 // Subcategorías
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onFilterChange({ ...filter, subcategory: null })}
                          className={`px-3 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.1em] transition-colors ${
                            !filter.subcategory
                              ? 'bg-[#0D1117] text-white font-semibold'
                              : 'bg-white text-[#1E293B] border border-[#0D1117]/[0.1]'
                          }`}
                        >
                          Todas
                        </button>
                        {availableSubcategories.map((sub) => {
                          const active = filter.subcategory === sub.slug;
                          return (
                            <button
                              key={sub.slug}
                              type="button"
                              onClick={() =>
                                onFilterChange({
                                  ...filter,
                                  subcategory: active ? null : sub.slug
                                })
                              }
                              className={`px-3 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.1em] transition-colors text-left ${
                                active
                                  ? 'bg-[#0052FF] text-white font-semibold'
                                  : 'bg-white text-[#1E293B] border border-[#0D1117]/[0.1]'
                              }`}
                            >
                              {sub.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 03 Especialidad */}
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#334155] font-semibold mb-3">
                      03 // Especialidad
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {INDUSTRY_SECTORS.map((sec) => {
                        const active = filter.sector === sec.slug;
                        return (
                          <button
                            key={sec.slug}
                            type="button"
                            onClick={() =>
                              onFilterChange({
                                ...filter,
                                sector: active ? null : sec.slug
                              })
                            }
                            style={{ fontFamily: "'Outfit', sans-serif" }}
                            className={`px-3 py-2 rounded-xl text-xs text-left transition-colors flex items-center justify-between ${
                              active
                                ? 'bg-[#0052FF] text-white font-bold'
                                : 'bg-white text-[#1E293B] border border-[#0D1117]/[0.08] font-normal'
                            }`}
                          >
                            <span className="truncate">{sec.shortTitle}</span>
                            {active && <span className="font-mono text-[10px] shrink-0">✕</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 04 Corte a Medida */}
                  <div className="pt-4 border-t border-[#0D1117]/10 space-y-2">
                    <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#334155] font-semibold mb-2">
                      04 // Corte a Medida
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileFiltersOpen(false);
                        onNavigate('vidrio-personalizado');
                      }}
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-[#0D1117]/[0.06] text-xs font-bold text-[#0D1117]"
                    >
                      <span>Cotizador de Vidrio PbO</span>
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileFiltersOpen(false);
                        onNavigate('blindaje-personalizado');
                      }}
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-[#0D1117]/[0.06] text-xs font-bold text-[#0D1117]"
                    >
                      <span>Calculadora de Blindaje</span>
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
                    </button>
                  </div>
                </div>

                {/* Drawer Footer */}
                <div className="p-4 border-t border-[#0D1117]/10 bg-white pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen(false)}
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="w-full h-11 rounded-full bg-[#0D1117] text-white text-xs font-extrabold uppercase tracking-[0.14em]"
                  >
                    Ver {filteredProducts.length} piezas
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
};
