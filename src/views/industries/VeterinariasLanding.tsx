import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Check, Plus } from 'lucide-react';
import { useCatalog } from '../../context/CatalogContext';
import { getPrimaryProductImage } from '../../lib/productMedia';
import { IndustrySubnavBar, type IndustryLandingProps } from './types';

interface CollimatorPreset {
  id: 'exoticos' | 'caninos' | 'equinos';
  label: string;
  fieldInches: string;
  wRatio: number;
  hRatio: number;
  kvpMas: string;
  handScatterNote: string;
  eyeScatterNote: string;
}

const COLLIMATOR_PRESETS: CollimatorPreset[] = [
  {
    id: 'exoticos',
    label: 'Pequeñas Especies · 8"×10"',
    fieldInches: '8" × 10"',
    wRatio: 0.34,
    hRatio: 0.42,
    kvpMas: '52 kVp · 2.5 mAs · Fósforo Verde',
    handScatterNote: 'Manos a 25 cm del eje central → Exige Guantes 0.50 mm Pb',
    eyeScatterNote: 'Cristalino a 50 cm → Lentes 0.75 mm Pb con blindaje lateral'
  },
  {
    id: 'caninos',
    label: 'Tórax & Ortopedia Canina · 14"×14"',
    fieldInches: '14" × 14"',
    wRatio: 0.54,
    hRatio: 0.56,
    kvpMas: '68 kVp · 4.0 mAs · Chasis Vel. 600',
    handScatterNote: 'Mayor volumen dispersor → Guantes 39 cm cubriendo antebrazo',
    eyeScatterNote: 'Dispersión oblicua 45° bloqueada con gafas emplomadas'
  },
  {
    id: 'equinos',
    label: 'Razas Gigantes & Equinos · 14"×17"',
    fieldInches: '14" × 17"',
    wRatio: 0.72,
    hRatio: 0.68,
    kvpMas: '80 kVp · 6.4 mAs · Máxima Cobertura',
    handScatterNote: 'Campo abierto de alta energía → Guantes + Mandil SV 0.5 mm Pb',
    eyeScatterNote: 'Uso indispensable de collarín tiroideo + lentes 0.75 mm Pb'
  }
];

