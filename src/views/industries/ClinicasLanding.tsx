import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Check, Plus, Sliders } from 'lucide-react';
import type { CatalogProduct } from '../../data/catalogData';
import { useCatalog } from '../../context/CatalogContext';
import { getPrimaryProductImage } from '../../lib/productMedia';
import { IndustrySubnavBar, type IndustryLandingProps } from './types';

interface HospitalModality {
  id: 'rx' | 'ct' | 'mamo' | 'arco';
  label: string;
  kvp: string;
  wallPb: string;
  visorSpec: string;
  garmentSpec: string;
  visorThicknessPx: number;
  wallThicknessPx: number;
  beamIntensity: number;
  summary: string;
}

const HOSPITAL_MODALITIES: HospitalModality[] = [
  {
    id: 'ct',
    label: 'Tomografía Multicorte (CT)',
    kvp: '120 – 140 kVp · Carga Continua',
    wallPb: 'Lámina 2.0 mm Pb (2.10 m altura)',
    visorSpec: 'Cristal Francés 10 mm (2.60 mm Pb) o Chino 12 mm (2.90 mm Pb)',
    garmentSpec: 'Mandil 0.50 mm Pb acompañante + Visor de Consola',
    visorThicknessPx: 18,
    wallThicknessPx: 14,
    beamIntensity: 1,
    summary:
      'El entorno hospitalario de mayor radiación secundaria por rotación continua del gantry. Exige cristales de alta densidad PbO y plomo electrolítico de 2.0 mm sin discontinuidades.'
  },
  {
    id: 'arco',
    label: 'Quirófano & Hemodinamia (Arco en C)',
    kvp: '80 – 110 kVp · Fluoroscopía Pulsada',
    wallPb: 'Lámina 1.5 – 2.0 mm Pb',
    visorSpec: 'Cristal Emplomado 10 mm (2.0 – 2.4 mm Pb)',
    garmentSpec: 'Conjunto Chaleco + Faldón 0.50 mm Pb + Lentes 0.75 mm Pb',
    visorThicknessPx: 13,
    wallThicknessPx: 11,
    beamIntensity: 0.82,
    summary:
      'Intervencionismo de 3 a 8 horas en sala: redistribución biomecánica 60% cadera / 40% hombros más blindaje lateral de cristalino y tiroides.'
  },
  {
    id: 'rx',
    label: 'Sala Rayos X General & Telemando',
    kvp: '70 – 125 kVp · Alto Flujo Diario',
    wallPb: 'Lámina 1.5 mm Pb (Pureza 99.9%)',
    visorSpec: 'Cristal 24"×36" o 32"×40" (2.0 – 2.4 mm Pb)',
    garmentSpec: 'Mandil Clínico SV + Protector Gonadal + Rack Inox 304',
    visorThicknessPx: 14,
    wallThicknessPx: 10,
    beamIntensity: 0.68,
    summary:
      'El corazón del departamento de imagenología: visibilidad panorámica hacia la mesa Bucky y prendas durables de limpieza rápida.'
  },
  {
    id: 'mamo',
    label: 'Mastografía Digital & Tomosíntesis',
    kvp: '25 – 35 kVp · Espectro Mo / Rh',
    wallPb: 'Lámina 1.0 mm Pb',
    visorSpec: 'Mirilla 8 mm Óptica (1.7 – 1.92 mm Pb)',
    garmentSpec: 'Collarín Tiroideo + Biombo / Visor Integrado',
    visorThicknessPx: 10,
    wallThicknessPx: 7,
    beamIntensity: 0.45,
    summary:
      'Baja energía fotónica con altísima exigencia de contraste diagnóstico y confort visual hacia la paciente.'
  }
];

