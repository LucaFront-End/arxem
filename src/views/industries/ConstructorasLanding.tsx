import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  Layers,
  Maximize2,
  Minus,
  Plus,
  ShoppingBag
} from 'lucide-react';
import type { CatalogProduct } from '../../data/catalogData';
import { useCatalog } from '../../context/CatalogContext';
import { openWhatsAppWithQuote } from '../../data/taxonomyData';
import { IndustrySubnavBar, type IndustryLandingProps } from './types';

interface CadDetail {
  id: 'tablaroca' | 'marco-visor' | 'puerta';
  code: string;
  title: string;
  specBadge: string;
  notes: string[];
  criticalRule: string;
}

const CAD_DETAILS: CadDetail[] = [
  {
    id: 'tablaroca',
    code: 'DETALLE CAD — A01',
    title: 'Muro Divisorio Tablaroca + Lámina Pb 2.10 m',
    specBadge: 'Traslape 1.5 cm · Cero Empalme Horizontal',
    notes: [
      'Poste metálico calibre 20 a cada 40.6 cm',
      'Placa de plomo 99.94% altura continua de piso a 2.10 m',
      'Faja cubre-junta de plomo en cada unión vertical y tornillería'
    ],
    criticalRule:
      'Usar rollo de 2.10 m de altura elimina costuras horizontales a nivel del haz primario.'
  },
  {
    id: 'marco-visor',
    code: 'DETALLE CAD — B02',
    title: 'Asiento Telescópico de Visor Emplomado',
    specBadge: 'Solape Perimetral Mínimo 15 mm Pb/PbO',
    notes: [
      ' El plomo del muro debe abrazar el contramarco hasta solapar 1.5 cm con el cristal',
      'Asiento perimetral de neopreno para absorber dilatación y vibración',
      'Cristal PbO de 8 mm, 10 mm o 12 mm de espesor certificado NOM-229'
    ],
    criticalRule:
      'Nunca dejar holgura libre entre el borde del vidrio emplomado y la lámina del muro.'
  },
  {
    id: 'puerta',
    code: 'DETALLE CAD — C03',
    title: 'Hoja y Batiente de Puerta Radiológica',
    specBadge: 'Laberinto Perimetral en Marco y Arrastre',
    notes: [
      'Núcleo continuo de lámina de plomo de 1.5 mm o 2.0 mm (18 a 56 kg)',
      'Forrado completo del marco metálico solapando con el muro colindante',
      'Guillotina o umbral inferior emplomado para bloquear radiación dispersa a piso'
    ],
    criticalRule:
      'El marco de la puerta requiere el mismo espesor equivalente en plomo que el muro.'
  }
];

