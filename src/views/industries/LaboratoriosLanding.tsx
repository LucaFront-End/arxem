import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Minus, Plus, ShoppingBag } from 'lucide-react';
import type { CatalogProduct } from '../../data/catalogData';
import { useCatalog } from '../../context/CatalogContext';
import { getPrimaryProductImage } from '../../lib/productMedia';
import { IndustrySubnavBar, type IndustryLandingProps } from './types';

/**
 * 60fps Sensitometric Hurter & Driffield (H&D) Optical Density S-Curve +
 * 7.5 MHz Acoustic Impedance Oscilloscope for Diagnostic Laboratories.
 */
const SensitometryCanvas: React.FC<{ gamma: number }> = ({ gamma }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gammaRef = useRef(gamma);
  gammaRef.current = gamma;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;
    let smoothG = gammaRef.current;
    let lastNow = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      phase += dt * 2.2;
      smoothG += (gammaRef.current - smoothG) * 0.1;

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

        const padX = 44;
        const padY = 30;
        const plotW = W - padX * 2;
        const plotH = H - padY * 2;

        // Calibration Grid (Dmin 0.18 -> Dmax 3.20 OD)
        ctx.strokeStyle = 'rgba(13, 17, 23, 0.06)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 4; i++) {
          const gy = padY + (plotH * i) / 4;
          ctx.beginPath();
          ctx.moveTo(padX, gy);
          ctx.lineTo(W - padX, gy);
          ctx.stroke();
        }

        // Acoustic Harmonic Carrier Wave in Background
        ctx.beginPath();
        for (let x = padX; x <= W - padX; x += 3) {
          const nx = (x - padX) / plotW;
          const y =
            padY +
            plotH * 0.55 +
            Math.sin(nx * 24 - phase) * 14 * Math.sin(nx * Math.PI);
          if (x === padX) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(13, 17, 23, 0.12)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // H&D Characteristic Logistic S-Curve
        ctx.beginPath();
        for (let x = padX; x <= W - padX; x += 2) {
          const nx = (x - padX) / plotW; // Log E 0..1
          const sig = 1 / (1 + Math.exp(-smoothG * 3.2 * (nx - 0.5)));
          const y = padY + plotH * (0.92 - sig * 0.82);
          if (x === padX) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = '#0052FF';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Animated Operating Point Marker along Linear Diagnostic Region
        const opNx = 0.35 + ((Math.sin(phase * 0.6) + 1) * 0.5) * 0.3;
        const opSig = 1 / (1 + Math.exp(-smoothG * 3.2 * (opNx - 0.5)));
        const opX = padX + opNx * plotW;
        const opY = padY + plotH * (0.92 - opSig * 0.82);

        ctx.fillStyle = '#0D1117';
        ctx.beginPath();
        ctx.arc(opX, opY, 5, 0, Math.PI * 2);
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

export const LaboratoriosLanding: React.FC<IndustryLandingProps> = ({
  onNavigate,
  onSelectProduct,
  onAddToCart
}) => {
  const { products, formatPrice } = useCatalog();
  const [gamma, setGamma] = useState<number>(2.8);
  const [chainIdx, setChainIdx] = useState<number>(0);
  const chainRefs = useRef<(HTMLDivElement | null)[]>([]);

  const labCatalog = useMemo(() => {
    return products
      .filter(
        (p) =>
          p.sectors.includes('laboratorios') ||
          p.masterCategory === 'Rayos X y Radiología' ||
          p.masterCategory === 'Insumos Médicos'
      )
      .slice(0, 8);
  }, [products]);

  // Multi-select replenishment state: { [productId]: { checked, qty, varIdx } }
  const [restockMap, setRestockMap] = useState<
    Record<string, { checked: boolean; qty: number; varIdx: number }>
  >({});
  const [batchAdded, setBatchAdded] = useState(false);

  useEffect(() => {
    setRestockMap((prev) => {
      if (Object.keys(prev).length > 0 || labCatalog.length === 0) return prev;
      const init: Record<
        string,
        { checked: boolean; qty: number; varIdx: number }
      > = {};
      labCatalog.forEach((p, idx) => {
        init[p.id] = { checked: idx < 3, qty: 2, varIdx: 0 };
      });
      return init;
    });
  }, [labCatalog]);

  useEffect(() => {
    const onScroll = () => {
      const center = window.innerHeight * 0.48;
      let best = 0;
      let minDist = Infinity;
      chainRefs.current.forEach((el, idx) => {
        if (!el) return;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height * 0.5 - center);
        if (d < minDist) {
          minDist = d;
          best = idx;
        }
      });
      setChainIdx(best);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const chainSteps = [
    {
      num: '01',
      code: 'CAPTURA FOTÓNICA · CHASIS ALEMÁN VEL. 600',
      titleLight: 'Contacto uniforme',
      titleBold: 'pantalla–película.',
      text: 'Chasis de manufactura alemana con pantalla intensificadora emisora en verde velocidad 600 y ventana identificadora integrada para trazabilidad del paciente.'
    },
    {
      num: '02',
      code: 'EMULSIÓN DIAGNÓSTICA · FUJI HR-U & DI-HT',
      titleLight: ' Latitud tonal',
      titleBold: 'sin velo de base.',
      text: 'Disponibilidad continua en formatos 8"×10", 10"×12", 14"×14", 14"×17" y 15×30 cm tanto en película ortocromática verde como térmica seca.'
    },
    {
      num: '03',
      code: 'PROCESAMIENTO QUÍMICO · 19 L Y 38 L',
      titleLight: 'Estabilidad térmica',
      titleBold: 'en cuarto oscuro.',
      text: 'Kits de revelador y fijador formulados para procesadoras automáticas y manuales que mantienen el contraste Dmax 3.20 OD durante todo el ciclo.'
    },
    {
      num: '04',
      code: 'ULTRASONIDO & HISTEROSALPINGOGRAFÍA',
      titleLight: 'Instrumental alemán',
      titleBold: 'y conducción 1.54 MRayl.',
      text: 'Cánulas tipo Jarcho en acero inoxidable quirúrgico, catéteres con balón libre de látex y geles conductivos de alta viscosidad que no oxidan el transductor.'
    }
  ];

  const selectedRestockLines = useMemo(() => {
    const lines: Array<{
      product: CatalogProduct;
      variantLabel?: string;
      unitPrice: number;
      unitUsd?: number;
      qty: number;
    }> = [];

    for (const prod of labCatalog) {
      const cfg = restockMap[prod.id];
      if (!cfg?.checked) continue;
      const hasV = prod.variants.length > 0;
      const v = hasV ? prod.variants[cfg.varIdx] || prod.variants[0] : null;
      lines.push({
        product: prod,
        variantLabel: v?.label,
        unitPrice: v ? v.price : prod.basePrice,
        unitUsd: v?.priceUsd ?? (!hasV ? prod.priceUsd : undefined),
        qty: cfg.qty
      });
    }
    return lines;
  }, [labCatalog, restockMap]);

  const restockTotalMxn = selectedRestockLines.reduce(
    (sum, l) => sum + l.unitPrice * l.qty,
    0
  );

  const handleAddRestockBatch = () => {
    if (selectedRestockLines.length === 0) return;
    selectedRestockLines.forEach((l) => {
      onAddToCart(l.product, l.variantLabel, l.unitPrice, l.qty);
    });
    setBatchAdded(true);
    window.setTimeout(() => setBatchAdded(false), 1600);
  };

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117]">
      <IndustrySubnavBar activeSlug="laboratorios" onNavigate={onNavigate} />

      {/* =====================================================================
          SECTION L1: H&D SENSITOMETRIC CONTRAST & ACOUSTIC OSCILLOSCOPE HERO
      ===================================================================== */}
      <section className="pt-12 pb-24 lg:pt-16 lg:pb-28 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            <div className="lg:col-span-5 space-y-7">
              <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0052FF] font-semibold">
                05 // GABINETES DE IMAGENOLOGÍA &amp; LABORATORIOS
              </div>

              <h1
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-5xl sm:text-6xl lg:text-[66px] leading-[0.93] tracking-[-0.035em] text-[#0D1117]"
              >
                <span className="font-extralight block text-[#0D1117]/55">
                  Contraste puro.
                </span>
                <span className="font-extrabold block mt-1">
                  Abasto sin pausas.
                </span>
              </h1>

              <p className="text-base text-[#0D1117]/60 font-light leading-relaxed">
                Un gabinete de diagnóstico no puede detener estudios por falta de película, química o consumibles. Garantizamos stock fresco ISO 13485 con envío inmediato.
              </p>

              {/* Gamma Contrast Scrubber */}
              <div className="p-5 rounded-3xl bg-white border border-[#0D1117]/[0.08] space-y-3">
                <div className="flex items-center justify-between font-mono text-xs">
                  <span className="text-[#0D1117]/50 uppercase text-[10px] tracking-[0.16em]">
                    Gradiente Sensitométrico (Gamma)
                  </span>
                  <strong className="text-[#0052FF]">
                    γ = {gamma.toFixed(1)} · Dmax 3.20 OD
                  </strong>
                </div>
                <input
                  type="range"
                  min={1.8}
                  max={3.8}
                  step={0.1}
                  value={gamma}
                  onChange={(e) => setGamma(Number(e.target.value))}
                  className="w-full accent-[#0052FF] cursor-pointer h-1 bg-[#0D1117]/15 rounded-lg"
                />
              </div>

              <a
                href="#abasto-rapido"
                className="inline-flex items-center gap-2 px-7 py-4 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.16em] transition-colors"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Abrir Hoja de Reabastecimiento</span>
              </a>
            </div>

            {/* Right H&D Curve Canvas */}
            <div className="lg:col-span-7">
              <div className="relative aspect-[16/10] rounded-[32px] bg-white border border-[#0D1117]/[0.08] overflow-hidden">
                <div className="pointer-events-none absolute top-5 left-6 font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D1117]/45">
                  CURVA CARACTERÍSTICA H&amp;D (LOG E → DENSIDAD ÓPTICA)
                </div>
                <div className="pointer-events-none absolute top-5 right-6 font-mono text-[10px] uppercase tracking-[0.18em] text-[#0052FF] font-semibold">
                  FUJI HR-U + PANTALLA 600
                </div>

                <SensitometryCanvas gamma={gamma} />

                <div className="pointer-events-none absolute bottom-4 inset-x-6 flex justify-between font-mono text-[10px] text-[#0D1117]/40">
                  <span>Dmin Base+Velo: 0.18 OD</span>
                  <span>Impedancia Gel US: 1.54 MRayl</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION L2: STICKY-SCROLL 4-STAGE DIAGNOSTIC OPTICAL CHAIN
      ===================================================================== */}
      <section className="py-24 lg:py-32 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Left Sticky 4-Node Optical Chain */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <div className="rounded-[32px] bg-white border border-[#0D1117]/[0.08] p-8 space-y-4">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D1117]/40 block pb-3 border-b border-[#0D1117]/[0.06]">
                  CADENA DE CALIDAD DIAGNÓSTICA
                </span>

                <div className="space-y-3 py-2">
                  {[
                    '01 · Chasis Alemán Vel. 600',
                    '02 · Película Verde & Térmica Fuji',
                    '03 · Química Reveladora / Fijadora',
                    '04 · Cánulas HSG & Gel Acústico'
                  ].map((node, i) => {
                    const active = i === chainIdx;
                    return (
                      <motion.div
                        key={node}
                        animate={{
                          x: active ? 8 : 0
                        }}
                        className={`p-4 rounded-2xl border font-mono text-xs flex items-center justify-between transition-colors ${
                          active
                            ? 'bg-[#0D1117] text-white border-[#0D1117] font-bold'
                            : 'bg-[#F7F7F4]/60 text-[#0D1117]/55 border-transparent'
                        }`}
                      >
                        <span>{node}</span>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            active ? 'bg-[#60A5FA]' : 'bg-[#0D1117]/20'
                          }`}
                        />
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right Scrolling Chain Chapters */}
            <div className="lg:col-span-7 space-y-24 lg:py-10">
              {chainSteps.map((step, idx) => (
                <div
                  key={step.num}
                  ref={(el) => {
                    chainRefs.current[idx] = el;
                  }}
                  className={`space-y-4 pb-10 border-b border-[#0D1117]/[0.08] transition-opacity duration-500 ${
                    idx === chainIdx ? 'opacity-100' : 'opacity-35'
                  }`}
                >
                  <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0052FF] block">
                    {step.num} — {step.code}
                  </span>
                  <h2
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-3xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
                  >
                    <span className="font-extralight text-[#0D1117]/55">
                      {step.titleLight}{' '}
                    </span>
                    <span className="font-extrabold">{step.titleBold}</span>
                  </h2>
                  <p className="text-sm sm:text-base text-[#0D1117]/65 font-light leading-relaxed max-w-xl">
                    {step.text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION L3: MULTI-SELECT LABORATORY REPLENISHMENT SHEET
      ===================================================================== */}
      <section id="abasto-rapido" className="py-24 lg:py-32">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/40 block mb-3">
                03 — ORDEN RÁPIDA DE CONSUMIBLES
              </span>
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-4xl sm:text-5xl tracking-[-0.03em] text-[#0D1117]"
              >
                <span className="font-extralight text-[#0D1117]/55">Hoja de reabasto </span>
                <span className="font-extrabold">para laboratorio.</span>
              </h2>
            </div>
            <span className="font-mono text-xs text-[#0D1117]/50">
              Marca múltiples insumos y agrégalos juntos al checkout
            </span>
          </div>

          <div className="rounded-[32px] bg-white border border-[#0D1117]/[0.08] divide-y divide-[#0D1117]/[0.06] overflow-hidden">
            {labCatalog.map((prod) => {
              const cfg = restockMap[prod.id] || {
                checked: false,
                qty: 1,
                varIdx: 0
              };
              const hasV = prod.variants.length > 0;
              const activeV = hasV
                ? prod.variants[cfg.varIdx] || prod.variants[0]
                : null;
              const unitPrice = activeV ? activeV.price : prod.basePrice;
              const unitUsd =
                activeV?.priceUsd ?? (!hasV ? prod.priceUsd : undefined);

              return (
                <div
                  key={prod.id}
                  className={`p-5 sm:px-7 grid grid-cols-12 items-center gap-4 transition-colors ${
                    cfg.checked ? 'bg-[#0052FF]/[0.03]' : ''
                  }`}
                >
                  <div className="col-span-12 md:col-span-5 flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() =>
                        setRestockMap((prev) => ({
                          ...prev,
                          [prod.id]: { ...cfg, checked: !cfg.checked }
                        }))
                      }
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        cfg.checked
                          ? 'bg-[#0052FF] text-white'
                          : 'border border-[#0D1117]/25 bg-white'
                      }`}
                    >
                      {cfg.checked && <Check className="w-3.5 h-3.5" />}
                    </button>

                    <img
                      src={getPrimaryProductImage(prod.media)}
                      alt={prod.name}
                      onClick={() => onSelectProduct(prod)}
                      className="w-12 h-12 rounded-xl object-contain bg-[#F7F7F4] p-1 cursor-pointer shrink-0"
                    />

                    <div
                      onClick={() => onSelectProduct(prod)}
                      className="min-w-0 cursor-pointer"
                    >
                      <h4
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                        className="font-bold text-sm text-[#0D1117] hover:text-[#0052FF] truncate"
                      >
                        {prod.name}
                      </h4>
                      <span className="font-mono text-[10px] text-[#0D1117]/45">
                        {prod.subcategory}
                      </span>
                    </div>
                  </div>

                  <div className="col-span-7 md:col-span-4 flex flex-wrap gap-1">
                    {hasV ? (
                      prod.variants.slice(0, 4).map((v, vIdx) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() =>
                            setRestockMap((prev) => ({
                              ...prev,
                              [prod.id]: { ...cfg, checked: true, varIdx: vIdx }
                            }))
                          }
                          className={`px-2.5 py-1 rounded-full font-mono text-[10px] transition-colors ${
                            vIdx === cfg.varIdx
                              ? 'bg-[#0D1117] text-white font-semibold'
                              : 'bg-[#F7F7F4] text-[#0D1117]/60'
                          }`}
                        >
                          {v.label}
                        </button>
                      ))
                    ) : (
                      <span className="font-mono text-[10px] text-[#0D1117]/35">
                        Presentación estándar
                      </span>
                    )}
                  </div>

                  <div className="col-span-5 md:col-span-3 flex items-center justify-end gap-3">
                    <div className="inline-flex items-center rounded-full bg-[#F7F7F4] px-1.5 py-1">
                      <button
                        type="button"
                        onClick={() =>
                          setRestockMap((prev) => ({
                            ...prev,
                            [prod.id]: {
                              ...cfg,
                              qty: Math.max(1, cfg.qty - 1)
                            }
                          }))
                        }
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#0D1117]/60"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center font-mono text-xs font-bold">
                        {cfg.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setRestockMap((prev) => ({
                            ...prev,
                            [prod.id]: {
                              ...cfg,
                              checked: true,
                              qty: cfg.qty + 1
                            }
                          }))
                        }
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[#0D1117]/60"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <span className="font-mono font-extrabold text-sm text-[#0D1117] tabular-nums min-w-[84px] text-right">
                      {formatPrice(unitPrice * cfg.qty, {
                        priceUsd: unitUsd ? unitUsd * cfg.qty : undefined,
                        decimals: 0
                      })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sticky / Bottom Batch Total Bar */}
          <div className="rounded-[28px] bg-[#0D1117] text-white p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/50 block">
                ORDEN DE REABASTO ({selectedRestockLines.length} LÍNEAS ACTIVAS)
              </span>
              <div
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-3xl sm:text-4xl font-extrabold mt-1 tabular-nums"
              >
                {formatPrice(restockTotalMxn, { decimals: 2, showCode: true })}
              </div>
            </div>

            <button
              type="button"
              disabled={selectedRestockLines.length === 0}
              onClick={handleAddRestockBatch}
              className={`px-7 py-4 rounded-full font-mono text-xs uppercase tracking-[0.16em] transition-all inline-flex items-center gap-2 ${
                batchAdded
                  ? 'bg-emerald-500 text-white'
                  : 'bg-[#0052FF] hover:bg-white hover:text-[#0D1117] text-white disabled:opacity-40'
              }`}
            >
              {batchAdded ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Insumos Agregados al Carrito</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-4 h-4" />
                  <span>Cargar Orden al Carrito</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
