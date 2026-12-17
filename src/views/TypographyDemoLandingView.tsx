import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Palette, Sparkles, Type } from 'lucide-react';
import { CustomShieldingLanding } from './CustomShieldingLanding';
import {
  formatLandingUbicacion,
  getLaminaBySlug,
  type DynamicLandingEntry,
} from '../lib/landingService';
import {
  type CatalogProduct,
  type SectorSlug,
  type StorePillar,
} from '../data/catalogData';
import { type ActiveRoute } from '../components/Navbar';

interface TypographyDemoLandingViewProps {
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
  onSelectProduct: (product: CatalogProduct) => void;
  onAddToCart: (product: CatalogProduct, variantLabel?: string, price?: number) => void;
}

type WeightPresetId = 'dual-200' | 'dual-300' | 'editorial-serif' | 'current-flat';
type TonePresetId = 'graphite' | 'navy' | 'amber';

const TEPATITLAN_SEED_ENTRY: DynamicLandingEntry = {
  id: '75',
  slug: 'cotizacion-de-laminas-de-plomo-en-tepatitlan-jalisco',
  title: 'Cotización de Láminas de Plomo en Tepatitlán Jalisco',
  ciudad: 'Tepatitlán',
  estado: 'Jalisco',
  hook: 'Cotización de Láminas de Plomo para Rayos X en Tepatitlán Jalisco',
  excerpt:
    'Encuentra láminas de plomo para salas de rayos X en Tepatitlán Jalisco. Solicita precios y cotizaciones con ARXEM.',
  faqHook: 'Cotización de Láminas de Plomo para Rayos X en Tepatitlán Jalisco',
  faqExcerpt:
    'Encuentra láminas de plomo para salas de rayos X en Tepatitlán Jalisco. Solicita precios y cotizaciones con ARXEM.',
  parrafoSeo:
    '¿Buscas precios de láminas de plomo en Tepatitlán Jalisco, México? Con ARXEM Protección contra rayos X puedes solicitar una cotización de láminas emplomadas para instalaciones radiológicas. Nuestro catálogo está dirigido a hospitales, clínicas, laboratorios y empresas constructoras. Comparte las especificaciones técnicas de tu proyecto, incluyendo dimensiones, espesor requerido y cantidades, para consultar disponibilidad y condiciones de entrega en Tepatitlán Jalisco. El blindaje debe ajustarse al diseño aprobado por un especialista.',
  metaTitle:
    'Cotización de Láminas de Plomo en Tepatitlán Jalisco | ARXEM Protección contra rayos X',
  metaDescription:
    'Cotización de láminas de plomo en Tepatitlán Jalisco, México. Consulta precios con ARXEM Protección contra rayos X.',
  keywords: 'Cotización de Láminas de Plomo',
  fraseBusqueda: 'Cotización de Láminas de Plomo',
  activo: true,
  kind: 'lamina',
};

const WEIGHT_PRESETS: Array<{
  id: WeightPresetId;
  code: string;
  label: string;
  desc: string;
}> = [
  {
    id: 'dual-200',
    code: '01',
    label: 'Fino 200 + ExtraBold 800',
    desc: 'Contraste arquitectónico (200 / 800)',
  },
  {
    id: 'dual-300',
    code: '02',
    label: 'Trazo 300 + Bold 700',
    desc: 'Fino más firme con cuerpo 700',
  },
  {
    id: 'editorial-serif',
    code: '03',
    label: 'Regular 400 + Serif Itálica',
    desc: 'Outfit 400/800 + Instrument Serif',
  },
  {
    id: 'current-flat',
    code: '04',
    label: 'Actual (100% ExtraBold)',
    desc: 'Referencia actual en producción',
  },
];

const TONE_PALETTES: Record<
  TonePresetId,
  {
    label: string;
    swatch: string;
    lightColor: string;
    strongColor: string;
    accentColor: string;
    eyebrowColor: string;
    bodyColor: string;
    dotColor: string;
  }
> = {
  graphite: {
    label: 'Grafito Oscuro + Azul',
    swatch: '#1E293B',
    lightColor: '#1E293B',
    strongColor: '#0D1117',
    accentColor: '#0052FF',
    eyebrowColor: '#334155',
    bodyColor: '#1E293B',
    dotColor: '#0052FF',
  },
  navy: {
    label: 'Marino Clínico + Tinta',
    swatch: '#1E3A8A',
    lightColor: '#1E3A8A',
    strongColor: '#0D1117',
    accentColor: '#0F172A',
    eyebrowColor: '#1E3A8A',
    bodyColor: '#0F172A',
    dotColor: '#1E3A8A',
  },
  amber: {
    label: 'Carbón + Ámbar Dosimetría',
    swatch: '#B45309',
    lightColor: '#334155',
    strongColor: '#0D1117',
    accentColor: '#B45309',
    eyebrowColor: '#334155',
    bodyColor: '#1E293B',
    dotColor: '#B45309',
  },
};