const ContractorBatchRow: React.FC<{
  product: CatalogProduct;
  onSelectProduct: (p: CatalogProduct) => void;
  onAddToCart: (
    p: CatalogProduct,
    variantLabel?: string,
    price?: number,
    qty?: number
  ) => void;
}> = ({ product, onSelectProduct, onAddToCart }) => {
  const { formatPrice } = useCatalog();
  const [qty, setQty] = useState<number>(
    product.storePillar === 'blindaje' ? 5 : 1
  );
  const [added, setAdded] = useState(false);

  return (
    <div className="py-5 px-4 rounded-2xl hover:bg-white transition-colors grid grid-cols-12 items-center gap-4">
      <div
        onClick={() => onSelectProduct(product)}
        className="col-span-12 md:col-span-5 cursor-pointer group"
      >
        <div className="flex items-center gap-2 font-mono text-[10px] text-[#0052FF]">
          <span>SKU: {product.sku || 'OBRA'}</span>
          <span>·</span>
          <span>{product.weight} kg / pza</span>
        </div>
        <h4
          style={{ fontFamily: "'Outfit', sans-serif" }}
          className="font-bold text-sm sm:text-base text-[#0D1117] group-hover:text-[#0052FF] transition-colors mt-0.5"
        >
          {product.name}
        </h4>
      </div>

      <div className="col-span-12 md:col-span-2 font-mono text-xs text-[#0D1117]/60 tabular-nums flex items-center justify-between md:block">
        <div>
          {formatPrice(product.basePrice, {
            priceUsd: product.priceUsd,
            decimals: 2
          })}{' '}
          / u
        </div>
        <div className="text-[10px] text-[#0D1117]/40">
          Masa lote: {(product.weight * qty).toFixed(1)} kg
        </div>
      </div>

      <div className="col-span-12 md:col-span-5 flex flex-wrap items-center justify-between md:justify-end gap-2.5 sm:gap-3">
        <div className="inline-flex items-center rounded-full bg-white border border-[#0D1117]/12 px-1.5 py-1">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            className="w-7 h-7 rounded-full flex items-center justify-center text-[#0D1117]/60 hover:text-[#0D1117]"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="w-8 text-center font-mono text-xs font-bold tabular-nums">
            {qty}
          </span>
          <button
            type="button"
            onClick={() => setQty((q) => Math.min(99, q + 1))}
            className="w-7 h-7 rounded-full flex items-center justify-center text-[#0D1117]/60 hover:text-[#0D1117]"
          >
            <Plus className="w-3 h-3" />
          </button>
        </div>

        <span
          style={{ fontFamily: "'Outfit', sans-serif" }}
          className="font-extrabold text-sm sm:text-base text-[#0D1117] tabular-nums min-w-[92px] text-right"
        >
          {formatPrice(product.basePrice * qty, {
            priceUsd: product.priceUsd ? product.priceUsd * qty : undefined,
            decimals: 0
          })}
        </span>

        <button
          type="button"
          onClick={() => {
            onAddToCart(product, undefined, product.basePrice, qty);
            setAdded(true);
            window.setTimeout(() => setAdded(false), 1400);
          }}
          className={`px-4 py-2.5 rounded-full font-mono text-[10px] uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-1.5 shrink-0 ${
            added
              ? 'bg-emerald-600 text-white'
              : 'bg-[#0D1117] hover:bg-[#0052FF] text-white'
          }`}
        >
          {added ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>Listo</span>
            </>
          ) : (
            <>
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Lote</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};

export const ConstructorasLanding: React.FC<IndustryLandingProps> = ({
  onNavigate,
  onSelectProduct,
  onAddToCart
}) => {
  const { products } = useCatalog();
  const [cadId, setCadId] = useState<CadDetail['id']>('tablaroca');
  const [obraStep, setObraStep] = useState<number>(0);
  const [ledgerTab, setLedgerTab] = useState<'plomo' | 'vidrio'>('plomo');
  const obraRefs = useRef<(HTMLDivElement | null)[]>([]);

  const activeCad =
    CAD_DETAILS.find((d) => d.id === cadId) || CAD_DETAILS[0];

  useEffect(() => {
    const onScroll = () => {
      const center = window.innerHeight * 0.48;
      let best = 0;
      let minDist = Infinity;
      obraRefs.current.forEach((el, idx) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height * 0.5 - center);
        if (d < minDist) {
          minDist = d;
          best = idx;
        }
      });
      setObraStep(best);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const leadSheets = useMemo(
    () => products.filter((p) => p.storePillar === 'blindaje'),
    [products]
  );

  const largeGlass = useMemo(
    () =>
      products
        .filter((p) => p.storePillar === 'vidrios-emplomados')
        .slice(0, 8),
    [products]
  );

  const obraPhases = [
    {
      num: '01',
      label: 'MEMORIA ANALÍTICA & CUANTIFICACIÓN',
      titleLight: 'Explosión exacta',
      titleBold: 'de metros cuadrados.',
      desc: 'Traducimos tus planos arquitectónicos o memoria de cálculo físico-médico en cantidad exacta de rollos de 1.0, 1.5 o 2.0 mm Pb considerando el +8% de traslape normativo.'
    },
    {
      num: '02',
      label: 'SUMINISTRO METALÚRGICO 99.94% PB',
      titleLight: 'Plomo electrolítico',
      titleBold: 'libre de porosidad.',
      desc: 'Formatos de 1.00×2.10 m y 1.10×2.10 m diseñados específicamente para cubrir la altura oficial de barrera primaria (2.10 m) de una sola pieza.'
    },
    {
      num: '03',
      label: 'EMBALAJE EN CAJA DE MADERA ESTRUCTURAL',
      titleLight: 'Cristales gigantes',
      titleBold: 'intactos hasta tu obra.',
      desc: 'Despachamos ventanales de hasta 36"×72" y 1.10×1.20 m a cualquiera de los 32 estados en caja de madera con suspensión interna anti-impacto.'
    },
    {
      num: '04',
      label: 'LEVANTAMIENTO RADIOMÉTRICO & CFDI 4.0',
      titleLight: 'Aprobación COFEPRIS',
      titleBold: 'en primera inspección.',
      desc: 'Cero fugas en juntas, facturación fiscal inmediata para estimaciones de obra y precios preferenciales por volumen para constructoras hospitalarias.'
    }
  ];

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117]">
      <IndustrySubnavBar activeSlug="constructoras" onNavigate={onNavigate} />

      {/* =====================================================================
          SECTION B1: INTERACTIVE CAD CONSTRUCTIVE JOINT INSPECTOR HERO
      ===================================================================== */}
      <section className="pt-12 pb-24 lg:pt-16 lg:pb-28 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-3xl">
              <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0052FF] font-semibold mb-4">
                04 // ARQUITECTURA, INGENIERÍA &amp; CONSTRUCTORAS HOSPITALARIAS
              </div>
              <h1
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-5xl sm:text-7xl leading-[0.93] tracking-[-0.035em] text-[#0D1117]"
              >
                <span className="font-extralight block text-[#0D1117]/55">
                  El detalle constructivo
                </span>
                <span className="font-extrabold block mt-1">
                  aprueba la licencia.
                </span>
              </h1>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('blindaje-personalizado')}
                className="px-5 py-3.5 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.15em] transition-colors inline-flex items-center gap-2"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Calculadora Plomo 3D</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('vidrio-personalizado')}
                className="px-5 py-3.5 rounded-full bg-white border border-[#0D1117]/15 hover:border-[#0D1117] font-mono text-xs uppercase tracking-[0.15em] transition-colors inline-flex items-center gap-2"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#0052FF]" />
                <span>Corte Vidrio 3D</span>
              </button>
            </div>
          </div>

          {/* 3 CAD Joint Tabs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {CAD_DETAILS.map((det) => {
              const active = det.id === cadId;
              return (
                <button
                  key={det.id}
                  type="button"
                  onClick={() => setCadId(det.id)}
                  className={`p-5 rounded-2xl text-left border transition-all ${
                    active
                      ? 'bg-[#0D1117] text-white border-[#0D1117]'
                      : 'bg-white text-[#0D1117] border-[#0D1117]/[0.08] hover:border-[#0D1117]/25'
                  }`}
                >
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.2em] block ${
                      active ? 'text-[#60A5FA]' : 'text-[#0052FF]'
                    }`}
                  >
                    {det.code}
                  </span>
                  <span
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="font-bold text-base block mt-1"
                  >
                    {det.title}
                  </span>
                </button>
              );
            })}
          </div>

          {/* CAD Blueprint Sheet */}
          <div className="rounded-[32px] bg-white border border-[#0D1117]/[0.08] p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 rounded-2xl bg-[#F7F7F4] p-6 border border-[#0D1117]/[0.06]">
              <svg viewBox="0 0 560 250" className="w-full h-auto">
                {cadId === 'tablaroca' && (
                  <g>
                    {/* Studs & Drywall Boards */}
                    <rect x="40" y="60" width="480" height="18" fill="#FFFFFF" stroke="#0D1117" strokeOpacity="0.25" />
                    <rect x="40" y="172" width="480" height="18" fill="#FFFFFF" stroke="#0D1117" strokeOpacity="0.25" />
                    {/* Continuous Lead Sheet Left + Right with 1.5cm Overlap */}
                    <rect x="40" y="84" width="252" height="10" fill="#0D1117" />
                    <rect x="268" y="96" width="252" height="10" fill="#0D1117" />
                    {/* Highlighted 1.5cm Overlap Cover Strip */}
                    <rect x="256" y="78" width="48" height="6" rx="2" fill="#0052FF" />
                    <line x1="280" y1="30" x2="280" y2="76" stroke="#0052FF" strokeWidth="1.5" />
                    <text x="280" y="22" textAnchor="middle" className="fill-[#0052FF] font-mono text-[11px] font-bold">
                      TRASLAPE MÍNIMO 15 MM (CERO FUGA)
                    </text>
                  </g>
                )}

                {cadId === 'marco-visor' && (
                  <g>
                    {/* Left Wall + Lead Core */}
                    <rect x="40" y="95" width="165" height="60" fill="#FFFFFF" stroke="#0D1117" strokeOpacity="0.25" />
                    <rect x="40" y="121" width="188" height="8" fill="#0D1117" />
                    {/* Right Wall + Lead Core */}
                    <rect x="355" y="95" width="165" height="60" fill="#FFFFFF" stroke="#0D1117" strokeOpacity="0.25" />
                    <rect x="332" y="121" width="188" height="8" fill="#0D1117" />
                    {/* Center Optical Lead Glass overlapping lead core */}
                    <rect x="208" y="108" width="144" height="34" rx="4" fill="rgba(0,82,255,0.22)" stroke="#0052FF" strokeWidth="2.5" />
                    <text x="280" y="42" textAnchor="middle" className="fill-[#0052FF] font-mono text-[11px] font-bold">
                      SOLAPE CRISTAL PbO / LÁMINA PB ≥ 15 MM POR LADO
                    </text>
                  </g>
                )}

                {cadId === 'puerta' && (
                  <g>
                    {/* Door Jamb with Wrapped Lead */}
                    <rect x="50" y="95" width="150" height="60" fill="#FFFFFF" stroke="#0D1117" strokeOpacity="0.25" />
                    <path d="M 50 124 L 205 124 L 205 88 L 232 88" fill="none" stroke="#0D1117" strokeWidth="7" />
                    {/* Shielded Door Leaf */}
                    <rect x="218" y="96" width="270" height="48" rx="4" fill="#FFFFFF" stroke="#0D1117" strokeWidth="1.5" />
                    <line x1="218" y1="120" x2="488" y2="120" stroke="#0052FF" strokeWidth="8" />
                    <text x="280" y="42" textAnchor="middle" className="fill-[#0052FF] font-mono text-[11px] font-bold">
                      LABERINTO EMPLOMADO EN BATIENTE DE PUERTA
                    </text>
                  </g>
                )}
              </svg>
            </div>

            <div className="lg:col-span-5 space-y-5">
              <div className="font-mono text-xs font-bold text-[#0052FF]">
                {activeCad.specBadge}
              </div>
              <ul className="space-y-2.5 text-sm text-[#0D1117]/70 font-light">
                {activeCad.notes.map((n) => (
                  <li key={n} className="flex items-start gap-2.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#0D1117] mt-2 shrink-0" />
                    <span>{n}</span>
                  </li>
                ))}
              </ul>
              <div className="p-4 rounded-2xl bg-[#F7F7F4] font-mono text-xs text-[#0D1117]">
                <strong>Criterio COFEPRIS:</strong> {activeCad.criticalRule}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION B2: STICKY-SCROLL 4-PHASE OBRA TO COFEPRIS ELEVATION
      ===================================================================== */}
      <section className="py-24 lg:py-32 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Left Sticky Bunker Elevation */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-[32px] bg-white border border-[#0D1117]/[0.08] p-8 space-y-6">
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D1117]/40">
                  <span>ELEVACIÓN DE OBRA NOM-229</span>
                  <span className="text-[#0052FF] font-bold">
                    FASE 0{obraStep + 1} / 04
                  </span>
                </div>

                <svg viewBox="0 0 340 240" className="w-full h-auto">
                  {/* Concrete Slab & Stud Grid */}
                  <line x1="20" y1="210" x2="320" y2="210" stroke="#0D1117" strokeWidth="2" />
                  <rect
                    x="40"
                    y="40"
                    width="260"
                    height="170"
                    fill="none"
                    stroke="#0D1117"
                    strokeOpacity="0.18"
                    strokeDasharray="4 4"
                  />

                  {/* Phase 2+: 2.10m Lead Sheets */}
                  {obraStep >= 1 && (
                    <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <rect x="44" y="44" width="82" height="164" fill="rgba(13,17,23,0.12)" stroke="#0D1117" />
                      <rect x="128" y="44" width="84" height="164" fill="rgba(13,17,23,0.12)" stroke="#0D1117" />
                      <rect x="214" y="44" width="82" height="164" fill="rgba(13,17,23,0.12)" stroke="#0D1117" />
                    </motion.g>
                  )}

                  {/* Phase 3+: Lead Glass Visor Installed */}
                  {obraStep >= 2 && (
                    <motion.rect
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      x="110"
                      y="78"
                      width="120"
                      height="74"
                      rx="6"
                      fill="rgba(0,82,255,0.22)"
                      stroke="#0052FF"
                      strokeWidth="2.5"
                    />
                  )}

                  {/* Phase 4: Radiometric Approval Seal */}
                  {obraStep >= 3 && (
                    <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                      <rect x="96" y="18" width="148" height="22" rx="11" fill="#059669" />
                      <text x="170" y="33" textAnchor="middle" className="fill-white font-mono text-[10px] font-bold">
                        0.00 µSv/h APROBADO
                      </text>
                    </motion.g>
                  )}
                </svg>

                <div className="pt-4 border-t border-[#0D1117]/[0.06] flex justify-between font-mono text-[11px] text-[#0D1117]/55">
                  <span>Altura libre: 2.10 m</span>
                  <span>Pureza: 99.94% Pb</span>
                </div>
              </div>
            </div>

            {/* Right Obra Phases */}
            <div className="lg:col-span-7 space-y-24 lg:py-10">
              {obraPhases.map((ph, idx) => (
                <div
                  key={ph.num}
                  ref={(el) => {
                    obraRefs.current[idx] = el;
                  }}
                  className={`space-y-4 pb-10 border-b border-[#0D1117]/[0.08] transition-opacity duration-500 ${
                    idx === obraStep ? 'opacity-100' : 'opacity-35'
                  }`}
                >
                  <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0052FF] block">
                    {ph.num} — {ph.label}
                  </span>
                  <h2
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-3xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
                  >
                    <span className="font-extralight text-[#0D1117]/55">
                      {ph.titleLight}{' '}
                    </span>
                    <span className="font-extrabold">{ph.titleBold}</span>
                  </h2>
                  <p className="text-sm sm:text-base text-[#0D1117]/65 font-light leading-relaxed max-w-xl">
                    {ph.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION B3: CONTRACTOR VOLUME & WEIGHT SPECIFICATION LEDGER
      ===================================================================== */}
      <section className="py-24 lg:py-32">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#0D1117]/[0.08]">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/40 block mb-3">
                03 — TABULADOR DE OBRA POR VOLUMEN
              </span>
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-4xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
              >
                <span className="font-extralight text-[#0D1117]/55">Suministro directo </span>
                <span className="font-extrabold">a obra hospitalaria.</span>
              </h2>
            </div>

            <div className="inline-flex p-1.5 rounded-full bg-white border border-[#0D1117]/[0.08] self-start">
              <button
                type="button"
                onClick={() => setLedgerTab('plomo')}
                className={`px-5 py-2 rounded-full font-mono text-xs transition-all ${
                  ledgerTab === 'plomo'
                    ? 'bg-[#0D1117] text-white font-semibold'
                    : 'text-[#0D1117]/60'
                }`}
              >
                Lámina de Plomo ({leadSheets.length})
              </button>
              <button
                type="button"
                onClick={() => setLedgerTab('vidrio')}
                className={`px-5 py-2 rounded-full font-mono text-xs transition-all ${
                  ledgerTab === 'vidrio'
                    ? 'bg-[#0D1117] text-white font-semibold'
                    : 'text-[#0D1117]/60'
                }`}
              >
                Visores Gran Formato ({largeGlass.length})
              </button>
            </div>
          </div>

          <div className="divide-y divide-[#0D1117]/[0.06] border-b border-[#0D1117]/[0.08]">
            {(ledgerTab === 'plomo' ? leadSheets : largeGlass).map((prod) => (
              <ContractorBatchRow
                key={prod.id}
                product={prod}
                onSelectProduct={onSelectProduct}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-between gap-4">
            <span className="font-mono text-xs text-[#0D1117]/50">
              ¿Requieres precio mayorista por tonelada o proyecto llave en mano?
            </span>
            <button
              type="button"
              onClick={() =>
                openWhatsAppWithQuote(
                  'Hola ARXEM, soy constructor / arquitecto hospitalario y solicito cotización de volumen para obra radiológica.'
                )
              }
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.16em] transition-colors"
            >
              <span>Mesa de Ingeniería Constructoras</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
