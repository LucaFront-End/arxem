import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Compass, Layers, ShieldCheck, Sliders } from 'lucide-react';
import type { SectorSlug } from '../data/catalogData';
import { useCatalog } from '../context/CatalogContext';
import { INDUSTRY_SECTORS, openWhatsAppWithQuote } from '../data/taxonomyData';
import type { IndustryLandingProps } from './industries/types';

interface EnergyBand {
  kvp: number;
  slug: SectorSlug;
  label: string;
  modality: string;
  pbRequired: string;
  wavelengthFactor: number;
}

const ENERGY_BANDS: EnergyBand[] = [
  {
    kvp: 65,
    slug: 'veterinarias',
    label: 'Veterinarias',
    modality: 'Colimación Directa en Mesa · 55–75 kVp',
    pbRequired: '0.50 mm Pb Guantes + 0.75 mm Pb Ocular',
    wavelengthFactor: 1.4
  },
  {
    kvp: 70,
    slug: 'dentistas',
    label: 'Dentistas',
    modality: 'Intraoral Periapical & CBCT · 60–90 kVp',
    pbRequired: '0.50 mm Pb Tiroides + Visor 8"×10" 8mm',
    wavelengthFactor: 1.85
  },
  {
    kvp: 95,
    slug: 'laboratorios',
    label: 'Laboratorios',
    modality: 'Radiografía General & Ultrasonido · 80–110 kVp',
    pbRequired: 'Chasis Vel. 600 + Película Fuji + Química',
    wavelengthFactor: 2.5
  },
  {
    kvp: 125,
    slug: 'clinicas',
    label: 'Clínicas y Hospitales',
    modality: 'Tomografía CT, Arco en C & Sala RX · 100–140 kVp',
    pbRequired: 'Chaleco/Faldón Lumbar + Cristal 2.6 mm Pb',
    wavelengthFactor: 3.35
  },
  {
    kvp: 150,
    slug: 'constructoras',
    label: 'Constructoras',
    modality: 'Búnkeres Estructurales Llave en Mano · Hasta 150 kVp',
    pbRequired: 'Lámina Pb 99.9% (1.0–2.0 mm) + Caja de Madera',
    wavelengthFactor: 4.3
  }
];

interface RadarProfile {
  slug: SectorSlug;
  index: string;
  eyebrow: string;
  titleLight: string;
  titleBold: string;
  summary: string;
  // 5 axes [0..1]: Estructural, Corporal, Óptica PbO, Imagenología, Movilidad
  axes: [number, number, number, number, number];
  keySpec: string;
}

const RADAR_PROFILES: RadarProfile[] = [
  {
    slug: 'dentistas',
    index: '01',
    eyebrow: '60 – 90 KVP · GABINETE ODONTOLÓGICO',
    titleLight: 'Ligereza Cervical',
    titleBold: 'en Odontología.',
    summary:
      'Máxima movilidad en espacios de 9 a 14 m²: protección tiroidea de 0.50 mm Pb, película panorámica Fuji 15×30 cm y mirillas compactas.',
    axes: [0.42, 0.92, 0.62, 0.78, 0.96],
    keySpec: '99.4% atenuación en glándula tiroides'
  },
  {
    slug: 'clinicas',
    index: '02',
    eyebrow: '100 – 140 KVP · ALTA ESPECIALIDAD HOSPITALARIA',
    titleLight: 'Continuidad Quirúrgica',
    titleBold: 'en Clínicas.',
    summary:
      'Diseñado para jornadas continuas en Tomografía, Hemodinamia y Quirófano con redistribución lumbar 60/40 y cristales emplomados de hasta 2.9 mm Pb.',
    axes: [0.85, 0.96, 0.95, 0.88, 0.78],
    keySpec: '2.0 a 2.9 mm Pb certificados NOM-229'
  },
  {
    slug: 'veterinarias',
    index: '03',
    eyebrow: '55 – 80 KVP · SUJECIÓN EN SALA',
    titleLight: 'Primera Línea',
    titleBold: 'en Veterinarias.',
    summary:
      'El único entorno donde el especialista permanece junto al haz primario sujetando al paciente: guantes flexibles de 39 cm, gafas laterales 0.75 Pb y nylon lavable.',
    axes: [0.38, 0.98, 0.48, 0.84, 0.98],
    keySpec: 'Blindaje manual y ocular de contacto'
  },
  {
    slug: 'constructoras',
    index: '04',
    eyebrow: 'OBRA CIVIL & ARQUITECTURA HOSPITALARIA',
    titleLight: 'Blindaje Estructural',
    titleBold: 'para Constructoras.',
    summary:
      'Plomo electrolítico al 99.94% en placas de 2.10 m de altura libre de empalmes verticales y cristales de gran formato enviados en caja de madera estructural a 32 estados.',
    axes: [1.0, 0.35, 1.0, 0.3, 0.45],
    keySpec: '11.34 g/cm³ · 0.00 µSv/h en levantamiento'
  },
  {
    slug: 'laboratorios',
    index: '05',
    eyebrow: 'SENSITOMETRÍA, CHASIS & CONSUMIBLES',
    titleLight: 'Contraste y Abasto',
    titleBold: 'en Laboratorios.',
    summary:
      'Abasto ininterrumpido de chasis alemanes velocidad 600, películas verdes y térmicas Fuji, química reveladora y cánulas de histerosalpingografía.',
    axes: [0.46, 0.72, 0.58, 1.0, 0.82],
    keySpec: 'ISO 13485 · Dmax 3.20 OD diagnóstico'
  }
];