export const TypographyDemoLandingView: React.FC<TypographyDemoLandingViewProps> = ({
  onNavigate,
  onSelectProduct,
  onAddToCart,
}) => {
  const [landing, setLanding] = useState<DynamicLandingEntry>(TEPATITLAN_SEED_ENTRY);
  const [weightPreset, setWeightPreset] = useState<WeightPresetId>('dual-200');
  const [tone, setTone] = useState<TonePresetId>('graphite');
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  useEffect(() => {
    let active = true;
    void getLaminaBySlug('cotizacion-de-laminas-de-plomo-en-tepatitlan-jalisco').then(
      ({ entry }) => {
        if (active && entry) {
          setLanding(entry);
        }
      }
    );
    return () => {
      active = false;
    };
  }, []);

  const palette = TONE_PALETTES[tone];
  const ubicacion = formatLandingUbicacion(landing.ciudad, landing.estado);

  const renderDemoHeader = () => {
    return (
      <>
        <div className="max-w-3xl">
          <button
            type="button"
            onClick={() => onNavigate('zonas')}
            className="flex items-center gap-2.5 mb-4 text-left group"
          >
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: palette.dotColor }}
            />
            <span
              className="font-mono text-[11px] uppercase tracking-[0.22em] font-semibold transition-colors"
              style={{ color: palette.eyebrowColor }}
            >
              02 — INGENIERÍA DE BLINDAJE ESTRUCTURAL · {ubicacion} · PUREZA 99.9% PB
            </span>
          </button>

          {weightPreset === 'dual-200' && (
            <h1
              style={{ fontFamily: "'Outfit', sans-serif" }}
              className="text-3xl sm:text-5xl lg:text-[56px] leading-[1.03] tracking-[-0.035em]"
            >
              <span className="font-extralight" style={{ color: palette.lightColor }}>
                Cotización de{' '}
              </span>
              <span className="font-extrabold" style={{ color: palette.strongColor }}>
                Láminas de Plomo{' '}
              </span>
              <span className="font-extralight" style={{ color: palette.lightColor }}>
                para Rayos X{' '}
              </span>
              <span className="font-bold" style={{ color: palette.accentColor }}>
                en Tepatitlán, Jalisco.
              </span>
            </h1>
          )}

          {weightPreset === 'dual-300' && (
            <h1
              style={{ fontFamily: "'Outfit', sans-serif" }}
              className="text-3xl sm:text-5xl lg:text-[56px] leading-[1.04] tracking-[-0.03em]"
            >
              <span className="font-light" style={{ color: palette.lightColor }}>
                Cotización de{' '}
              </span>
              <span className="font-bold" style={{ color: palette.strongColor }}>
                Láminas de Plomo{' '}
              </span>
              <span className="font-light" style={{ color: palette.lightColor }}>
                para Rayos X{' '}
              </span>
              <span className="font-extrabold" style={{ color: palette.accentColor }}>
                en Tepatitlán, Jalisco.
              </span>
            </h1>
          )}

          {weightPreset === 'editorial-serif' && (
            <h1
              style={{ fontFamily: "'Outfit', sans-serif" }}
              className="text-3xl sm:text-5xl lg:text-[56px] leading-[1.05] tracking-[-0.03em]"
            >
              <span className="font-normal" style={{ color: palette.lightColor }}>
                Cotización de{' '}
              </span>
              <span className="font-extrabold" style={{ color: palette.strongColor }}>
                Láminas de Plomo{' '}
              </span>
              <span className="font-normal" style={{ color: palette.lightColor }}>
                para Rayos X en{' '}
              </span>
              <span
                style={{
                  fontFamily: "'Instrument Serif', serif",
                  color: palette.accentColor,
                }}
                className="italic font-normal text-[1.08em]"
              >
                Tepatitlán, Jalisco.
              </span>
            </h1>
          )}

          {weightPreset === 'current-flat' && (
            <h1
              style={{ fontFamily: "'Outfit', sans-serif" }}
              className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold leading-[1.03] tracking-[-0.035em] text-[#0D1117] max-w-3xl"
            >
              {landing.hook}
            </h1>
          )}
        </div>

        <p
          className={`text-sm sm:text-base max-w-md leading-relaxed ${
            weightPreset === 'current-flat'
              ? 'text-[#0D1117]/60 font-light'
              : weightPreset === 'dual-300' || weightPreset === 'editorial-serif'
                ? 'font-normal'
                : 'font-light'
          }`}
          style={weightPreset === 'current-flat' ? undefined : { color: palette.bodyColor }}
        >
          {landing.excerpt}
        </p>
      </>
    );
  };

  return (
    <div data-typo-demo-tone={tone} className="relative bg-[#F7F7F4]">
      {/* Sticky Collapsible Typography & Tone Testing Lab */}
      <div className="sticky top-[54px] sm:top-[66px] z-30 border-b border-[#0D1117]/10 bg-white/95 backdrop-blur-xl shadow-xs">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-10 py-2.5 sm:py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0052FF]/10 text-[#0052FF] font-mono text-[10px] uppercase tracking-[0.14em] font-bold shrink-0">
                <Sparkles className="w-3 h-3" />
                <span>Muestra Tipográfica</span>
              </span>
              <span className="text-xs font-semibold text-[#1E293B] truncate hidden sm:inline">
                Base Tepatitlán, Jalisco · Efecto visual de grosores y tonos oscuros
              </span>
            </div>

            <button
              type="button"
              onClick={() => setPanelCollapsed((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#0D1117]/15 bg-[#F7F7F4] hover:bg-[#0D1117] hover:text-white text-[11px] font-mono uppercase tracking-[0.1em] text-[#0D1117] transition-colors shrink-0"
            >
              <span>{panelCollapsed ? 'Mostrar Controles' : 'Ocultar Controles'}</span>
              {panelCollapsed ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {!panelCollapsed && (
            <div className="mt-3 pt-3 border-t border-[#0D1117]/10 space-y-3">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                {/* 4 Headline Weight Effects */}
                <div className="lg:col-span-7 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#334155] font-semibold">
                    <Type className="w-3 h-3 text-[#0052FF]" />
                    <span>01 · Efecto de Grosores en Título</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {WEIGHT_PRESETS.map((preset) => {
                      const active = weightPreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => setWeightPreset(preset.id)}
                          title={preset.desc}
                          className={`px-2.5 py-2 rounded-xl border text-left transition-all ${
                            active
                              ? 'bg-[#0D1117] text-white border-[#0D1117] shadow-xs'
                              : 'bg-[#F7F7F4] text-[#1E293B] border-[#0D1117]/10 hover:border-[#0052FF]'
                          }`}
                        >
                          <span
                            className={`font-mono text-[9.5px] block ${
                              active ? 'text-[#60A5FA]' : 'text-[#475569]'
                            }`}
                          >
                            {preset.code}
                          </span>
                          <span className="text-[11px] font-bold leading-tight block mt-0.5">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3 Color Tones */}
                <div className="lg:col-span-5 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#334155] font-semibold">
                    <Palette className="w-3 h-3 text-[#0052FF]" />
                    <span>02 · Tonos Oscuros (Sin Perder Grosor Fino)</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(Object.keys(TONE_PALETTES) as TonePresetId[]).map((toneId) => {
                      const t = TONE_PALETTES[toneId];
                      const active = tone === toneId;
                      return (
                        <button
                          key={toneId}
                          type="button"
                          onClick={() => setTone(toneId)}
                          className={`px-2.5 py-2 rounded-xl border text-left transition-all flex items-center gap-2 ${
                            active
                              ? 'bg-white border-[#0052FF] ring-1 ring-[#0052FF] text-[#0D1117]'
                              : 'bg-[#F7F7F4] border-[#0D1117]/10 text-[#1E293B] hover:border-[#0D1117]/30'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                            style={{ backgroundColor: t.swatch }}
                          />
                          <span className="text-[11px] font-bold leading-tight truncate">
                            {t.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Quick 5-Weight Specimen Strip */}
              <div
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="flex flex-wrap items-center gap-x-5 gap-y-1 px-3 py-2 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/[0.08] text-xs sm:text-sm"
              >
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155] font-semibold">
                  Escala Outfit:
                </span>
                <span className="font-extralight" style={{ color: palette.lightColor }}>
                  200 ExtraLight · Láminas Pb
                </span>
                <span className="font-light" style={{ color: palette.lightColor }}>
                  300 Light · Blindaje
                </span>
                <span className="font-normal" style={{ color: palette.strongColor }}>
                  400 Regular · Tepatitlán
                </span>
                <span className="font-semibold" style={{ color: palette.accentColor }}>
                  600 SemiBold · NOM-229
                </span>
                <span className="font-extrabold" style={{ color: palette.strongColor }}>
                  800 ExtraBold · ARXEM
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      <CustomShieldingLanding
        landing={landing}
        customHeader={renderDemoHeader()}
        onNavigate={onNavigate}
        onSelectProduct={onSelectProduct}
        onAddToCart={onAddToCart}
      />
    </div>
  );
};
