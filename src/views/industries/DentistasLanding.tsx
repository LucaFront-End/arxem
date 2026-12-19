import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  Plus,
  ShieldCheck,
  ShoppingBag
} from 'lucide-react';
import type { CatalogProduct } from '../../data/catalogData';
import { useCatalog } from '../../context/CatalogContext';
import { getPrimaryProductImage } from '../../lib/productMedia';
import { openWhatsAppWithQuote } from '../../data/taxonomyData';
import { IndustrySubnavBar, type IndustryLandingProps } from './types';

type DentalMode = 'periapical' | 'cbct';

/**
 * 60fps 2D Architectural Plan-View Raycaster of a 3.0 × 3.0 m Dental Operatory.
 * Demonstrates primary intraoral/panoramic beam + secondary scatter deflected
 * by the 0.50 mm Pb thyroid collar and the 8"×10" lead-glass cabin window.
 */
const DentalOperatoryCanvas: React.FC<{
  mode: DentalMode;
  beamAngleDeg: number;
}> = ({ mode, beamAngleDeg }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({ mode, beamAngleDeg });
  stateRef.current = { mode, beamAngleDeg };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let simT = 0;
    let smoothDeg = stateRef.current.beamAngleDeg;
    let lastNow = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      simT += dt;
      smoothDeg += (stateRef.current.beamAngleDeg - smoothDeg) * 0.12;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const W = rect.width;
        const H = rect.height;
        if (
          canvas.width !== Math.round(W * dpr) ||
          canvas.height !== Math.round(H * dpr)
        ) {
          canvas.width = Math.round(W * dpr);
          canvas.height = Math.round(H * dpr);
        }

        ctx.save();
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, W, H);

        // Subtle 50cm architectural room grid
        ctx.strokeStyle = 'rgba(13, 17, 23, 0.045)';
        ctx.lineWidth = 1;
        for (let gx = 32; gx < W; gx += 44) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, H);
          ctx.stroke();
        }
        for (let gy = 32; gy < H; gy += 44) {
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.lineTo(W, gy);
          ctx.stroke();
        }

        const patientX = W * 0.43;
        const patientY = H * 0.52;
        const partitionX = W * 0.74;

        // Partition Wall + 8"x10" Lead-Glass Window
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(partitionX, 24);
        ctx.lineTo(partitionX, H * 0.34);
        ctx.moveTo(partitionX, H * 0.68);
        ctx.lineTo(partitionX, H - 24);
        ctx.stroke();

        // 8"x10" Lead Glass Window Segment (Cobalt)
        ctx.strokeStyle = '#0052FF';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(partitionX, H * 0.34);
        ctx.lineTo(partitionX, H * 0.68);
        ctx.stroke();

        // Operator Safe Zone Indicator on right of partition
        ctx.fillStyle = 'rgba(5, 150, 105, 0.12)';
        ctx.beginPath();
        ctx.arc(W * 0.86, H * 0.51, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#059669';
        ctx.beginPath();
        ctx.arc(W * 0.86, H * 0.51, 5, 0, Math.PI * 2);
        ctx.fill();

        // Dental Chair Outline (Plan View)
        ctx.strokeStyle = 'rgba(13, 17, 23, 0.22)';
        ctx.fillStyle = '#F7F7F4';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(patientX - 30, patientY - 18, 86, 36, 14);
        ctx.fill();
        ctx.stroke();

        // Patient Head & 0.50mm Pb Thyroid Collar Arc
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#0D1117';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(patientX - 10, patientY, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Cobalt 0.50 mm Pb Thyroid Collar Shield Arc
        ctx.strokeStyle = '#0052FF';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(patientX - 6, patientY, 22, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();

        // X-Ray Source Position (rotates around patient in CBCT or user angle)
        const autoSweep =
          stateRef.current.mode === 'cbct' ? Math.sin(simT * 1.1) * 28 : 0;
        const rad = ((smoothDeg + autoSweep + 180) * Math.PI) / 180;
        const armDist = 96;
        const srcX = patientX - 10 + Math.cos(rad) * armDist;
        const srcY = patientY + Math.sin(rad) * armDist;

        // Articulated Arm Line
        ctx.strokeStyle = '#0D1117';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(44, H * 0.22);
        ctx.lineTo(srcX, srcY);
        ctx.stroke();

        ctx.fillStyle = '#0D1117';
        ctx.beginPath();
        ctx.arc(srcX, srcY, 7, 0, Math.PI * 2);
        ctx.fill();

        // Primary X-Ray Cone (Source -> Patient Dental Arch)
        const aimAngle = Math.atan2(patientY - srcY, patientX - 10 - srcX);
        const halfSpread = stateRef.current.mode === 'cbct' ? 0.22 : 0.12;
        ctx.fillStyle = 'rgba(239, 68, 68, 0.13)';
        ctx.beginPath();
        ctx.moveTo(srcX, srcY);
        ctx.lineTo(
          srcX + Math.cos(aimAngle - halfSpread) * armDist,
          srcY + Math.sin(aimAngle - halfSpread) * armDist
        );
        ctx.lineTo(
          srcX + Math.cos(aimAngle + halfSpread) * armDist,
          srcY + Math.sin(aimAngle + halfSpread) * armDist
        );
        ctx.closePath();
        ctx.fill();

        // Scatter Rays hitting 8"x10" Lead-Glass Window & Stopping at Partition
        for (const rOff of [-0.26, -0.09, 0.09, 0.26]) {
          const hitY = H * 0.51 + rOff * H * 0.5;
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(patientX - 4, patientY);
          ctx.lineTo(partitionX - 3, hitY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Animated photon stopped at window
          const p = (simT * 1.1 + (rOff + 0.3)) % 1;
          const px = patientX - 4 + (partitionX - 3 - (patientX - 4)) * p;
          const py = patientY + (hitY - patientY) * p;
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(px, py, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Clean Optical Sightline (Operator -> Patient through 8"x10" Glass)
        ctx.strokeStyle = 'rgba(0, 82, 255, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(W * 0.86, H * 0.51);
        ctx.lineTo(partitionX + 3, H * 0.51);
        ctx.stroke();

        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
};

export const DentistasLanding: React.FC<IndustryLandingProps> = ({
  onNavigate,
  onSelectProduct,
  onAddToCart
}) => {
  const { products, formatPrice, currency } = useCatalog();
  const [mode, setMode] = useState<DentalMode>('periapical');
  const [beamAngle, setBeamAngle] = useState<number>(-18);
  const [activeZoneIdx, setActiveZoneIdx] = useState<number>(0);
  const zoneRefs = useRef<(HTMLDivElement | null)[]>([]);

  const dentalProducts = useMemo(
    () => products.filter((p) => p.sectors.includes('dentistas')),
    [products]
  );

  // Resolve real ARXEM catalog pieces for the 3-slot Dental Kit Configurator
  const kitApron = useMemo(
    () =>
      dentalProducts.find(
        (p) =>
          p.name.toLowerCase().includes('collar') ||
          p.name.toLowerCase().includes('mandil')
      ) ||
      products.find((p) => p.subcategory === 'Mandiles Emplomados') ||
      products[0],
    [dentalProducts, products]
  );

  const kitFilm = useMemo(
    () =>
      dentalProducts.find((p) => p.name.toLowerCase().includes('dental')) ||
      products.find((p) => p.subcategory === 'Películas Radiográficas') ||
      products[0],
    [dentalProducts, products]
  );

  const kitGlass = useMemo(
    () =>
      products.find((p) => p.sku.toUpperCase() === 'VE8C8') ||
      products.find((p) => p.storePillar === 'vidrios-emplomados') ||
      products[0],
    [products]
  );

  const [selectedSlots, setSelectedSlots] = useState<{
    apron: boolean;
    film: boolean;
    glass: boolean;
  }>({
    apron: true,
    film: true,
    glass: true
  });
  const [bundleAdded, setBundleAdded] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const center = window.innerHeight * 0.48;
      let best = 0;
      let minDist = Infinity;
      zoneRefs.current.forEach((el, i) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height * 0.5 - center);
        if (d < minDist) {
          minDist = d;
          best = i;
        }
      });
      setActiveZoneIdx(best);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const anatomicalZones = [
    {
      index: '01',
      zoneId: 'tiroides',
      eyebrow: 'ZONA CRÍTICA 01 · CUELLO Y TIROIDES',
      titleLight: 'Escudo Tiroideo',
      titleBold: '99.4% Atenuación.',
      description:
        'En tomas periapicales y oclusales el haz angulado incide directamente hacia el cuello del paciente. Un collarín de 0.50 mm Pb reduce la dosis tiroidea prácticamente a cero sin interferir con el posicionador.',
      metric: '0.50 mm Pb · Cierre Velcro Clínico',
      product:
        products.find((p) => p.subcategory === 'Collarines de Tiroides') ||
        kitApron
    },
    {
      index: '02',
      zoneId: 'torso',
      eyebrow: 'ZONA CRÍTICA 02 · TORSO Y PACIENTE PEDIÁTRICO',
      titleLight: 'Mandil Dental',
      titleBold: 'Cero Fatiga.',
      description:
        'Núcleo homogéneo flexible recubierto en nylon clínico lavable. Se coloca y retira en segundos entre pacientes de ortodoncia, endodoncia e implantología.',
      metric: 'Nylon Impermeable · Grado Odontológico',
      product: kitApron
    },
    {
      index: '03',
      zoneId: 'mirilla',
      eyebrow: 'ZONA CRÍTICA 03 · CABINA PANORÁMICA Y CBCT',
      titleLight: 'Mirilla Óptica',
      titleBold: 'Compacta 8"×10".',
      description:
        'Para gabinetes con ortopantomógrafo o tomógrafo Cone Beam (CBCT): cristal de silicato de plomo de 8 mm (1.7–1.92 mm Pb) que aprueba cualquier verificación sanitaria de COFEPRIS.',
      metric: '20.3 × 25.4 cm · Envío en Caja de Madera',
      product: kitGlass
    }
  ];

  const bundleItems: Array<{
    key: 'apron' | 'film' | 'glass';
    slotLabel: string;
    product: CatalogProduct;
  }> = [
    {
      key: 'apron',
      slotLabel: '01 · Protección Paciente / Operador',
      product: kitApron
    },
    {
      key: 'film',
      slotLabel: '02 · Imagenología Panorámica / Intraoral',
      product: kitFilm
    },
    {
      key: 'glass',
      slotLabel: '03 · Mirilla Blindada de Gabinete',
      product: kitGlass
    }
  ];

  const activeBundleProducts = bundleItems.filter((b) => selectedSlots[b.key]);
  const bundleTotalMxn = activeBundleProducts.reduce(
    (sum, b) => sum + b.product.basePrice,
    0
  );

  const handleAddBundle = () => {
    if (activeBundleProducts.length === 0) return;
    activeBundleProducts.forEach((b) => {
      onAddToCart(b.product, undefined, b.product.basePrice, 1);
    });
    setBundleAdded(true);
    window.setTimeout(() => setBundleAdded(false), 1600);
  };

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117]">
      <IndustrySubnavBar activeSlug="dentistas" onNavigate={onNavigate} />

      {/* =====================================================================
          SECTION D1: TOP-DOWN DENTAL OPERATORY CONE-BEAM RAYCASTER HERO
      ===================================================================== */}
      <section className="pt-12 pb-24 lg:pt-16 lg:pb-28 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-5 space-y-7">
              <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0052FF] font-semibold">
                01 // ODONTOLOGÍA, ORTODONCIA &amp; GABINETES CBCT
              </div>

              <h1
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-5xl sm:text-6xl lg:text-[66px] leading-[0.94] tracking-[-0.035em] text-[#0D1117]"
              >
                <span className="font-extralight block text-[#0D1117]/55">
                  Precisión intraoral.
                </span>
                <span className="font-extrabold block mt-1">
                  Cero dispersión.
                </span>
              </h1>

              <p className="text-base text-[#0D1117]/60 font-light leading-relaxed">
                Equipamiento radiológico ligero y certificado bajo NOM-229-SSA1 para consultorios dentales de 9 m², clínicas de implantología y centros radiológicos maxilofaciales.
              </p>

              {/* Mode Switcher + Angle Scrubber */}
              <div className="p-5 rounded-3xl bg-white border border-[#0D1117]/[0.08] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D1117]/45">
                    Simulador de Consultorio
                  </span>
                  <div className="inline-flex p-1 rounded-full bg-[#F7F7F4]">
                    {(
                      [
                        { id: 'periapical', label: 'Periapical 70 kVp' },
                        { id: 'cbct', label: 'Panorámico / CBCT 90 kVp' }
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`px-3 py-1 rounded-full font-mono text-[10px] transition-all ${
                          mode === m.id
                            ? 'bg-[#0D1117] text-white font-semibold'
                            : 'text-[#0D1117]/55 hover:text-[#0D1117]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex justify-between font-mono text-[10px] text-[#0D1117]/50">
                    <span>Ángulo del brazo RX</span>
                    <span>{beamAngle}°</span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={40}
                    value={beamAngle}
                    onChange={(e) => setBeamAngle(Number(e.target.value))}
                    className="w-full accent-[#0052FF] cursor-pointer h-1 bg-[#0D1117]/15 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <a
                  href="#kit-dental"
                  className="px-7 py-4 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.16em] transition-colors inline-flex items-center gap-2"
                >
                  <span>Armar Kit de Consultorio</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('tienda', { sector: 'dentistas' })}
                  className="px-6 py-4 rounded-full bg-white border border-[#0D1117]/12 hover:border-[#0D1117] font-mono text-xs uppercase tracking-[0.16em] transition-colors"
                >
                  Catálogo Dental ({dentalProducts.length})
                </button>
              </div>
            </div>

            {/* Right Interactive 2D Plan-View Operatory Canvas */}
            <div className="lg:col-span-7">
              <div className="relative aspect-[4/3.1] rounded-[32px] bg-white border border-[#0D1117]/[0.08] overflow-hidden">
                <div className="pointer-events-none absolute top-5 left-6 z-10 font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D1117]/45">
                  PLANTA ARQUITECTÓNICA 3.0 × 3.0 M · ESCALA CLÍNICA
                </div>
                <div className="pointer-events-none absolute top-5 right-6 z-10 font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-700 font-semibold">
                  EXTERIOR MIRILLA: 0.00 mSv
                </div>

                <DentalOperatoryCanvas mode={mode} beamAngleDeg={beamAngle} />

                <div className="pointer-events-none absolute bottom-5 inset-x-6 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/45">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#0052FF]" />
                    Collarín Tiroides 0.5 mm Pb + Visor 8&quot;×10&quot;
                  </span>
                  <span>NOM-229-SSA1 ODONTOLÓGICA</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION D2: STICKY-SCROLL 3-ZONE ANATOMICAL SCATTER MAP
      ===================================================================== */}
      <section className="py-24 lg:py-32 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Sticky Anatomical Shielding Diagram */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-[32px] bg-white border border-[#0D1117]/[0.08] p-8 flex flex-col items-center">
                <div className="w-full flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D1117]/40 pb-4 border-b border-[#0D1117]/[0.06]">
                  <span>MAPA DE PROTECCIÓN ODONTOLÓGICA</span>
                  <span className="text-[#0052FF] font-semibold">
                    0{activeZoneIdx + 1} / 03
                  </span>
                </div>

                {/* Minimalist Geometric Anatomical Silhouette SVG */}
                <svg viewBox="0 0 320 380" className="w-full max-w-[290px] my-4">
                  {/* Cabin Sightline Frame (Zone 03) */}
                  <motion.rect
                    x="26"
                    y="24"
                    width="268"
                    height="332"
                    rx="24"
                    fill="none"
                    animate={{
                      stroke: activeZoneIdx === 2 ? '#0052FF' : '#0D1117',
                      strokeOpacity: activeZoneIdx === 2 ? 0.9 : 0.1,
                      strokeWidth: activeZoneIdx === 2 ? 2.5 : 1
                    }}
                  />

                  {/* Head Outline */}
                  <circle
                    cx="160"
                    cy="92"
                    r="34"
                    fill="none"
                    stroke="#0D1117"
                    strokeOpacity="0.22"
                    strokeWidth="1.5"
                  />

                  {/* Zone 01: Thyroid Collar Shield */}
                  <motion.path
                    d="M 122 132 Q 160 156 198 132 L 206 164 Q 160 188 114 164 Z"
                    animate={{
                      fill:
                        activeZoneIdx === 0
                          ? 'rgba(0, 82, 255, 0.22)'
                          : 'rgba(13, 17, 23, 0.04)',
                      stroke: activeZoneIdx === 0 ? '#0052FF' : '#0D1117',
                      strokeOpacity: activeZoneIdx === 0 ? 1 : 0.2
                    }}
                    strokeWidth="2"
                  />

                  {/* Zone 02: Dental Torso Apron */}
                  <motion.path
                    d="M 96 172 L 224 172 L 236 326 Q 160 338 84 326 Z"
                    animate={{
                      fill:
                        activeZoneIdx === 1
                          ? 'rgba(0, 82, 255, 0.18)'
                          : 'rgba(13, 17, 23, 0.03)',
                      stroke: activeZoneIdx === 1 ? '#0052FF' : '#0D1117',
                      strokeOpacity: activeZoneIdx === 1 ? 1 : 0.18
                    }}
                    strokeWidth="2"
                  />

                  {/* Zone 03: Corner Optical Mirilla Indicator */}
                  {activeZoneIdx === 2 && (
                    <motion.rect
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      x="212"
                      y="44"
                      width="62"
                      height="76"
                      rx="8"
                      fill="rgba(0, 82, 255, 0.16)"
                      stroke="#0052FF"
                      strokeWidth="2"
                    />
                  )}
                </svg>

                <div className="w-full pt-4 border-t border-[#0D1117]/[0.06] text-center font-mono text-[11px] text-[#0D1117]/60">
                  {anatomicalZones[activeZoneIdx]?.metric}
                </div>
              </div>
            </div>

            {/* Right Scrolling Chapters */}
            <div className="lg:col-span-7 space-y-24 lg:py-10">
              {anatomicalZones.map((z, idx) => {
                const active = idx === activeZoneIdx;
                return (
                  <div
                    key={z.zoneId}
                    ref={(el) => {
                      zoneRefs.current[idx] = el;
                    }}
                    className={`space-y-5 pb-10 border-b border-[#0D1117]/[0.08] transition-opacity duration-500 ${
                      active ? 'opacity-100' : 'opacity-35'
                    }`}
                  >
                    <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0052FF] block">
                      {z.eyebrow}
                    </span>
                    <h2
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-3xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
                    >
                      <span className="font-extralight text-[#0D1117]/55">
                        {z.titleLight}{' '}
                      </span>
                      <span className="font-extrabold">{z.titleBold}</span>
                    </h2>
                    <p className="text-sm sm:text-base text-[#0D1117]/65 font-light leading-relaxed max-w-xl">
                      {z.description}
                    </p>

                    {/* Linked Product Micro-Row */}
                    <div className="p-4 rounded-2xl bg-white border border-[#0D1117]/[0.08] flex flex-wrap items-center justify-between gap-4">
                      <div
                        onClick={() => onSelectProduct(z.product)}
                        className="flex items-center gap-3.5 cursor-pointer group"
                      >
                        <img
                          src={getPrimaryProductImage(z.product.media)}
                          alt={z.product.name}
                          className="w-12 h-12 rounded-xl object-contain bg-[#F7F7F4] p-1"
                        />
                        <div>
                          <div
                            style={{ fontFamily: "'Outfit', sans-serif" }}
                            className="font-bold text-sm text-[#0D1117] group-hover:text-[#0052FF] transition-colors"
                          >
                            {z.product.name}
                          </div>
                          <div className="font-mono text-xs font-extrabold text-[#0D1117] tabular-nums">
                            {formatPrice(z.product.basePrice, {
                              priceUsd: z.product.priceUsd,
                              decimals: 2,
                              showCode: true
                            })}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onAddToCart(z.product)}
                        className="px-4 py-2 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-[10px] uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-1.5"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Agregar</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION D3: INTERACTIVE 3-SLOT DENTAL SUITE BUNDLE BUILDER
      ===================================================================== */}
      <section id="kit-dental" className="py-24 lg:py-32">
        <div className="max-w-[1260px] mx-auto px-6 sm:px-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/40 block mb-3">
                03 — CONFIGURADOR DE PAQUETE ODONTOLÓGICO
              </span>
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-4xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
              >
                <span className="font-extralight text-[#0D1117]/55">Arma tu gabinete </span>
                <span className="font-extrabold">en un clic.</span>
              </h2>
            </div>

            <span className="font-mono text-xs text-emerald-700 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Listo para verificación sanitaria COFEPRIS
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-8">
            {bundleItems.map((slot) => {
              const checked = selectedSlots[slot.key];
              return (
                <div
                  key={slot.key}
                  onClick={() =>
                    setSelectedSlots((prev) => ({
                      ...prev,
                      [slot.key]: !prev[slot.key]
                    }))
                  }
                  className={`rounded-[28px] p-6 border cursor-pointer transition-all flex flex-col justify-between ${
                    checked
                      ? 'bg-white border-[#0052FF] shadow-[0_20px_45px_-22px_rgba(0,82,255,0.18)]'
                      : 'bg-white/55 border-[#0D1117]/[0.08] opacity-65 hover:opacity-100'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#0D1117]/[0.06]">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/50">
                        {slot.slotLabel}
                      </span>
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center ${
                          checked
                            ? 'bg-[#0052FF] text-white'
                            : 'border border-[#0D1117]/25'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                    </div>

                    <div className="h-40 flex items-center justify-center my-4">
                      <img
                        src={getPrimaryProductImage(slot.product.media)}
                        alt={slot.product.name}
                        className="max-h-36 object-contain mix-blend-multiply"
                      />
                    </div>

                    <h3
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="font-bold text-base text-[#0D1117] line-clamp-2"
                    >
                      {slot.product.name}
                    </h3>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#0D1117]/[0.06] flex items-baseline justify-between">
                    <span className="font-mono text-base font-extrabold text-[#0D1117] tabular-nums">
                      {formatPrice(slot.product.basePrice, {
                        priceUsd: slot.product.priceUsd,
                        decimals: 2
                      })}{' '}
                      {currency === 'MXN' && (
                        <span className="text-[10px] font-normal text-[#0D1117]/45">
                          MXN
                        </span>
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectProduct(slot.product);
                      }}
                      className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0052FF] hover:underline"
                    >
                      Ver pieza →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Summary Checkout Bar */}
          <div className="rounded-[28px] bg-[#0D1117] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/50 block">
                PAQUETE SELECCIONADO ({activeBundleProducts.length} PIEZAS) · FACTURA CFDI 4.0
              </span>
              <div
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-3xl sm:text-4xl font-extrabold mt-1 tabular-nums"
              >
                {formatPrice(bundleTotalMxn, { decimals: 2, showCode: true })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={activeBundleProducts.length === 0}
                onClick={handleAddBundle}
                className={`px-7 py-4 rounded-full font-mono text-xs uppercase tracking-[0.16em] transition-all inline-flex items-center gap-2 ${
                  bundleAdded
                    ? 'bg-emerald-500 text-white'
                    : 'bg-[#0052FF] hover:bg-white hover:text-[#0D1117] text-white disabled:opacity-40'
                }`}
              >
                {bundleAdded ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Kit Agregado al Carrito</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" />
                    <span>Agregar Kit al Checkout</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  openWhatsAppWithQuote(
                    `Hola ARXEM, soy odontólogo y quiero cotizar el paquete dental (${activeBundleProducts
                      .map((b) => b.product.name)
                      .join(' + ')}).`
                  )
                }
                className="px-5 py-4 rounded-full bg-white/10 hover:bg-white/20 text-white font-mono text-xs uppercase tracking-[0.14em] transition-colors"
              >
                Asesoría Dental →
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