const RADAR_LABELS = [
  'Estructural Pb',
  'Dosimetría Corporal',
  'Óptica PbO',
  'Imagenología',
  'Movilidad Clínica'
];

/**
 * 60fps Photon Spectrum Wave Canvas for Section 01 Hero.
 * Visualizes incident ionizing frequency (kVp) entering from the left,
 * intersecting a calibrated Pb barrier, and emerging as a flat 0.00 µSv/h baseline.
 */
const SpectrumWaveCanvas: React.FC<{ kvp: number }> = ({ kvp }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const kvpRef = useRef(kvp);
  kvpRef.current = kvp;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let smoothKvp = kvpRef.current;
    let lastNow = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      smoothKvp += (kvpRef.current - smoothKvp) * 0.1;
      const norm = (smoothKvp - 50) / 100; // 0..1
      phase += dt * (2.6 + norm * 4.2);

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

        const midY = H * 0.5;
        const barrierX = W * 0.64;
        const barrierW = 8 + norm * 22;

        // Subtle horizontal calibration hairlines
        ctx.strokeStyle = 'rgba(13, 17, 23, 0.06)';
        ctx.lineWidth = 1;
        for (const offset of [-H * 0.28, 0, H * 0.28]) {
          ctx.beginPath();
          ctx.moveTo(0, midY + offset);
          ctx.lineTo(W, midY + offset);
          ctx.stroke();
        }

        // Incident Photon Sine Wave (Left -> Barrier)
        const freq = 0.025 + norm * 0.055;
        const maxAmp = H * (0.18 + norm * 0.18);

        ctx.beginPath();
        for (let x = 0; x <= barrierX; x += 2) {
          const env = Math.sin((x / barrierX) * Math.PI * 0.92);
          const y = midY + Math.sin(x * freq - phase) * maxAmp * env;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#0052FF';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Secondary harmonic whisper wave
        ctx.beginPath();
        for (let x = 0; x <= barrierX; x += 3) {
          const env = Math.sin((x / barrierX) * Math.PI * 0.92);
          const y =
            midY + Math.cos(x * freq * 1.45 - phase * 1.25) * (maxAmp * 0.42) * env;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(13, 17, 23, 0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Calibrated Pb Barrier Monolith Slab
        ctx.fillStyle = '#0D1117';
        ctx.beginPath();
        ctx.roundRect(barrierX, H * 0.14, barrierW, H * 0.72, 6);
        ctx.fill();

        // Post-Barrier Zero-Dose Flatline (Barrier -> Right)
        ctx.beginPath();
        ctx.moveTo(barrierX + barrierW, midY);
        ctx.lineTo(W, midY);
        ctx.strokeStyle = '#059669';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Pulsing safe node on operator side
        const pulseX =
          barrierX + barrierW + 24 + ((phase * 28) % Math.max(24, W - barrierX - barrierW - 36));
        ctx.fillStyle = '#059669';
        ctx.beginPath();
        ctx.arc(pulseX, midY, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
};

export const IndustriesHubView: React.FC<IndustryLandingProps> = ({
  onNavigate
}) => {
  const { products, formatPrice } = useCatalog();
  const [kvp, setKvp] = useState<number>(125);
  const [expandedSlug, setExpandedSlug] = useState<SectorSlug>('clinicas');
  const [activeRadarIdx, setActiveRadarIdx] = useState<number>(0);
  const [selectedRole, setSelectedRole] = useState<'clinico' | 'obra' | 'compras'>(
    'clinico'
  );
  const radarChapterRefs = useRef<(HTMLDivElement | null)[]>([]);

  const activeBand = useMemo(() => {
    return ENERGY_BANDS.reduce((best, curr) =>
      Math.abs(curr.kvp - kvp) < Math.abs(best.kvp - kvp) ? curr : best
    );
  }, [kvp]);

  // Count & starting price per sector from live catalog
  const sectorStats = useMemo(() => {
    const map = new Map<
      SectorSlug,
      { count: number; minPrice: number; minUsd?: number }
    >();
    for (const sec of INDUSTRY_SECTORS) {
      const matching = products.filter((p) => p.sectors.includes(sec.slug));
      let minProd = matching[0];
      for (const item of matching) {
        if (item.basePrice > 0 && (!minProd || item.basePrice < minProd.basePrice)) {
          minProd = item;
        }
      }
      map.set(sec.slug, {
        count: matching.length,
        minPrice: minProd?.basePrice ?? 1500,
        minUsd: minProd?.priceUsd
      });
    }
    return map;
  }, [products]);

  useEffect(() => {
    const onScroll = () => {
      const center = window.innerHeight * 0.48;
      let bestIdx = 0;
      let bestDist = Infinity;
      radarChapterRefs.current.forEach((el, idx) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const mid = r.top + r.height * 0.5;
        const d = Math.abs(mid - center);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = idx;
        }
      });
      setActiveRadarIdx(bestIdx);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const activeRadar = RADAR_PROFILES[activeRadarIdx] || RADAR_PROFILES[0];

  // Build SVG polygon points for the 5-axis polar radar
  const radarPolygonPoints = useMemo(() => {
    const cx = 220;
    const cy = 220;
    const maxR = 148;
    return activeRadar.axes
      .map((val, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
        const r = maxR * val;
        return `${(cx + Math.cos(angle) * r).toFixed(1)},${(
          cy +
          Math.sin(angle) * r
        ).toFixed(1)}`;
      })
      .join(' ');
  }, [activeRadar]);

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117]">
      {/* =====================================================================
          SECTION 01: KINETIC 50–150 kVp RADIATION SPECTRUM RULER HERO
      ===================================================================== */}
      <section className="pt-14 pb-24 lg:pt-20 lg:pb-28 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-12">
            <div className="max-w-3xl">
              <div className="flex items-center gap-3 mb-4">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF]" />
                <span className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#0D1117]/45">
                  ATLAS DE DOSIMETRÍA APLICADA · 5 INDUSTRIAS
                </span>
              </div>

              <h1
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-4xl sm:text-7xl lg:text-[76px] leading-[0.93] tracking-[-0.035em] text-[#0D1117]"
              >
                <span className="font-extralight block text-[#0D1117]/55">
                  Cada energía exige
                </span>
                <span className="font-extrabold block mt-1">
                  su propia arquitectura.
                </span>
              </h1>
            </div>

            <p className="text-sm sm:text-base text-[#0D1117]/60 max-w-sm font-light leading-relaxed">
              Desliza el espectro de energía (`50 a 150 kVp`) para explorar cómo adaptamos el espesor de plomo, la óptica PbO y la ergonomía a cada industria médica.
            </p>
          </div>

          {/* Interactive kVp Spectrum Instrument */}
          <div className="rounded-[32px] bg-white border border-[#0D1117]/[0.08] p-6 sm:p-10 space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-baseline gap-4">
                <span
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-4xl sm:text-5xl font-extrabold text-[#0D1117] tabular-nums"
                >
                  {kvp} <span className="text-lg font-light text-[#0D1117]/45">kVp</span>
                </span>
                <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#0052FF] font-semibold">
                  → {activeBand.modality}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onNavigate('industria-detalle', { industrySlug: activeBand.slug })
                }
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.16em] transition-all"
              >
                <span>Entrar a {activeBand.label}</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 60fps Wave Attenuation Stage */}
            <div className="relative h-44 sm:h-52 rounded-2xl bg-[#F7F7F4] overflow-hidden px-4">
              <SpectrumWaveCanvas kvp={kvp} />
              <div className="pointer-events-none absolute top-3.5 left-4 font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.18em] text-[#0D1117]/40">
                HAZ INCIDENTE ({kvp} KVP)
              </div>
              <div className="pointer-events-none absolute top-3.5 right-4 font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.18em] text-emerald-700 font-semibold">
                <span className="sm:hidden">0.00 µSv/h</span>
                <span className="hidden sm:inline">ZONA SEGURA OPERADOR · 0.00 µSv/h</span>
              </div>
              <div className="pointer-events-none absolute bottom-3.5 inset-x-4 font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#0D1117]/55 truncate">
                BARRERA RECOMENDADA: {activeBand.pbRequired}
              </div>
            </div>

            {/* Precision Ruler Scrubber + 5 Band Snap Buttons */}
            <div className="space-y-4">
              <input
                type="range"
                min={55}
                max={150}
                step={1}
                value={kvp}
                onChange={(e) => setKvp(Number(e.target.value))}
                aria-label="Ajustar energía kVp"
                className="w-full accent-[#0052FF] cursor-pointer h-1.5 bg-[#0D1117]/10 rounded-lg"
              />

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {ENERGY_BANDS.map((band) => {
                  const isCurrent = activeBand.slug === band.slug;
                  return (
                    <button
                      key={band.slug}
                      type="button"
                      onClick={() => setKvp(band.kvp)}
                      className={`p-3 rounded-2xl text-left transition-all border ${
                        isCurrent
                          ? 'bg-[#0D1117] text-white border-[#0D1117]'
                          : 'bg-[#F7F7F4]/70 hover:bg-[#F7F7F4] text-[#0D1117] border-transparent'
                      }`}
                    >
                      <span
                        className={`font-mono text-[10px] block ${
                          isCurrent ? 'text-[#60A5FA]' : 'text-[#0D1117]/40'
                        }`}
                      >
                        {band.kvp} kVp
                      </span>
                      <span
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                        className="font-bold text-xs sm:text-sm block mt-0.5 truncate"
                      >
                        {band.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 02: EXPANDING 5-PANEL VERTICAL ARCHITECTURAL MONOGRAPHS
      ===================================================================== */}
      <section className="py-24 lg:py-32 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/40 block mb-3">
                02 — DIRECTORIO INTERACTIVO DE ESPECIALIDADES
              </span>
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-4xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
              >
                <span className="font-extralight text-[#0D1117]/55">Cinco entornos, </span>
                <span className="font-extrabold">cinco ingenierías.</span>
              </h2>
            </div>
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#0D1117]/40">
              Selecciona una columna para expandir
            </span>
          </div>

          <div className="flex flex-col lg:flex-row gap-3 lg:h-[540px]">
            {INDUSTRY_SECTORS.map((sec) => {
              const isExpanded = expandedSlug === sec.slug;
              const stats = sectorStats.get(sec.slug);
              return (
                <div
                  key={sec.slug}
                  onMouseEnter={() => setExpandedSlug(sec.slug)}
                  onClick={() => setExpandedSlug(sec.slug)}
                  style={{
                    flex: isExpanded ? '3.3 1 0%' : '0.85 1 0%'
                  }}
                  className={`relative rounded-[28px] overflow-hidden border transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer p-6 sm:p-8 flex flex-col justify-between ${
                    isExpanded
                      ? 'bg-white border-[#0D1117]/15 shadow-[0_24px_60px_-25px_rgba(13,17,23,0.12)]'
                      : 'bg-white/60 hover:bg-white border-[#0D1117]/[0.07]'
                  }`}
                >
                  {/* Top Index Row */}
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-bold ${
                        isExpanded ? 'text-[#0052FF]' : 'text-[#0D1117]/40'
                      }`}
                    >
                      {sec.number}
                    </span>
                    {isExpanded && (
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D1117]/45">
                        {stats?.count ?? 0} soluciones en stock
                      </span>
                    )}
                  </div>

                  {/* Collapsed Vertical Title on Desktop */}
                  {!isExpanded ? (
                    <div className="py-6 lg:py-0 lg:my-auto flex lg:flex-col items-center justify-between lg:justify-center gap-4">
                      <h3
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                        className="text-xl font-extrabold text-[#0D1117] lg:[writing-mode:vertical-rl] lg:rotate-180 tracking-tight"
                      >
                        {sec.shortTitle}
                      </h3>
                      <span className="font-mono text-[10px] text-[#0D1117]/40">
                        {sec.metricValue}
                      </span>
                    </div>
                  ) : (
                    /* Expanded Content */
                    <div className="my-auto py-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                      <div className="md:col-span-7 space-y-4">
                        <div>
                          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0052FF] block mb-1">
                            {sec.typicalSpec}
                          </span>
                          <h3
                            style={{ fontFamily: "'Outfit', sans-serif" }}
                            className="text-3xl sm:text-4xl tracking-[-0.03em] text-[#0D1117] leading-[1.02]"
                          >
                            <span className="font-extralight text-[#0D1117]/60">
                              {sec.thinTitle}{' '}
                            </span>
                            <span className="font-extrabold">{sec.boldTitle}</span>
                          </h3>
                        </div>

                        <p className="text-sm text-[#0D1117]/65 font-light leading-relaxed">
                          {sec.description}
                        </p>

                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {sec.recommendedItems.map((item) => (
                            <span
                              key={item}
                              className="px-3 py-1 rounded-full bg-[#F7F7F4] font-mono text-[10px] text-[#0D1117]/70"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="md:col-span-5 flex items-center justify-center">
                        <img
                          src={sec.image}
                          alt={sec.title}
                          className="max-h-48 sm:max-h-56 object-contain drop-shadow-[0_22px_32px_rgba(13,17,23,0.16)]"
                        />
                      </div>
                    </div>
                  )}

                  {/* Bottom Bar inside Expanded Panel */}
                  {isExpanded ? (
                    <div className="pt-4 border-t border-[#0D1117]/[0.08] flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/40 block">
                          Insumos desde
                        </span>
                        <span
                          style={{ fontFamily: "'Outfit', sans-serif" }}
                          className="text-lg font-extrabold text-[#0D1117] tabular-nums"
                        >
                          {formatPrice(stats?.minPrice ?? 1500, {
                            priceUsd: stats?.minUsd,
                            decimals: 0
                          })}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigate('industria-detalle', { industrySlug: sec.slug });
                        }}
                        className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-[11px] uppercase tracking-[0.16em] transition-colors"
                      >
                        <span>Abrir Landing {sec.shortTitle}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="hidden lg:flex justify-center">
                      <ArrowUpRight className="w-4 h-4 text-[#0D1117]/30" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 03: STICKY-SCROLL POLAR RADAR ATTENUATION BLUEPRINT
      ===================================================================== */}
      <section className="py-16 sm:py-24 lg:py-32 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-4 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            {/* Left Sticky Polar Radar Stage */}
            <div className="lg:col-span-6 lg:sticky lg:top-24">
              <div className="rounded-[24px] sm:rounded-[32px] bg-white border border-[#0D1117]/[0.08] p-5 sm:p-10">
                <div className="flex items-center justify-between pb-6 border-b border-[#0D1117]/[0.06]">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D1117]/40 block">
                      PERFIL PARAMÉTRICO · CAPÍTULO {activeRadar.index}/05
                    </span>
                    <span
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-xl font-extrabold text-[#0D1117]"
                    >
                      {activeRadar.titleLight} {activeRadar.titleBold}
                    </span>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#0052FF]/10 text-[#0052FF] font-mono text-[10px] font-semibold">
                    NOM-229
                  </span>
                </div>

                {/* 5-Axis Polar Radar SVG */}
                <div className="py-4 flex items-center justify-center">
                  <svg viewBox="0 0 440 440" className="w-full max-w-[390px] h-auto">
                    {[0.25, 0.5, 0.75, 1].map((ring) => {
                      const pts = [0, 1, 2, 3, 4]
                        .map((i) => {
                          const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                          const r = 148 * ring;
                          return `${220 + Math.cos(ang) * r},${220 + Math.sin(ang) * r}`;
                        })
                        .join(' ');
                      return (
                        <polygon
                          key={ring}
                          points={pts}
                          fill="none"
                          stroke="#0D1117"
                          strokeOpacity={ring === 1 ? 0.14 : 0.06}
                          strokeWidth="1"
                        />
                      );
                    })}

                    {/* Axis Spokes & Labels */}
                    {RADAR_LABELS.map((lbl, i) => {
                      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
                      const x2 = 220 + Math.cos(ang) * 148;
                      const y2 = 220 + Math.sin(ang) * 148;
                      const lx = 220 + Math.cos(ang) * 182;
                      const ly = 220 + Math.sin(ang) * 176;
                      return (
                        <g key={lbl}>
                          <line
                            x1={220}
                            y1={220}
                            x2={x2}
                            y2={y2}
                            stroke="#0D1117"
                            strokeOpacity="0.08"
                            strokeWidth="1"
                          />
                          <text
                            x={lx}
                            y={ly}
                            textAnchor="middle"
                            dominantBaseline="middle"
                            className="fill-[#0D1117]/55 font-mono text-[10px]"
                          >
                            {lbl}
                          </text>
                        </g>
                      );
                    })}

                    {/* Morphing Active Industry Polygon */}
                    <motion.polygon
                      animate={{ points: radarPolygonPoints }}
                      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                      fill="rgba(0, 82, 255, 0.14)"
                      stroke="#0052FF"
                      strokeWidth="2"
                    />
                  </svg>
                </div>

                <div className="pt-4 border-t border-[#0D1117]/[0.06] flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#0D1117]/55">
                  <span>{activeRadar.keySpec}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('industria-detalle', {
                        industrySlug: activeRadar.slug
                      })
                    }
                    className="text-[#0052FF] font-semibold hover:underline"
                  >
                    Ver detalle →
                  </button>
                </div>
              </div>
            </div>

            {/* Right Scrolling Chapters */}
            <div className="lg:col-span-6 space-y-12 lg:space-y-24 lg:py-14">
              {RADAR_PROFILES.map((prof, idx) => {
                const isActive = idx === activeRadarIdx;
                return (
                  <div
                    key={prof.slug}
                    ref={(el) => {
                      radarChapterRefs.current[idx] = el;
                    }}
                    className={`transition-opacity duration-500 space-y-5 pb-10 border-b border-[#0D1117]/[0.08] ${
                      isActive ? 'opacity-100' : 'opacity-100 lg:opacity-35'
                    }`}
                  >
                    <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0052FF]">
                      {prof.index} — {prof.eyebrow}
                    </div>

                    <h3
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-3xl sm:text-5xl tracking-[-0.03em] text-[#0D1117] leading-[0.98]"
                    >
                      <span className="font-extralight text-[#0D1117]/55">
                        {prof.titleLight}{' '}
                      </span>
                      <span className="font-extrabold">{prof.titleBold}</span>
                    </h3>

                    <p className="text-sm sm:text-base text-[#0D1117]/65 font-light leading-relaxed max-w-lg">
                      {prof.summary}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate('industria-detalle', { industrySlug: prof.slug })
                        }
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-[11px] uppercase tracking-[0.16em] transition-colors"
                      >
                        <span>Ir a la Industria</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onNavigate('tienda', { sector: prof.slug })}
                        className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#0D1117]/60 hover:text-[#0052FF]"
                      >
                        Filtrar en Tienda →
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
          SECTION 04: MINIMALIST 3-ROLE NORMATIVE ROUTER
      ===================================================================== */}
      <section className="py-24 lg:py-28">
        <div className="max-w-[1160px] mx-auto px-6 sm:px-10">
          <div className="text-center max-w-2xl mx-auto mb-12 space-y-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#0D1117]/40 block">
              04 — ENRUTADOR TÉCNICO DIRECTO
            </span>
            <h2
              style={{ fontFamily: "'Outfit', sans-serif" }}
              className="text-3xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
            >
              <span className="font-extralight text-[#0D1117]/55">¿Desde qué frente </span>
              <span className="font-extrabold">equipas tu proyecto?</span>
            </h2>
          </div>

          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {(
              [
                { id: 'clinico', label: '01 · Médico / Radiólogo / Dentista', icon: ShieldCheck },
                { id: 'obra', label: '02 · Arquitecto / Residente de Obra', icon: Layers },
                { id: 'compras', label: '03 · Compras / Abasto de Laboratorio', icon: Compass }
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = selectedRole === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedRole(tab.id)}
                  className={`inline-flex items-center gap-2 px-5 py-3 rounded-full font-mono text-xs transition-all ${
                    active
                      ? 'bg-[#0D1117] text-white font-semibold'
                      : 'bg-white text-[#0D1117]/65 hover:text-[#0D1117]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-[28px] bg-white border border-[#0D1117]/[0.08] p-8 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
            {selectedRole === 'clinico' && (
              <>
                <div className="space-y-2 max-w-xl">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0052FF]">
                    PROTECCIÓN PERSONAL &amp; CONSULTORIO
                  </div>
                  <h3
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-2xl font-extrabold text-[#0D1117]"
                  >
                    Mandiles ergonómicos, gafas 0.75 mm Pb y kits listos para usar hoy.
                  </h3>
                  <p className="text-sm text-[#0D1117]/60 font-light">
                    Explora la guía anatómica para Odontología, Clínicas o Veterinarias con compra inmediata en línea y facturación CFDI 4.0.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('industria-detalle', { industrySlug: 'dentistas' })
                    }
                    className="px-5 py-3 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.14em] transition-colors"
                  >
                    Dentistas →
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('industria-detalle', { industrySlug: 'clinicas' })
                    }
                    className="px-5 py-3 rounded-full bg-[#F7F7F4] hover:bg-[#0D1117] hover:text-white text-[#0D1117] font-mono text-xs uppercase tracking-[0.14em] transition-colors"
                  >
                    Clínicas →
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('industria-detalle', { industrySlug: 'veterinarias' })
                    }
                    className="px-5 py-3 rounded-full bg-[#F7F7F4] hover:bg-[#0D1117] hover:text-white text-[#0D1117] font-mono text-xs uppercase tracking-[0.14em] transition-colors"
                  >
                    Veterinarias →
                  </button>
                </div>
              </>
            )}

            {selectedRole === 'obra' && (
              <>
                <div className="space-y-2 max-w-xl">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0052FF]">
                    BLINDAJE ESTRUCTURAL NOM-229-SSA1
                  </div>
                  <h3
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-2xl font-extrabold text-[#0D1117]"
                  >
                    Cuantificación exacta de placas de plomo 99.9% y visores a medida.
                  </h3>
                  <p className="text-sm text-[#0D1117]/60 font-light">
                    Revisa los detalles constructivos de traslape anti-fugas o dimensiona tu búnker en nuestras calculadoras isométricas 3D.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('industria-detalle', { industrySlug: 'constructoras' })
                    }
                    className="px-5 py-3 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-2"
                  >
                    <span>Landing Constructoras</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('blindaje-personalizado')}
                    className="px-5 py-3 rounded-full bg-[#F7F7F4] hover:bg-[#0D1117] hover:text-white text-[#0D1117] font-mono text-xs uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-2"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Calculadora 3D</span>
                  </button>
                </div>
              </>
            )}

            {selectedRole === 'compras' && (
              <>
                <div className="space-y-2 max-w-xl">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0052FF]">
                    ABASTO CONTINUO &amp; LICITACIONES PRIVADAS
                  </div>
                  <h3
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-2xl font-extrabold text-[#0D1117]"
                  >
                    Reabastecimiento rápido de películas Fuji, chasis alemanes y geles.
                  </h3>
                  <p className="text-sm text-[#0D1117]/60 font-light">
                    Arma tu pedido recurrente en la matriz de laboratorios o solicita atención directa sin conmutadores.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate('industria-detalle', { industrySlug: 'laboratorios' })
                    }
                    className="px-5 py-3 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-2"
                  >
                    <span>Landing Laboratorios</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openWhatsAppWithQuote(
                        'Hola ARXEM, solicito lista de precios / cotización institucional para compras recurrentes.'
                      )
                    }
                    className="px-5 py-3 rounded-full bg-[#F7F7F4] hover:bg-[#0D1117] hover:text-white text-[#0D1117] font-mono text-xs uppercase tracking-[0.14em] transition-colors"
                  >
                    WhatsApp Institucional →
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