export const VeterinariasLanding: React.FC<IndustryLandingProps> = ({
  onNavigate,
  onSelectProduct,
  onAddToCart
}) => {
  const { products, formatPrice } = useCatalog();
  const [presetId, setPresetId] = useState<CollimatorPreset['id']>('caninos');
  const [cycleStep, setCycleStep] = useState<number>(0);
  const [addedId, setAddedId] = useState<string | null>(null);
  const cycleRefs = useRef<(HTMLDivElement | null)[]>([]);

  const activePreset =
    COLLIMATOR_PRESETS.find((p) => p.id === presetId) || COLLIMATOR_PRESETS[1];

  useEffect(() => {
    const onScroll = () => {
      const center = window.innerHeight * 0.48;
      let best = 0;
      let minDist = Infinity;
      cycleRefs.current.forEach((el, idx) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height * 0.5 - center);
        if (d < minDist) {
          minDist = d;
          best = idx;
        }
      });
      setCycleStep(best);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const vetEssentials = useMemo(() => {
    const gloves =
      products.find((p) => p.subcategory === 'Guantes Emplomados') ||
      products[0];
    const glasses =
      products.find((p) => p.subcategory === 'Lentes Emplomados') ||
      products[0];
    const apron =
      products.find(
        (p) =>
          p.subcategory === 'Mandiles Emplomados' &&
          p.sectors.includes('veterinarias')
      ) ||
      products.find((p) => p.subcategory === 'Mandiles Emplomados') ||
      products[0];
    const cassette =
      products.find((p) => p.subcategory === 'Chasis Radiográficos') ||
      products[0];
    return [gloves, glasses, apron, cassette];
  }, [products]);

  const workflowStages = [
    {
      num: '01',
      titleLight: 'Sujeción táctil',
      titleBold: 'junto al haz primario.',
      subtitle: 'GUANTES EMPLOMADOS FLEXIBLES DE 39 CM · 0.50 MM PB',
      body: 'A diferencia de la radiología humana, el médico veterinario posiciona extremidades y cráneo en mesa. Nuestros guantes sin costuras rígidas protegen dedos, muñeca y tercio distal del antebrazo.'
    },
    {
      num: '02',
      titleLight: 'Disparo rápido con',
      titleBold: 'fósforo verde Vel. 600.',
      subtitle: 'MENOR TIEMPO DE EXPOSICIÓN = CERO BORROSIDAD POR MOVIMIENTO',
      body: 'Un paciente veterinario no contiene la respiración a voluntad. Los chasis alemanes velocidad 600 reducen el mAs requerido, congelando la imagen torácica o articular al instante.'
    },
    {
      num: '03',
      titleLight: 'Higienización clínica',
      titleBold: 'entre cada consulta.',
      subtitle: 'RECUBRIMIENTO IMPERMEABLE LAVABLE DE ALTA RESISTENCIA',
      body: 'Forros repelentes a fluidos, pelo y antisépticos veterinarios que conservan intacta la flexibilidad del plomo interno año tras año.'
    }
  ];

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117]">
      <IndustrySubnavBar activeSlug="veterinarias" onNavigate={onNavigate} />

      {/* =====================================================================
          SECTION V1: OVERHEAD COLLIMATOR FIELD & HAND-PROXIMITY SIMULATOR
      ===================================================================== */}
      <section className="pt-12 pb-24 lg:pt-16 lg:pb-28 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-5 space-y-7">
              <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0052FF] font-semibold">
                03 // HOSPITALES &amp; DIAGNÓSTICO VETERINARIO
              </div>

              <h1
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-5xl sm:text-6xl lg:text-[66px] leading-[0.93] tracking-[-0.035em] text-[#0D1117]"
              >
                <span className="font-extralight block text-[#0D1117]/55">
                  Protección real
                </span>
                <span className="font-extrabold block mt-1">
                  a 30 cm del haz.
                </span>
              </h1>

              <p className="text-base text-[#0D1117]/60 font-light leading-relaxed">
                Cuando el operador permanece junto a la mesa radiográfica para contener al paciente, manos, cristalino y tiroides requieren barreras flexibles de grado quirúrgico.
              </p>

              {/* Collimator Aperture Selector */}
              <div className="space-y-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D1117]/45 block">
                  Apertura del Colimador en Mesa
                </span>
                <div className="flex flex-col gap-2">
                  {COLLIMATOR_PRESETS.map((p) => {
                    const active = p.id === presetId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPresetId(p.id)}
                        className={`px-4 py-3 rounded-2xl text-left transition-all flex items-center justify-between ${
                          active
                            ? 'bg-[#0D1117] text-white'
                            : 'bg-white text-[#0D1117]/70 hover:text-[#0D1117]'
                        }`}
                      >
                        <span className="font-mono text-xs font-semibold">
                          {p.label}
                        </span>
                        <span
                          className={`font-mono text-[10px] ${
                            active ? 'text-[#60A5FA]' : 'text-[#0D1117]/40'
                          }`}
                        >
                          {p.fieldInches}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Interactive Overhead Collimator Reticle */}
            <div className="lg:col-span-7">
              <div className="rounded-[32px] bg-[#0D1117] text-white p-8 sm:p-10 space-y-6">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-white/50">
                  <span>VISTA CENITAL MESA RADIOGRÁFICA</span>
                  <span className="text-[#60A5FA]">{activePreset.kvpMas}</span>
                </div>

                {/* Collimator Light Field Stage */}
                <div className="relative aspect-[16/10] rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center overflow-hidden">
                  {/* Radial Scatter Iso-Dose Rings */}
                  <motion.div
                    animate={{
                      width: `${activePreset.wRatio * 130}%`,
                      height: `${activePreset.hRatio * 130}%`
                    }}
                    transition={{ duration: 0.45 }}
                    className="absolute rounded-full border border-dashed border-amber-400/35 pointer-events-none"
                  />

                  {/* Illuminated Collimator Window */}
                  <motion.div
                    animate={{
                      width: `${activePreset.wRatio * 100}%`,
                      height: `${activePreset.hRatio * 100}%`
                    }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                    className="relative rounded-lg border-2 border-[#60A5FA] bg-[#60A5FA]/15 flex items-center justify-center"
                  >
                    {/* Center Collimator Crosshairs */}
                    <div className="absolute inset-x-0 top-1/2 h-px bg-[#60A5FA]/60" />
                    <div className="absolute inset-y-0 left-1/2 w-px bg-[#60A5FA]/60" />
                    <span className="relative z-10 px-2.5 py-1 rounded bg-[#0D1117]/85 font-mono text-[11px] text-white">
                      Chasis {activePreset.fieldInches}
                    </span>
                  </motion.div>

                  {/*Shielded Operator Glove Badges at Edges */}
                  <div className="absolute left-4 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 font-mono text-[10px] text-emerald-300">
                    Guante 0.5 Pb ✓
                  </div>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 font-mono text-[10px] text-emerald-300">
                    Gafas 0.75 Pb ✓
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 font-mono text-[11px] text-white/75">
                  <div className="p-3 rounded-xl bg-white/[0.05]">
                    {activePreset.handScatterNote}
                  </div>
                  <div className="p-3 rounded-xl bg-white/[0.05]">
                    {activePreset.eyeScatterNote}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION V2: 3-PATIENT-SCALE ARCHITECTURAL TRIPTYCH
      ===================================================================== */}
      <section className="py-24 lg:py-28 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="mb-12">
            <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/40 block mb-3">
              02 — ESCALA CLÍNICA POR ESPECIE
            </span>
            <h2
              style={{ fontFamily: "'Outfit', sans-serif" }}
              className="text-4xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
            >
              <span className="font-extralight text-[#0D1117]/55">Tres tallas de paciente, </span>
              <span className="font-extrabold">un protocolo seguro.</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#0D1117]/[0.08] rounded-[32px] bg-white border border-[#0D1117]/[0.08] overflow-hidden">
            {[
              {
                num: '01',
                scale: 'Felinos, Aves & Exóticos',
                cassette: 'Chasis 8"×10" o 10"×12" Vel. 600',
                protection: 'Guantes Emplomados + Collarín Tiroides',
                detail:
                  'Alta definición ósea en estructuras milimétricas con mínima dosis de dispersión en mesa.'
              },
              {
                num: '02',
                scale: 'Caninos Medianos & Ortopedia',
                cassette: 'Chasis 14"×14" con Ventana Identificadora',
                protection: 'Mandil SV Nylon 0.5 mm Pb + Gafas 0.75 mm Pb',
                detail:
                  'Ideal para estudios de displasia de cadera, columna y tórax sin repetir placas por movimiento.'
              },
              {
                num: '03',
                scale: 'Razas Gigantes & Clínica Equina',
                cassette: 'Chasis 14"×17" + Película Verde Fuji HR-U',
                protection: 'Kit Completo Operador + Auxiliar en Sala',
                detail:
                  'Cobertura torácica y abdominal completa con prendas flexibles para posicionamiento en campo o quirófano.'
              }
            ].map((col) => (
              <div key={col.num} className="p-8 sm:p-10 space-y-4">
                <span className="font-mono text-xs font-bold text-[#0052FF] block">
                  {col.num}
                </span>
                <h3
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-2xl font-extrabold text-[#0D1117]"
                >
                  {col.scale}
                </h3>
                <p className="text-sm text-[#0D1117]/60 font-light leading-relaxed">
                  {col.detail}
                </p>
                <div className="pt-3 border-t border-[#0D1117]/[0.06] space-y-1 font-mono text-[11px]">
                  <div className="text-[#0D1117] font-semibold">{col.cassette}</div>
                  <div className="text-[#0052FF]">{col.protection}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION V3: STICKY-SCROLL 3-PHASE CYCLE + ESSENTIAL VET GEAR
      ===================================================================== */}
      <section className="py-24 lg:py-32">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10 space-y-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Left Sticky Kinetic Cycle Ring */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-[32px] bg-white border border-[#0D1117]/[0.08] p-8 text-center">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D1117]/40 block mb-4">
                  CICLO OPERATIVO VETERINARIO · ETAPA 0{cycleStep + 1}/03
                </span>

                <svg viewBox="0 0 280 280" className="w-full max-w-[240px] mx-auto">
                  <circle
                    cx="140"
                    cy="140"
                    r="102"
                    fill="none"
                    stroke="#0D1117"
                    strokeOpacity="0.08"
                    strokeWidth="2"
                  />
                  <motion.circle
                    cx="140"
                    cy="140"
                    r="102"
                    fill="none"
                    stroke="#0052FF"
                    strokeWidth="3"
                    strokeDasharray="214 642"
                    animate={{ rotate: cycleStep * 120 - 90 }}
                    style={{ originX: '140px', originY: '140px' }}
                    transition={{ duration: 0.5 }}
                  />
                  <text
                    x="140"
                    y="135"
                    textAnchor="middle"
                    className="fill-[#0D1117] font-mono text-xs font-bold"
                  >
                    FASE 0{cycleStep + 1}
                  </text>
                  <text
                    x="140"
                    y="156"
                    textAnchor="middle"
                    className="fill-[#0052FF] font-mono text-[10px]"
                  >
                    {cycleStep === 0
                      ? 'SUJECIÓN'
                      : cycleStep === 1
                      ? 'DISPARO VEL. 600'
                      : 'HIGIENIZACIÓN'}
                  </text>
                </svg>
              </div>
            </div>

            {/* Right Cycle Chapters */}
            <div className="lg:col-span-7 space-y-20 lg:py-8">
              {workflowStages.map((st, idx) => (
                <div
                  key={st.num}
                  ref={(el) => {
                    cycleRefs.current[idx] = el;
                  }}
                  className={`space-y-4 pb-10 border-b border-[#0D1117]/[0.08] transition-opacity duration-500 ${
                    idx === cycleStep ? 'opacity-100' : 'opacity-35'
                  }`}
                >
                  <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0052FF] block">
                    {st.num} — {st.subtitle}
                  </span>
                  <h3
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-3xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
                  >
                    <span className="font-extralight text-[#0D1117]/55">
                      {st.titleLight}{' '}
                    </span>
                    <span className="font-extrabold">{st.titleBold}</span>
                  </h3>
                  <p className="text-sm sm:text-base text-[#0D1117]/65 font-light leading-relaxed max-w-xl">
                    {st.body}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 4 Essential Veterinary Pieces Grid */}
          <div className="pt-8 border-t border-[#0D1117]/[0.08]">
            <div className="flex items-baseline justify-between mb-8">
              <h3
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-2xl sm:text-3xl font-extrabold text-[#0D1117]"
              >
                Esenciales para Hospital Veterinario
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('tienda', { sector: 'veterinarias' })}
                className="font-mono text-xs uppercase tracking-[0.16em] text-[#0052FF] hover:underline inline-flex items-center gap-1"
              >
                <span>Ver todos</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {vetEssentials.map((item) => {
                const isAdded = addedId === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => onSelectProduct(item)}
                    className="group cursor-pointer rounded-[24px] bg-white p-6 border border-[#0D1117]/[0.08] hover:border-[#0D1117]/25 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="h-36 flex items-center justify-center mb-4">
                        <img
                          src={getPrimaryProductImage(item.media)}
                          alt={item.name}
                          className="max-h-32 object-contain mix-blend-multiply group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0052FF] block">
                        {item.subcategory}
                      </span>
                      <h4
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                        className="font-bold text-sm text-[#0D1117] line-clamp-2 mt-1"
                      >
                        {item.name}
                      </h4>
                    </div>

                    <div className="pt-4 mt-4 border-t border-[#0D1117]/[0.06] flex items-center justify-between">
                      <span className="font-mono font-extrabold text-sm text-[#0D1117] tabular-nums">
                        {formatPrice(item.basePrice, {
                          priceUsd: item.priceUsd,
                          decimals: 0
                        })}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onAddToCart(item);
                          setAddedId(item.id);
                          window.setTimeout(() => setAddedId(null), 1300);
                        }}
                        className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                          isAdded
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#F7F7F4] group-hover:bg-[#0D1117] group-hover:text-white'
                        }`}
                      >
                        {isAdded ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