const DepartmentProductRow: React.FC<{
  product: CatalogProduct;
  onSelectProduct: (p: CatalogProduct) => void;
  onAddToCart: (p: CatalogProduct, variant?: string, price?: number) => void;
}> = ({ product, onSelectProduct, onAddToCart }) => {
  const { formatPrice } = useCatalog();
  const [varIdx, setVarIdx] = useState(0);
  const [added, setAdded] = useState(false);

  const hasVars = product.variants.length > 0;
  const activeVar = hasVars ? product.variants[varIdx] : null;
  const price = activeVar ? activeVar.price : product.basePrice;
  const priceUsd =
    activeVar?.priceUsd ?? (!hasVars ? product.priceUsd : undefined);

  return (
    <div
      onClick={() => onSelectProduct(product)}
      className="group cursor-pointer py-5 px-4 rounded-2xl hover:bg-white transition-colors grid grid-cols-12 items-center gap-4"
    >
      <div className="col-span-12 sm:col-span-5 flex items-center gap-4">
        <img
          src={getPrimaryProductImage(product.media)}
          alt={product.name}
          className="w-14 h-14 rounded-xl object-contain bg-white p-1.5 border border-[#0D1117]/[0.06] shrink-0"
        />
        <div className="min-w-0">
          <h4
            style={{ fontFamily: "'Outfit', sans-serif" }}
            className="font-bold text-sm sm:text-base text-[#0D1117] group-hover:text-[#0052FF] transition-colors truncate"
          >
            {product.name}
          </h4>
          <span className="font-mono text-[10px] text-[#0D1117]/45">
            {product.leadEquivalency || product.normCompliance}
          </span>
        </div>
      </div>

      <div
        onClick={(e) => e.stopPropagation()}
        className="col-span-7 sm:col-span-4 flex flex-wrap gap-1"
      >
        {hasVars ? (
          product.variants.slice(0, 3).map((v, i) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setVarIdx(i)}
              className={`px-2.5 py-1 rounded-full font-mono text-[10px] transition-colors ${
                i === varIdx
                  ? 'bg-[#0D1117] text-white font-semibold'
                  : 'bg-white text-[#0D1117]/60 hover:text-[#0D1117]'
              }`}
            >
              {v.label}
            </button>
          ))
        ) : (
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D1117]/35">
            SKU {product.sku || 'ESTÁNDAR'}
          </span>
        )}
      </div>

      <div className="col-span-5 sm:col-span-3 flex items-center justify-end gap-3">
        <span
          style={{ fontFamily: "'Outfit', sans-serif" }}
          className="font-extrabold text-base text-[#0D1117] tabular-nums"
        >
          {formatPrice(price, { priceUsd, decimals: 0 })}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAddToCart(product, activeVar?.label, price);
            setAdded(true);
            window.setTimeout(() => setAdded(false), 1400);
          }}
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors shrink-0 ${
            added
              ? 'bg-emerald-600 text-white'
              : 'bg-white border border-[#0D1117]/12 group-hover:bg-[#0D1117] group-hover:text-white text-[#0D1117]'
          }`}
          aria-label="Agregar al carrito"
        >
          {added ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};

export const ClinicasLanding: React.FC<IndustryLandingProps> = ({
  onNavigate,
  onSelectProduct,
  onAddToCart
}) => {
  const { products } = useCatalog();
  const [modalityId, setModalityId] = useState<HospitalModality['id']>('ct');
  const [spineChapter, setSpineChapter] = useState<number>(0);
  const spineRefs = useRef<(HTMLDivElement | null)[]>([]);

  const activeModality =
    HOSPITAL_MODALITIES.find((m) => m.id === modalityId) ||
    HOSPITAL_MODALITIES[0];

  useEffect(() => {
    const onScroll = () => {
      const center = window.innerHeight * 0.48;
      let best = 0;
      let minDist = Infinity;
      spineRefs.current.forEach((el, idx) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height * 0.5 - center);
        if (d < minDist) {
          minDist = d;
          best = idx;
        }
      });
      setSpineChapter(best);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const departmentGroups = useMemo(() => {
    const clinicProds = products.filter((p) => p.sectors.includes('clinicas'));
    return [
      {
        code: 'DEP-01',
        title: 'Intervencionismo, Quirófano & Dosimetría Corporal',
        items: clinicProds
          .filter((p) => p.masterCategory === 'Protección Radiológica')
          .slice(0, 5)
      },
      {
        code: 'DEP-02',
        title: 'Visores de Consola Ópticos (8 mm · 10 mm · 12 mm)',
        items: clinicProds
          .filter((p) => p.storePillar === 'vidrios-emplomados')
          .slice(0, 4)
      },
      {
        code: 'DEP-03',
        title: 'Alta Especialidad Médica & Soportes Inox 304',
        items: products
          .filter(
            (p) =>
              p.masterCategory === 'Equipos Médicos' ||
              p.masterCategory === 'Accesorios de Protección'
          )
          .slice(0, 5)
      }
    ];
  }, [products]);

  const ergonomicChapters = [
    {
      num: '01',
      eyebrow: 'PROBLEMA CLÍNICO · CARGA CERVICAL C7',
      titleLight: 'Mandil de 1 pieza:',
      titleBold: '100% del peso en hombros.',
      text: 'En salas de rayos X convencional un mandil estándar SV es ideal por su rapidez de colocación, pero en procedimientos de fluoroscopía o hemodinamia mayores a 90 minutos concentra hasta 5.5 kg sobre trapecios y vértebras lumbares.'
    },
    {
      num: '02',
      eyebrow: 'BIOMECÁNICA ARXEM · CHALECO + FALDÓN',
      titleLight: 'Redistribución 60 / 40',
      titleBold: 'hacia la cresta ilíaca.',
      text: 'Al dividir la barrera de 0.50 mm Pb frontal (0.25 mm posterior) en chaleco y faldón con cinturón lumbar, el 60% de la masa descansa sobre la pelvis, liberando la columna dorsal del especialista.'
    },
    {
      num: '03',
      eyebrow: 'CRISTALINO + PRESERVACIÓN INOX 304',
      titleLight: ' Blindaje ocular 0.75 Pb',
      titleBold: 'y cero fracturas internas.',
      text: 'Complementamos la sala con lentes emplomados con protección lateral certificada y racks de acero inoxidable grado hospitalario que impiden el doblado del núcleo de plomo.'
    }
  ];

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117]">
      <IndustrySubnavBar activeSlug="clinicas" onNavigate={onNavigate} />

      {/* =====================================================================
          SECTION C1: HOSPITAL 4-MODALITY ARCHITECTURAL CROSS-SECTION HERO
      ===================================================================== */}
      <section className="pt-12 pb-24 lg:pt-16 lg:pb-28 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-3xl">
              <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0052FF] font-semibold mb-4">
                02 // CLÍNICAS, HOSPITALES &amp; ALTA ESPECIALIDAD
              </div>
              <h1
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-5xl sm:text-7xl leading-[0.93] tracking-[-0.035em] text-[#0D1117]"
              >
                <span className="font-extralight block text-[#0D1117]/55">
                  Ingeniería clínica de
                </span>
                <span className="font-extrabold block mt-1">
                  alto flujo diario.
                </span>
              </h1>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('vidrio-personalizado')}
                className="px-6 py-3.5 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.15em] transition-colors inline-flex items-center gap-2"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Cotizar Visor a Medida</span>
              </button>
            </div>
          </div>

          {/* Modality Selector Tabs */}
          <div className="flex flex-wrap gap-2">
            {HOSPITAL_MODALITIES.map((mod) => {
              const active = mod.id === modalityId;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setModalityId(mod.id)}
                  className={`px-5 py-3 rounded-full font-mono text-xs transition-all ${
                    active
                      ? 'bg-[#0D1117] text-white font-semibold'
                      : 'bg-white text-[#0D1117]/60 hover:text-[#0D1117]'
                  }`}
                >
                  {mod.label}
                </button>
              );
            })}
          </div>

          {/* Architectural Cross-Section Blueprint Card */}
          <div className="rounded-[32px] bg-white border border-[#0D1117]/[0.08] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <svg viewBox="0 0 620 290" className="w-full h-auto">
                {/* Floor Baseline */}
                <line
                  x1="20"
                  y1="250"
                  x2="600"
                  y2="250"
                  stroke="#0D1117"
                  strokeOpacity="0.2"
                  strokeWidth="2"
                />

                {/* Left: Imaging Room / Gantry */}
                <text
                  x="40"
                  y="32"
                  className="fill-[#0D1117]/40 font-mono text-[10px]"
                >
                  SALA DE ESTUDIO ({activeModality.kvp})
                </text>

                <circle
                  cx="155"
                  cy="155"
                  r="72"
                  fill="none"
                  stroke="#0D1117"
                  strokeOpacity="0.16"
                  strokeWidth="12"
                />
                <circle
                  cx="155"
                  cy="155"
                  r="42"
                  fill="none"
                  stroke="#EF4444"
                  strokeOpacity={0.25 + activeModality.beamIntensity * 0.45}
                  strokeDasharray="5 5"
                  strokeWidth="2"
                />
                {/* Patient Table */}
                <rect
                  x="95"
                  y="165"
                  width="130"
                  height="10"
                  rx="4"
                  fill="#0D1117"
                  fillOpacity="0.75"
                />

                {/* Incident Radiation Waves toward Control Wall */}
                {[105, 145, 185].map((ry) => (
                  <line
                    key={ry}
                    x1="230"
                    y1={ry}
                    x2="352"
                    y2={ry}
                    stroke="#EF4444"
                    strokeOpacity={0.2 + activeModality.beamIntensity * 0.4}
                    strokeDasharray="6 5"
                    strokeWidth="1.6"
                  />
                ))}

                {/* Center: Shielded Partition Wall + Lead Glass Visor */}
                <motion.rect
                  animate={{ width: activeModality.wallThicknessPx }}
                  x="358"
                  y="40"
                  height="62"
                  fill="#0D1117"
                />
                <motion.rect
                  animate={{ width: activeModality.visorThicknessPx }}
                  x="356"
                  y="102"
                  height="92"
                  rx="3"
                  fill="#0052FF"
                />
                <motion.rect
                  animate={{ width: activeModality.wallThicknessPx }}
                  x="358"
                  y="194"
                  height="56"
                  fill="#0D1117"
                />

                {/* Right: Safe Operator Console */}
                <text
                  x="415"
                  y="32"
                  className="fill-emerald-700 font-mono text-[10px] font-semibold"
                >
                  CONSOLA DE CONTROL · 0.00 µSv/h
                </text>
                <line
                  x1="382"
                  y1="145"
                  x2="540"
                  y2="145"
                  stroke="#0052FF"
                  strokeOpacity="0.4"
                  strokeWidth="1.5"
                />
                <rect
                  x="455"
                  y="188"
                  width="95"
                  height="62"
                  rx="8"
                  fill="#F7F7F4"
                  stroke="#0D1117"
                  strokeOpacity="0.15"
                />
                <circle cx="515" cy="142" r="14" fill="#059669" fillOpacity="0.2" />
                <circle cx="515" cy="142" r="5" fill="#059669" />
              </svg>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <p className="text-sm text-[#0D1117]/65 font-light leading-relaxed">
                {activeModality.summary}
              </p>

              <div className="divide-y divide-[#0D1117]/[0.08] border-t border-b border-[#0D1117]/[0.08] text-xs">
                <div className="py-3 flex justify-between gap-4">
                  <span className="font-mono uppercase text-[#0D1117]/45">
                    Muro / Puerta
                  </span>
                  <span className="font-mono font-semibold text-right">
                    {activeModality.wallPb}
                  </span>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <span className="font-mono uppercase text-[#0D1117]/45">
                    Visor Óptico
                  </span>
                  <span className="font-mono font-semibold text-[#0052FF] text-right">
                    {activeModality.visorSpec}
                  </span>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <span className="font-mono uppercase text-[#0D1117]/45">
                    Dosimetría
                  </span>
                  <span className="font-mono font-semibold text-right">
                    {activeModality.garmentSpec}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION C2: STICKY-SCROLL BIOMECHANICAL SPINE LOAD REDISTRIBUTION
      ===================================================================== */}
      <section className="py-24 lg:py-32 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Left Sticky Spine Vector Comparison */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-[32px] bg-white border border-[#0D1117]/[0.08] p-8">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D1117]/40 pb-4 border-b border-[#0D1117]/[0.06]">
                  <span>VECTORES DE CARGA VERTEBRAL</span>
                  <span className="text-[#0052FF] font-semibold">
                    {spineChapter === 0
                      ? '100% HOMBROS'
                      : spineChapter === 1
                      ? '60% CADERA / 40% HOMBROS'
                      : 'PROTECCIÓN INTEGRAL'}
                  </span>
                </div>

                <svg viewBox="0 0 300 340" className="w-full max-w-[270px] mx-auto my-4">
                  {/* Spine Vertical Axis & Vertebrae Nodes */}
                  <line
                    x1="150"
                    y1="45"
                    x2="150"
                    y2="290"
                    stroke="#0D1117"
                    strokeOpacity="0.15"
                    strokeWidth="2"
                  />
                  {[70, 100, 130, 160, 190, 220, 250].map((vy) => (
                    <rect
                      key={vy}
                      x="141"
                      y={vy - 5}
                      width="18"
                      height="10"
                      rx="3"
                      fill="#0D1117"
                      fillOpacity="0.18"
                    />
                  ))}

                  {/* Shoulder Bar */}
                  <line
                    x1="78"
                    y1="78"
                    x2="222"
                    y2="78"
                    stroke="#0D1117"
                    strokeWidth="3"
                  />

                  {/* Shoulder Load Arrows */}
                  <motion.line
                    x1="92"
                    y1="38"
                    x2="92"
                    animate={{ y2: spineChapter === 0 ? 74 : 58 }}
                    stroke={spineChapter === 0 ? '#EF4444' : '#0052FF'}
                    strokeWidth="3"
                  />
                  <motion.line
                    x1="208"
                    y1="38"
                    x2="208"
                    animate={{ y2: spineChapter === 0 ? 74 : 58 }}
                    stroke={spineChapter === 0 ? '#EF4444' : '#0052FF'}
                    strokeWidth="3"
                  />

                  {/* Pelvic Belt Support (Active in Chapter 1 & 2) */}
                  <motion.ellipse
                    cx="150"
                    cy="228"
                    rx="66"
                    ry="20"
                    fill="none"
                    animate={{
                      stroke: spineChapter >= 1 ? '#0052FF' : '#0D1117',
                      strokeOpacity: spineChapter >= 1 ? 1 : 0.12,
                      strokeWidth: spineChapter >= 1 ? 4 : 1.5
                    }}
                  />

                  {/* Ocular Shield Halo (Active in Chapter 2) */}
                  {spineChapter === 2 && (
                    <motion.rect
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      x="118"
                      y="24"
                      width="64"
                      height="20"
                      rx="10"
                      fill="rgba(0,82,255,0.16)"
                      stroke="#0052FF"
                      strokeWidth="2"
                    />
                  )}
                </svg>

                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-[#0D1117]/[0.06] font-mono text-[11px]">
                  <div>
                    <span className="text-[#0D1117]/40 block text-[10px]">
                      CARGA CERVICAL
                    </span>
                    <strong className="text-[#0D1117]">
                      {spineChapter === 0 ? '100% Directa' : '40% Aliviada'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#0D1117]/40 block text-[10px]">
                      SOPORTE LUMBAR
                    </span>
                    <strong className="text-[#0052FF]">
                      {spineChapter === 0 ? 'Estándar' : '60% Pelvis Activa'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Ergonomic Chapters */}
            <div className="lg:col-span-7 space-y-24 lg:py-12">
              {ergonomicChapters.map((ch, idx) => (
                <div
                  key={ch.num}
                  ref={(el) => {
                    spineRefs.current[idx] = el;
                  }}
                  className={`space-y-4 pb-10 border-b border-[#0D1117]/[0.08] transition-opacity duration-500 ${
                    idx === spineChapter ? 'opacity-100' : 'opacity-35'
                  }`}
                >
                  <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0052FF] block">
                    {ch.num} — {ch.eyebrow}
                  </span>
                  <h2
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-3xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
                  >
                    <span className="font-extralight text-[#0D1117]/55">
                      {ch.titleLight}{' '}
                    </span>
                    <span className="font-extrabold">{ch.titleBold}</span>
                  </h2>
                  <p className="text-sm sm:text-base text-[#0D1117]/65 font-light leading-relaxed max-w-xl">
                    {ch.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION C3: HOSPITAL DEPARTMENT PROCUREMENT LEDGER
      ===================================================================== */}
      <section className="py-24 lg:py-32">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10 space-y-14">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/40 block mb-3">
                03 — CUADRO BÁSICO POR DEPARTAMENTO HOSPITALARIO
              </span>
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-4xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
              >
                <span className="font-extralight text-[#0D1117]/55">Adquisición </span>
                <span className="font-extrabold">clínica directa.</span>
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('tienda', { sector: 'clinicas' })}
              className="font-mono text-xs uppercase tracking-[0.16em] text-[#0052FF] hover:underline inline-flex items-center gap-1.5"
            >
              <span>Ver archivo hospitalario completo</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-12">
            {departmentGroups.map((dept) => (
              <div key={dept.code} className="space-y-3">
                <div className="flex items-center gap-3 pb-3 border-b border-[#0D1117]/[0.12]">
                  <span className="font-mono text-xs font-bold text-[#0052FF]">
                    {dept.code}
                  </span>
                  <h3
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="font-extrabold text-lg text-[#0D1117]"
                  >
                    {dept.title}
                  </h3>
                </div>

                <div className="divide-y divide-[#0D1117]/[0.06]">
                  {dept.items.map((item) => (
                    <DepartmentProductRow
                      key={item.id}
                      product={item}
                      onSelectProduct={onSelectProduct}
                      onAddToCart={onAddToCart}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
