import React from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import type { ActiveRoute } from '../../components/Navbar';
import type {
  CatalogProduct,
  SectorSlug,
  StorePillar
} from '../../data/catalogData';
import { INDUSTRY_SECTORS } from '../../data/taxonomyData';

export interface IndustryNavigateOptions {
  pillar?: StorePillar;
  category?: string;
  subcategory?: string;
  sector?: SectorSlug;
  industrySlug?: SectorSlug;
  productId?: string;
}

export interface IndustryLandingProps {
  onNavigate: (route: ActiveRoute, options?: IndustryNavigateOptions) => void;
  onSelectProduct: (product: CatalogProduct) => void;
  onAddToCart: (
    product: CatalogProduct,
    variantLabel?: string,
    price?: number,
    quantity?: number
  ) => void;
}

export const IndustrySubnavBar: React.FC<{
  activeSlug: SectorSlug;
  onNavigate: (route: ActiveRoute, options?: IndustryNavigateOptions) => void;
}> = ({ activeSlug, onNavigate }) => {
  return (
    <div className="border-b border-[#0D1117]/[0.07] bg-[#F7F7F4]/90 backdrop-blur-md">
      <div className="max-w-[1380px] mx-auto px-6 sm:px-10 h-12 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => onNavigate('industrias')}
          className="group inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D1117]/55 hover:text-[#0052FF] transition-colors shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
          <span>Atlas de Industrias</span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {INDUSTRY_SECTORS.map((sec) => {
            const active = sec.slug === activeSlug;
            return (
              <button
                key={sec.slug}
                type="button"
                onClick={() =>
                  onNavigate('industria-detalle', { industrySlug: sec.slug })
                }
                className={`px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.14em] transition-all ${
                  active
                    ? 'bg-[#0D1117] text-white font-semibold'
                    : 'text-[#0D1117]/45 hover:text-[#0D1117] hover:bg-white/70'
                }`}
              >
                {sec.number} {sec.shortTitle}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onNavigate('tienda', { sector: activeSlug })}
          className="hidden md:inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[#0052FF] hover:underline shrink-0"
        >
          <span>Ver Tienda Filtrada</span>
          <ArrowUpRight className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
