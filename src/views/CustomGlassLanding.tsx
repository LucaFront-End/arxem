import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Plus,
  Minus,
  ShoppingBag,
  SlidersHorizontal,
  ShieldCheck,
  Truck,
  FileCheck
} from 'lucide-react';
import { CatalogProduct, SectorSlug, StorePillar } from '../data/catalogData';
import { useCatalog } from '../context/CatalogContext';
import {
  saveQuoteToCMS,
  updateQuoteInCMS,
  openWhatsAppWithQuote
} from '../data/taxonomyData';
import { extractProductMeasure } from '../lib/productMeasure';
import { getPrimaryProductImage } from '../lib/productMedia';
import { syncArxemLeadAndQuote } from '../lib/wixVisitorSession';
import {
  sanitizeNameInput,
  sanitizeEmailInput,
  sanitizePhoneInput,
  sanitizeCityInput,
  validateLeadContact
} from '../lib/leadValidation';
import type { ActiveRoute } from '../components/Navbar';
import {
  formatLandingUbicacion,
  type DynamicLandingEntry
} from '../lib/landingService';
import { CityDynamicFaqSection } from '../components/CityDynamicFaqSection';

interface CustomGlassLandingProps {
  onSelectProduct: (product: CatalogProduct) => void;
  onAddToCart: (product: CatalogProduct, variantLabel?: string, price?: number) => void;
  onOpenCMSModal?: () => void;
  onNavigate?: (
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

interface GlassSpecOption {
  id: string;
  label: string;
  shortLabel: string;
  thicknessMm: 0.5 | 0.8 | 8 | 10 | 12;
  pbEquivalency: string;
  densityGcm3: number;
  pricePerSqMeterMXN: number;
  recommendedRooms: string[];
}

const GLASS_SPECS: GlassSpecOption[] = [
  {
    id: '0.5mm',
    label: '0.5 mm de espesor',
    shortLabel: '0.5 mm',
    thicknessMm: 0.5,
    pbEquivalency: '0.5 mm Pb',
    densityGcm3: 4.1,
    pricePerSqMeterMXN: 34500,
    recommendedRooms: ['Blindaje Ligero', 'Ventanillas Compactas', 'Odontología']
  },
  {
    id: '0.8mm',
    label: '0.8 mm de espesor',
    shortLabel: '0.8 mm',
    thicknessMm: 0.8,
    pbEquivalency: '0.8 mm Pb',
    densityGcm3: 4.15,
    pricePerSqMeterMXN: 41500,
    recommendedRooms: ['Periapical / Panorámico', 'Veterinaria', 'Laboratorio']
  },
  {
    id: '8mm',
    label: '8 mm de espesor',
    shortLabel: '8 mm',
    thicknessMm: 8,
    pbEquivalency: '1.7 – 1.92 mm Pb',
    densityGcm3: 4.2,
    pricePerSqMeterMXN: 51500,
    recommendedRooms: ['Dental / Periapical', 'Panorámico / CBCT', 'Mastografía', 'Veterinaria']
  },
  {
    id: '10mm',
    label: '10 mm de espesor',
    shortLabel: '10 mm',
    thicknessMm: 10,
    pbEquivalency: '2.0 – 2.40 mm Pb',
    densityGcm3: 4.35,
    pricePerSqMeterMXN: 69500,
    recommendedRooms: ['Rayos X Convencional', 'Fluoroscopía', 'Tomografía Axial (CT)']
  },
  {
    id: '12mm',
    label: '12 mm de espesor (Máxima Atenuación)',
    shortLabel: '12 mm',
    thicknessMm: 12,
    pbEquivalency: '2.5 – 2.90 mm Pb',
    densityGcm3: 4.4,
    pricePerSqMeterMXN: 73500,
    recommendedRooms: ['Tomografía Multicorte', 'Hemodinamia', 'Arco en C / Angiografía']
  }
];

const STANDARD_PRESETS = [
  { label: '8" × 10"', wCm: 20.32, hCm: 25.4 },
  { label: '12" × 16"', wCm: 30.48, hCm: 40.64 },
  { label: '18" × 24"', wCm: 45.72, hCm: 60.96 },
  { label: '24" × 36"', wCm: 60.96, hCm: 91.44 },
  { label: '32" × 40"', wCm: 81.28, hCm: 101.6 },
  { label: '36" × 48"', wCm: 91.44, hCm: 121.92 },
  { label: '36" × 72"', wCm: 91.44, hCm: 182.88 },
  { label: '60 × 110 cm', wCm: 60, hCm: 110 },
  { label: '110 × 120 cm', wCm: 110, hCm: 120 }
];

type Vec3 = { x: number; y: number; z: number };

interface PolyFace {
  verts: Vec3[];
  fill: string;
  stroke: string;
  strokeWidth?: number;
  alpha?: number;
  depthBias?: number;
}

type StageMode = 'auto' | 'exploded' | 'assembled';

/**
 * Interactive 60fps 3D Isometric Lead-Glass Assembly Visualizer.
 * Dynamically scales width, height, crystal thickness, and optical tint in real time.
 */
const IsometricGlassVisualizer: React.FC<{
  widthCm: number;
  heightCm: number;
  spec: GlassSpecOption;
  viewMode: StageMode;
}> = ({ widthCm, heightCm, spec, viewMode }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const labelWidthRef = useRef<HTMLDivElement | null>(null);
  const labelHeightRef = useRef<HTMLDivElement | null>(null);
  const mouseRef = useRef({ tx: 0, ty: 0, cx: 0, cy: 0 });

  const animRef = useRef({
    wNorm: widthCm / 100,
    hNorm: heightCm / 100,
    thickNorm: spec.thicknessMm / 10,
    explode: 0.45,
    simTime: 0,
    lastNow: performance.now()
  });

  const propsRef = useRef({ widthCm, heightCm, spec, viewMode });
  propsRef.current = { widthCm, heightCm, spec, viewMode };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    animRef.current.lastNow = performance.now();

    const makeBox = (
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      z0: number,
      z1: number,
      opts: {
        top: string;
        left: string;
        right: string;
        stroke: string;
        strokeWidth?: number;
        alpha?: number;
        depthBias?: number;
      }
    ): PolyFace[] => {
      const alpha = opts.alpha ?? 1;
      const bias = opts.depthBias ?? 0;
      const sw = opts.strokeWidth ?? 1;
      return [
        {
          verts: [
            { x: x0, y: y0, z: z0 },
            { x: x1, y: y0, z: z0 },
            { x: x1, y: y0, z: z1 },
            { x: x0, y: y0, z: z1 }
          ],
          fill: opts.left,
          stroke: opts.stroke,
          strokeWidth: sw,
          alpha: alpha * 0.75,
          depthBias: bias - 4
        },
        {
          verts: [
            { x: x0, y: y0, z: z0 },
            { x: x1, y: y0, z: z0 },
            { x: x1, y: y1, z: z0 },
            { x: x0, y: y1, z: z0 }
          ],
          fill: opts.left,
          stroke: opts.stroke,
          strokeWidth: sw,
          alpha: alpha * 0.9,
          depthBias: bias - 2
        },
        {
          verts: [
            { x: x0, y: y0, z: z0 },
            { x: x0, y: y0, z: z1 },
            { x: x0, y: y1, z: z1 },
            { x: x0, y: y1, z: z0 }
          ],
          fill: opts.right,
          stroke: opts.stroke,
          strokeWidth: sw,
          alpha: alpha * 0.9,
          depthBias: bias - 2
        },
        {
          verts: [
            { x: x1, y: y0, z: z0 },
            { x: x1, y: y0, z: z1 },
            { x: x1, y: y1, z: z1 },
            { x: x1, y: y1, z: z0 }
          ],
          fill: opts.right,
          stroke: opts.stroke,
          strokeWidth: sw,
          alpha,
          depthBias: bias
        },
        {
          verts: [
            { x: x0, y: y0, z: z1 },
            { x: x1, y: y0, z: z1 },
            { x: x1, y: y1, z: z1 },
            { x: x0, y: y1, z: z1 }
          ],
          fill: opts.left,
          stroke: opts.stroke,
          strokeWidth: sw,
          alpha,
          depthBias: bias
        },
        {
          verts: [
            { x: x0, y: y1, z: z0 },
            { x: x1, y: y1, z: z0 },
            { x: x1, y: y1, z: z1 },
            { x: x0, y: y1, z: z1 }
          ],
          fill: opts.top,
          stroke: opts.stroke,
          strokeWidth: sw,
          alpha,
          depthBias: bias + 2
        }
      ];
    };

    const makeHollowFrame = (
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      z0: number,
      z1: number,
      barW: number,
      opts: {
        top: string;
        left: string;
        right: string;
        stroke: string;
        strokeWidth?: number;
        alpha?: number;
        depthBias?: number;
      }
    ): PolyFace[] => [
      ...makeBox(x0, x1, y0, y0 + barW, z0, z1, opts),
      ...makeBox(x0, x1, y1 - barW, y1, z0, z1, opts),
      ...makeBox(x0, x1, y0 + barW, y1 - barW, z0, z0 + barW, opts),
      ...makeBox(x0, x1, y0 + barW, y1 - barW, z1 - barW, z1, opts)
    ];

    const render = (now: number) => {
      const st = animRef.current;
      const dt = Math.min(0.05, (now - st.lastNow) / 1000);
      st.lastNow = now;
      st.simTime += dt;
      const t = st.simTime;

      const { widthCm: wCm, heightCm: hCm, spec: curSpec, viewMode: vMode } = propsRef.current;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const W = rect.width;
      const H = rect.height;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, W, H);

      // Smoothly interpolate dimensions & explode factor
      const targetW = Math.max(0.32, Math.min(1.38, wCm / 95));
      const targetH = Math.max(0.32, Math.min(1.32, hCm / 95));
      const targetThick = curSpec.thicknessMm / 9;

      let targetExplode = 0;
      if (vMode === 'exploded') targetExplode = 1;
      else if (vMode === 'assembled') targetExplode = 0;
      else {
        const cyc = (Math.sin(t * 0.85 - 0.3) + 1) * 0.5;
        targetExplode = Math.max(0, Math.min(1, (cyc - 0.25) * 1.65));
      }

      st.wNorm += (targetW - st.wNorm) * 0.1;
      st.hNorm += (targetH - st.hNorm) * 0.1;
      st.thickNorm += (targetThick - st.thickNorm) * 0.1;
      st.explode += (targetExplode - st.explode) * 0.08;

      const m = mouseRef.current;
      m.cx += (m.tx - m.cx) * 0.08;
      m.cy += (m.ty - m.cy) * 0.08;

      const yaw = Math.PI / 4 + Math.sin(t * 0.38) * 0.03 + m.cx * 0.22;
      const pitch = 0.52 + Math.cos(t * 0.32) * 0.015 + m.cy * 0.12;
      const scale = Math.min(W, H) * 0.00275;
      const centerX = W * 0.5;
      const centerY = H * 0.52;

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);

      const project = (v: Vec3) => {
        const rx = v.x * cosY - v.z * sinY;
        const rz = v.x * sinY + v.z * cosY;
        const ry = v.y * cosP - rz * sinP;
        const depth = v.y * sinP + rz * cosP;
        return {
          sx: centerX + rx * scale,
          sy: centerY - ry * scale,
          depth
        };
      };

      // Subtle architectural floor grid
      const floorY = -76;
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(13, 17, 23, 0.05)';
      for (let g = -140; g <= 140; g += 28) {
        const p1 = project({ x: g, y: floorY, z: -140 });
        const p2 = project({ x: g, y: floorY, z: 140 });
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();

        const q1 = project({ x: -140, y: floorY, z: g });
        const q2 = project({ x: 140, y: floorY, z: g });
        ctx.beginPath();
        ctx.moveTo(q1.sx, q1.sy);
        ctx.lineTo(q2.sx, q2.sy);
        ctx.stroke();
      }

      const halfZ = 56 * st.wNorm; // Width along Z axis
      const halfY = 44 * st.hNorm; // Height along Y axis
      const glassHalfT = 6.5 * st.thickNorm;
      const spread = st.explode * 42;

      const faces: PolyFace[] = [];

      // Partition Wall Cutaway (Alabaster Concrete)
      const wallZ = Math.max(halfZ + 26, 98);
      const wallBot = Math.min(-halfY - 16, -54);
      faces.push(
        ...makeBox(-12, 12, floorY, -halfY, -wallZ, wallZ, {
          top: '#FFFFFF',
          left: '#E2E8F0',
          right: '#CBD5E1',
          stroke: '#94A3B8',
          depthBias: -26
        }),
        ...makeBox(-12, 12, -halfY, halfY + 14, -wallZ, -halfZ - 8, {
          top: '#FFFFFF',
          left: '#E2E8F0',
          right: '#CBD5E1',
          stroke: '#94A3B8',
          depthBias: -22
        }),
        ...makeBox(-12, 12, -halfY, 4, halfZ + 8, wallZ, {
          top: '#FFFFFF',
          left: '#E2E8F0',
          right: '#CBD5E1',
          stroke: '#94A3B8',
          depthBias: 16
        })
      );
      void wallBot;

      // Layer 1: Rear Telescopic Steel Subframe
      const f1X = -15 - spread * 1.05;
      faces.push(
        ...makeHollowFrame(f1X - 6, f1X, -halfY - 7, halfY + 7, -halfZ - 7, halfZ + 7, 7, {
          top: '#475569',
          left: '#1E293B',
          right: '#0F172A',
          stroke: '#0D1117',
          depthBias: -12
        })
      );

      // Layer 2: Perimeter Lead Gasket (Sello Emplomado)
      const f2X = -7 - spread * 0.48;
      faces.push(
        ...makeHollowFrame(f2X - 3.5, f2X, -halfY - 4, halfY + 4, -halfZ - 4, halfZ + 4, 4.5, {
          top: '#60A5FA',
          left: '#2563EB',
          right: '#1D4ED8',
          stroke: '#1E40AF',
          depthBias: -5
        })
      );

      // Layer 3: Lead-Silicate Optical Crystal (Tint shifts subtly by thickness)
      const crystalPalette =
        curSpec.thicknessMm === 12
          ? {
              top: 'rgba(56, 189, 248, 0.75)',
              left: 'rgba(14, 165, 233, 0.52)',
              right: 'rgba(2, 132, 199, 0.66)',
              stroke: '#0284C7'
            }
          : curSpec.thicknessMm === 10
          ? {
              top: 'rgba(99, 102, 241, 0.68)',
              left: 'rgba(79, 70, 229, 0.46)',
              right: 'rgba(67, 56, 202, 0.60)',
              stroke: '#4338CA'
            }
          : {
              top: 'rgba(96, 165, 250, 0.72)',
              left: 'rgba(37, 99, 235, 0.48)',
              right: 'rgba(0, 82, 255, 0.62)',
              stroke: '#2563EB'
            };

      faces.push(
        ...makeBox(-glassHalfT, glassHalfT, -halfY, halfY, -halfZ, halfZ, {
          ...crystalPalette,
          strokeWidth: 1.5,
          alpha: 0.92,
          depthBias: 4
        })
      );

      // Internal Warm Amber PbO Core Plane inside Crystal
      faces.push({
        verts: [
          { x: 0, y: -halfY + 3, z: -halfZ + 3 },
          { x: 0, y: halfY - 3, z: -halfZ + 3 },
          { x: 0, y: halfY - 3, z: halfZ - 3 },
          { x: 0, y: -halfY + 3, z: halfZ - 3 }
        ],
        fill: 'rgba(245, 158, 11, 0.25)',
        stroke: 'rgba(217, 119, 6, 0.55)',
        alpha: 0.85,
        depthBias: 6
      });

      // Specular Reflection Sweep across Glass
      const sweepSpan = Math.max(20, halfZ * 1.5);
      const specZ = ((t * 38) % (sweepSpan * 2)) - sweepSpan;
      if (specZ > -halfZ + 8 && specZ < halfZ - 8) {
        faces.push({
          verts: [
            { x: glassHalfT + 0.4, y: -halfY + 4, z: Math.max(-halfZ + 3, specZ - 9) },
            { x: glassHalfT + 0.4, y: halfY - 4, z: Math.min(halfZ - 3, specZ + 4) },
            { x: glassHalfT + 0.4, y: halfY - 4, z: Math.min(halfZ - 3, specZ + 13) },
            { x: glassHalfT + 0.4, y: -halfY + 4, z: Math.max(-halfZ + 3, specZ) }
          ],
          fill: 'rgba(255, 255, 255, 0.68)',
          stroke: 'transparent',
          alpha: 0.9,
          depthBias: 9
        });
      }

      // Layer 4: Front Brushed Inox 304 Retainer Frame
      const f4X = 13 + spread * 0.95;
      faces.push(
        ...makeHollowFrame(f4X, f4X + 6, -halfY - 7, halfY + 7, -halfZ - 7, halfZ + 7, 7, {
          top: '#FFFFFF',
          left: '#E2E8F0',
          right: '#CBD5E1',
          stroke: '#0D1117',
          depthBias: 18
        })
      );

      // Painter's Algorithm Depth Sort
      const projected = faces.map((f) => {
        const pts = f.verts.map(project);
        const avgDepth =
          pts.reduce((acc, p) => acc + p.depth, 0) / pts.length + (f.depthBias ?? 0);
        return { f, pts, avgDepth };
      });

      projected.sort((a, b) => a.avgDepth - b.avgDepth);

      for (const { f, pts } of projected) {
        ctx.save();
        ctx.globalAlpha = f.alpha ?? 1;
        ctx.beginPath();
        ctx.moveTo(pts[0].sx, pts[0].sy);
        for (let i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].sx, pts[i].sy);
        }
        ctx.closePath();
        ctx.fillStyle = f.fill;
        ctx.fill();
        if (f.stroke !== 'transparent') {
          ctx.lineWidth = f.strokeWidth ?? 1.1;
          ctx.strokeStyle = f.stroke;
          ctx.lineJoin = 'round';
          ctx.stroke();
        }
        ctx.restore();
      }

      // Live X-Ray Attenuation Beam (Red incident ray stopped at crystal -> clean blue optical sightline)
      const src = project({ x: -120, y: 6, z: 0 });
      const hit = project({ x: 0, y: 6, z: 0 });
      const out = project({ x: 120, y: 6, z: 0 });

      ctx.save();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(src.sx, src.sy);
      ctx.lineTo(hit.sx, hit.sy);
      ctx.stroke();

      const p = (t * 1.25) % 1;
      const px = src.sx + (hit.sx - src.sx) * p;
      const py = src.sy + (hit.sy - src.sy) * p;
      ctx.setLineDash([]);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(px, py, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#0052FF';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(hit.sx, hit.sy);
      ctx.lineTo(out.sx, out.sy);
      ctx.stroke();
      ctx.restore();

      // 3D Architectural Dimension Lines on the Crystal
      const dimTopLeft = project({ x: 0, y: halfY + 14, z: -halfZ });
      const dimTopRight = project({ x: 0, y: halfY + 14, z: halfZ });
      const dimTopMid = project({ x: 0, y: halfY + 18, z: 0 });

      ctx.save();
      ctx.strokeStyle = 'rgba(13, 17, 23, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(dimTopLeft.sx, dimTopLeft.sy);
      ctx.lineTo(dimTopRight.sx, dimTopRight.sy);
      ctx.stroke();

      const dimSideTop = project({ x: 0, y: halfY, z: -halfZ - 16 });
      const dimSideBot = project({ x: 0, y: -halfY, z: -halfZ - 16 });
      const dimSideMid = project({ x: 0, y: 0, z: -halfZ - 22 });

      ctx.beginPath();
      ctx.moveTo(dimSideTop.sx, dimSideTop.sy);
      ctx.lineTo(dimSideBot.sx, dimSideBot.sy);
      ctx.stroke();
      ctx.restore();

      if (labelWidthRef.current) {
        labelWidthRef.current.style.transform = `translate3d(${dimTopMid.sx.toFixed(1)}px, ${dimTopMid.sy.toFixed(1)}px, 0)`;
      }
      if (labelHeightRef.current) {
        labelHeightRef.current.style.transform = `translate3d(${dimSideMid.sx.toFixed(1)}px, ${dimSideMid.sy.toFixed(1)}px, 0)`;
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mouseRef.current.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        mouseRef.current.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
      }}
      onPointerLeave={() => {
        mouseRef.current.tx = 0;
        mouseRef.current.ty = 0;
      }}
      className="relative w-full h-full select-none"
    >
      <canvas ref={canvasRef} className="w-full h-full block" />

      {/* 3D Projected Width & Height Callout Pills */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          ref={labelWidthRef}
          className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full bg-white/95 border border-[#0D1117]/12 font-mono text-[10px] font-semibold text-[#0D1117] shadow-sm whitespace-nowrap"
        >
          Ancho: {widthCm} cm
        </div>
        <div
          ref={labelHeightRef}
          className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded-full bg-white/95 border border-[#0D1117]/12 font-mono text-[10px] font-semibold text-[#0D1117] shadow-sm whitespace-nowrap"
        >
          Alto: {heightCm} cm
        </div>
      </div>
    </div>
  );
};

const CALC_LEAD_STORAGE_KEY = 'arxem_calc_lead_v1';

interface ParsedStandardGlassItem {
  id: string;
  sku: string;
  thicknessMm: 0.5 | 0.8 | 8 | 10 | 12;
  specId: string;
  wCm: number;
  hCm: number;
  areaM2: number;
  dimensionsLabel: string;
  pbEquivalency: string;
  product: CatalogProduct;
}

function parseStandardGlassCatalog(
  products: CatalogProduct[]
): ParsedStandardGlassItem[] {
  const glassProducts = products.filter(
    (p) => p.storePillar === 'vidrios-emplomados' && p.variants.length <= 1
  );

  const byKey = new Map<string, ParsedStandardGlassItem>();

  for (const p of glassProducts) {
    const combinedText = `${p.name} ${p.sku || ''} ${p.plainText || ''}`;
    let thicknessMm: 0.5 | 0.8 | 8 | 10 | 12 = 8;
    if (/(?:^|[^\d])0[.,]5\s*mm\b/i.test(combinedText)) {
      thicknessMm = 0.5;
    } else if (/(?:^|[^\d])0[.,]8\s*mm\b/i.test(combinedText)) {
      thicknessMm = 0.8;
    } else if (/(?:^|[^\d.,])12\s*mm\b/i.test(combinedText)) {
      thicknessMm = 12;
    } else if (/(?:^|[^\d.,])10\s*mm\b/i.test(combinedText)) {
      thicknessMm = 10;
    } else if (/(?:^|[^\d.,])8\s*mm\b/i.test(combinedText)) {
      thicknessMm = 8;
    }

    const specId = `${thicknessMm}mm`;

    let wCm = 0;
    let hCm = 0;
    let dimensionsLabel = '';

    // 1. Check meter format first (e.g. .60x1.10m, 1.10x1.20m)
    const meterMatch = p.name.match(
      /(\d*\.\d+|\d+(?:\.\d+)?)\s*[xX×]\s*(\d*\.\d+|\d+(?:\.\d+)?)\s*m\b/i
    );
    if (meterMatch) {
      const mW = parseFloat(meterMatch[1]);
      const mH = parseFloat(meterMatch[2]);
      if (mW > 0 && mH > 0) {
        wCm = Number((mW * 100).toFixed(2));
        hCm = Number((mH * 100).toFixed(2));
        dimensionsLabel = `${Math.round(wCm)} × ${Math.round(hCm)} cm (${(
          wCm / 2.54
        ).toFixed(0)}" × ${(hCm / 2.54).toFixed(0)}")`;
      }
    }

    // 2. Check inches format (e.g. 8"X10", 24"x36", 36"X72")
    if (!(wCm > 0 && hCm > 0)) {
      const inchMatch = p.name.match(
        /(\d+(?:\.\d+)?)\s*["”]?\s*[xX×]\s*(\d+(?:\.\d+)?)\s*["”]/
      );
      if (inchMatch) {
        const inW = parseFloat(inchMatch[1]);
        const inH = parseFloat(inchMatch[2]);
        if (inW > 0 && inH > 0) {
          wCm = Number((inW * 2.54).toFixed(2));
          hCm = Number((inH * 2.54).toFixed(2));
          dimensionsLabel = `${inW}" × ${inH}" (${wCm.toFixed(1)} × ${hCm.toFixed(
            1
          )} cm)`;
        }
      }
    }

    if (!(wCm > 0 && hCm > 0)) continue;

    const dedupeKey = `${thicknessMm}-${Math.round(wCm)}-${Math.round(hCm)}`;
    const existing = byKey.get(dedupeKey);
    // Prefer item synced with live CMS USD price
    if (existing && existing.product.priceUsd && !p.priceUsd) {
      continue;
    }

    byKey.set(dedupeKey, {
      id: p.id,
      sku: p.sku || 'STD',
      thicknessMm,
      specId,
      wCm,
      hCm,
      areaM2: Number(((wCm / 100) * (hCm / 100)).toFixed(3)),
      dimensionsLabel,
      pbEquivalency: p.leadEquivalency || `${thicknessMm} mm`,
      product: p
    });
  }

  return Array.from(byKey.values()).sort((a, b) => {
    if (a.thicknessMm !== b.thicknessMm) return a.thicknessMm - b.thicknessMm;
    if (a.areaM2 !== b.areaM2) return a.areaM2 - b.areaM2;
    return a.product.basePrice - b.product.basePrice;
  });
}

export const CustomGlassLanding: React.FC<CustomGlassLandingProps> = ({
  onSelectProduct,
  onAddToCart,
  onNavigate,
  landing = null
}) => {
  const { products, currency, formatPrice, getGlassPricePerM2Mxn } = useCatalog();

  // 2-Step Lead-First State
  const [calcStep, setCalcStep] = useState<1 | 2>(1);
  const [leadSubmitted, setLeadSubmitted] = useState<boolean>(false);

  // Selected Thickness Group (0.5 mm, 0.8 mm, 8 mm, 10 mm, 12 mm) & Custom Dimensions
  const [selectedThicknessGroup, setSelectedThicknessGroup] = useState<
    0.5 | 0.8 | 8 | 10 | 12
  >(8);
  const [widthCm, setWidthCm] = useState<number>(60.96); // 24"
  const [heightCm, setHeightCm] = useState<number>(91.44); // 36"
  const [selectedSpecId, setSelectedSpecId] = useState<string>('8mm');
  const [roomType, setRoomType] = useState<string>('Rayos X Convencional');
  const [quantity, setQuantity] = useState<number>(1);
  const [includeWoodCrate, setIncludeWoodCrate] = useState<boolean>(true);
  const [viewMode, setViewMode] = useState<StageMode>('auto');

  // Client Lead Form (Step 01) + Active CMS/CRM Record Tracking
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientCity, setClientCity] = useState('');
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [wixSyncRefs, setWixSyncRefs] = useState<{
    wixItemId?: string;
    wixCollectionId?: string;
    contactId?: string;
  }>({});
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);
  const [isSyncingQuote, setIsSyncingQuote] = useState<boolean>(false);
  const [leadStepError, setLeadStepError] = useState<string>('');

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(CALC_LEAD_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        clientName?: string;
        clientEmail?: string;
        clientCompany?: string;
        clientPhone?: string;
        clientCity?: string;
        roomType?: string;
      };
      if (parsed.clientName) setClientName(parsed.clientName);
      if (parsed.clientEmail) setClientEmail(parsed.clientEmail);
      if (parsed.clientCompany) setClientCompany(parsed.clientCompany);
      if (parsed.clientPhone) setClientPhone(parsed.clientPhone);
      if (parsed.clientCity) setClientCity(parsed.clientCity);
      else if (landing) {
        setClientCity(formatLandingUbicacion(landing.ciudad, landing.estado));
      }
      if (parsed.roomType) setRoomType(parsed.roomType);
    } catch {
      // Ignore storage access errors
    }
  }, [landing]);

  useEffect(() => {
    if (landing && !clientCity.trim()) {
      setClientCity(formatLandingUbicacion(landing.ciudad, landing.estado));
    }
  }, [landing, clientCity]);

  const standardGlassCatalog = useMemo(
    () => parseStandardGlassCatalog(products),
    [products]
  );

  const standardByThickness = useMemo(
    () =>
      standardGlassCatalog.filter(
        (item) => item.thicknessMm === selectedThicknessGroup
      ),
    [standardGlassCatalog, selectedThicknessGroup]
  );

  const liveSpecsMeta = useMemo(() => {
    const specs = GLASS_SPECS.map((spec) => {
      const dynamicM2 = getGlassPricePerM2Mxn(spec.thicknessMm);
      return {
        ...spec,
        pricePerSqMeterMXN:
          dynamicM2 > 0 ? Math.round(dynamicM2) : spec.pricePerSqMeterMXN
      };
    });

    const minBase =
      products.find((p) => p.sku.trim().toUpperCase() === 'VE8C8')?.basePrice ??
      3320;
    return { specs, minUnitFloor: Math.round(minBase) };
  }, [products, getGlassPricePerM2Mxn]);

  const activeSpec =
    liveSpecsMeta.specs.find((s) => s.id === selectedSpecId) ||
    liveSpecsMeta.specs[0];

  // Engineering calculations
  const widthInches = (widthCm / 2.54).toFixed(1);
  const heightInches = (heightCm / 2.54).toFixed(1);
  const areaSqM = Math.max(0.05, (widthCm / 100) * (heightCm / 100));

  const unitWeightKg = Math.max(
    3.5,
    Number(
      (
        (widthCm *
          heightCm *
          (activeSpec.thicknessMm / 10) *
          activeSpec.densityGcm3) /
        1000
      ).toFixed(1)
    )
  );

  const rawGlassPrice = Math.round(areaSqM * activeSpec.pricePerSqMeterMXN);
  const crateFee = includeWoodCrate ? 1250 : 0;
  const unitEstimatedMXN = Math.max(
    liveSpecsMeta.minUnitFloor,
    rawGlassPrice + crateFee
  );
  const totalEstimatedMXN = unitEstimatedMXN * quantity;

  // Detect if current (thicknessMm, widthCm, heightCm) matches any Standard Product (±1.2 cm, either orientation)
  const matchedStandardProducts = useMemo(() => {
    const TOLERANCE_CM = 1.2;
    return standardGlassCatalog.filter((item) => {
      if (item.thicknessMm !== activeSpec.thicknessMm) return false;
      const directMatch =
        Math.abs(item.wCm - widthCm) <= TOLERANCE_CM &&
        Math.abs(item.hCm - heightCm) <= TOLERANCE_CM;
      const rotatedMatch =
        Math.abs(item.wCm - heightCm) <= TOLERANCE_CM &&
        Math.abs(item.hCm - widthCm) <= TOLERANCE_CM;
      return directMatch || rotatedMatch;
    });
  }, [standardGlassCatalog, activeSpec.thicknessMm, widthCm, heightCm]);

  const closestCatalogGlass = useMemo(() => {
    const glasses = products.filter(
      (p) => p.storePillar === 'vidrios-emplomados' && p.variants.length <= 1
    );
    const thickMatch = glasses.filter((g) =>
      new RegExp(`\\b${activeSpec.thicknessMm}\\s*mm\\b`, 'i').test(
        `${g.name} ${g.leadEquivalency}`
      )
    );
    return thickMatch.length > 0 ? thickMatch.slice(0, 3) : glasses.slice(0, 3);
  }, [products, activeSpec.thicknessMm]);

  const handleThicknessGroupSelect = (thick: 0.5 | 0.8 | 8 | 10 | 12) => {
    setSelectedThicknessGroup(thick);
    if (activeSpec.thicknessMm !== thick) {
      const firstSpecForThick = liveSpecsMeta.specs.find(
        (s) => s.thicknessMm === thick
      );
      if (firstSpecForThick) {
        setSelectedSpecId(firstSpecForThick.id);
      }
    }
  };

  const handleSpecSelect = (spec: GlassSpecOption) => {
    setSelectedSpecId(spec.id);
    setSelectedThicknessGroup(spec.thicknessMm);
  };

  const handleSelectStandardGlass = (item: ParsedStandardGlassItem) => {
    setSelectedThicknessGroup(item.thicknessMm);
    setSelectedSpecId(item.specId);
    setWidthCm(item.wCm);
    setHeightCm(item.hCm);
  };

  // STEP 1 SUBMIT: Save to Local CMS + Wix CRM Contacts + Wix Data CMS
  const handleLeadStepSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { valid, errors, cleaned } = validateLeadContact({
      name: clientName,
      email: clientEmail,
      phone: clientPhone,
      city: clientCity
    });
    if (!valid) {
      setLeadStepError(
        errors.name ||
          errors.email ||
          errors.phone ||
          errors.city ||
          'Completa nombre, correo válido, teléfono de 10 dígitos y ciudad.'
      );
      return;
    }
    setLeadStepError('');
    const cleanName = cleaned.name;
    const cleanPhone = cleaned.phone;
    const cleanCity = cleaned.city;
    const cleanEmail = cleaned.email;

    try {
      window.sessionStorage.setItem(
        CALC_LEAD_STORAGE_KEY,
        JSON.stringify({
          clientName: cleanName,
          clientEmail: cleanEmail,
          clientCompany: clientCompany.trim(),
          clientPhone: cleanPhone,
          clientCity: cleanCity,
          roomType
        })
      );
    } catch {
      // Ignore storage quota errors
    }

    let folioToUse = activeRecordId;
    if (folioToUse) {
      updateQuoteInCMS(folioToUse, {
        clientName: cleanName,
        clientEmail: cleanEmail || undefined,
        clientCompany: clientCompany.trim() || 'Proyecto Hospitalario / Clínica',
        clientPhone: cleanPhone,
        clientCity: cleanCity,
        summary: `Paso 1 registrado — Vidrio Emplomado (${roomType})`,
        specs: {
          pasoInicial: 'Guardado en CMS y Contactos',
          tipoSala: roomType
        }
      });
    } else {
      const created = saveQuoteToCMS({
        type: 'VIDRIO_PERSONALIZADO',
        clientName: cleanName,
        clientEmail: cleanEmail || undefined,
        clientCompany: clientCompany.trim() || 'Proyecto Hospitalario / Clínica',
        clientPhone: cleanPhone,
        clientCity: cleanCity,
        summary: `Paso 1 registrado — Vidrio Emplomado (${roomType})`,
        specs: {
          pasoInicial: 'Guardado en CMS y Contactos',
          tipoSala: roomType
        },
        estimatedTotalMXN: 0,
        status: 'GUARDADO_EN_CMS'
      });
      folioToUse = created.id;
      setActiveRecordId(created.id);
    }

    // Fire-and-forget real Wix CRM Contacts + Wix Data CMS insert
    void syncArxemLeadAndQuote(folioToUse, {
      action: wixSyncRefs.wixItemId ? 'update' : 'create',
      folio: folioToUse,
      quoteType: 'VIDRIO_PERSONALIZADO',
      clientName: cleanName,
      clientEmail: cleanEmail || undefined,
      clientCompany: clientCompany.trim() || 'Proyecto Hospitalario / Clínica',
      clientPhone: cleanPhone,
      clientCity: cleanCity,
      roomType,
      summary: `Paso 1 registrado — Interés en Vidrio Emplomado (${roomType})`,
      status: 'GUARDADO_EN_CMS',
      estimatedTotalMXN: 0,
      specs: {
        pasoInicial: 'Completado',
        tipoSala: roomType
      },
      wixItemId: wixSyncRefs.wixItemId,
      wixCollectionId: wixSyncRefs.wixCollectionId,
      wixContactId: wixSyncRefs.contactId
    }).then((syncRes) => {
      if (syncRes.ok) {
        setWixSyncRefs((prev) => ({
          wixItemId: syncRes.wixItemId || prev.wixItemId,
          wixCollectionId: syncRes.wixCollectionId || prev.wixCollectionId,
          contactId: syncRes.contactId || prev.contactId
        }));
      }
    });

    setLeadSubmitted(true);
    setCalcStep(2);
  };

  // STEP 2 QUOTE: Update existing CMS record with chosen dimensions + Open WhatsApp
  const handleQuoteSelectedMeasure = async () => {
    const nameToUse = clientName.trim() || 'Ingeniero / Especialista Clínico';
    const companyToUse = clientCompany.trim() || 'Proyecto Hospitalario / Clínica';
    const cityToUse = clientCity.trim() || 'México';
    const isStandardMatch = matchedStandardProducts.length > 0;
    const matchedSku = isStandardMatch ? matchedStandardProducts[0].sku : 'CORTE-ESPECIAL';
    const finalPriceMxn = isStandardMatch
      ? matchedStandardProducts[0].product.basePrice * quantity
      : totalEstimatedMXN;

    const chosenSpecs: Record<string, string | number> = {
      modalidad: isStandardMatch ? 'Medida Estándar' : 'Medida Personalizada a Corte',
      skuReferencia: matchedSku,
      espesorMm: activeSpec.thicknessMm,
      equivalenciaPb: activeSpec.pbEquivalency,
      anchoCm: widthCm,
      altoCm: heightCm,
      pulgadas: `${widthInches}" x ${heightInches}"`,
      areaM2: Number(areaSqM.toFixed(3)),
      pesoUnitarioKg: unitWeightKg,
      pesoTotalKg: Number((unitWeightKg * quantity).toFixed(1)),
      tipoSala: roomType,
      cantidad: quantity,
      cajaMadera: includeWoodCrate ? 'Incluida' : 'No',
      precioM2AplicadoMxn: activeSpec.pricePerSqMeterMXN
    };

    const summaryText = `Vidrio Emplomado ${widthCm}×${heightCm} cm (${widthInches}"×${heightInches}") · ${activeSpec.thicknessMm} mm (${activeSpec.pbEquivalency})`;

    let folio = activeRecordId;
    if (folio) {
      const updated = updateQuoteInCMS(folio, {
        clientName: nameToUse,
        clientEmail: clientEmail.trim() || undefined,
        clientCompany: companyToUse,
        clientPhone: clientPhone.trim() || 'WhatsApp Directo',
        clientCity: cityToUse,
        summary: summaryText,
        specs: chosenSpecs,
        estimatedTotalMXN: finalPriceMxn,
        status: 'ENVIADO_WHATSAPP'
      });
      if (!updated) {
        const created = saveQuoteToCMS({
          type: 'VIDRIO_PERSONALIZADO',
          clientName: nameToUse,
          clientEmail: clientEmail.trim() || undefined,
          clientCompany: companyToUse,
          clientPhone: clientPhone.trim() || 'WhatsApp Directo',
          clientCity: cityToUse,
          summary: summaryText,
          specs: chosenSpecs,
          estimatedTotalMXN: finalPriceMxn,
          status: 'ENVIADO_WHATSAPP'
        });
        folio = created.id;
        setActiveRecordId(created.id);
      }
    } else {
      const created = saveQuoteToCMS({
        type: 'VIDRIO_PERSONALIZADO',
        clientName: nameToUse,
        clientEmail: clientEmail.trim() || undefined,
        clientCompany: companyToUse,
        clientPhone: clientPhone.trim() || 'WhatsApp Directo',
        clientCity: cityToUse,
        summary: summaryText,
        specs: chosenSpecs,
        estimatedTotalMXN: finalPriceMxn,
        status: 'ENVIADO_WHATSAPP'
      });
      folio = created.id;
      setActiveRecordId(created.id);
    }

    setSavedRecordId(folio);
    setIsSyncingQuote(true);

    // Update record in Wix Data CMS before/alongside opening WhatsApp
    void syncArxemLeadAndQuote(folio, {
      action: 'update',
      folio,
      quoteType: 'VIDRIO_PERSONALIZADO',
      clientName: nameToUse,
      clientEmail: clientEmail.trim() || undefined,
      clientCompany: companyToUse,
      clientPhone: clientPhone.trim() || 'WhatsApp Directo',
      clientCity: cityToUse,
      roomType,
      summary: summaryText,
      status: 'ENVIADO_WHATSAPP',
      estimatedTotalMXN: finalPriceMxn,
      specs: chosenSpecs,
      wixItemId: wixSyncRefs.wixItemId,
      wixCollectionId: wixSyncRefs.wixCollectionId,
      wixContactId: wixSyncRefs.contactId
    }).finally(() => {
      setIsSyncingQuote(false);
    });

    const whatsappMsg = [
      `Hola *ARXEM®*, solicito cotización de *Vidrio Emplomado ${
        isStandardMatch ? '(Medida Estándar)' : 'a Medida Personalizada'
      }* configurada en su sitio web:`,
      ``,
      `📐 *ESPECIFICACIÓN DE MEDIDA SOLICITADA*`,
      `• *Grosor:* ${activeSpec.thicknessMm} mm`,
      `• *Equivalencia en Plomo:* ${activeSpec.pbEquivalency}`,
      `• *Dimensiones:* ${widthCm} cm × ${heightCm} cm (${widthInches}" × ${heightInches}")`,
      `• *Área Óptica:* ${areaSqM.toFixed(2)} m²`,
      `• *Peso Estimado:* ${unitWeightKg} kg por pieza (${(
        unitWeightKg * quantity
      ).toFixed(1)} kg total)`,
      `• *Cantidad:* ${quantity} pieza(s)`,
      `• *Sala Destino:* ${roomType}`,
      `• *Caja de Madera:* ${
        includeWoodCrate ? 'Sí, blindada para envío' : 'Recolección local'
      }`,
      `• *Precio Aproximado:* $${finalPriceMxn.toLocaleString('es-MX', {
        minimumFractionDigits: 2
      })} MXN`,
      ``,
      `👤 *DATOS DE CONTACTO:*`,
      `• *Nombre:* ${nameToUse}`,
      ...(clientEmail.trim() ? [`• *Correo:* ${clientEmail.trim()}`] : []),
      `• *Clínica / Constructora:* ${companyToUse}`,
      `• *Ciudad de Entrega:* ${cityToUse}`,
      `• *Teléfono:* ${clientPhone || 'Este número'}`,
      ``,
      `¿Me apoyan confirmando tiempo de corte y envío asegurado?`
    ].join('\n');

    openWhatsAppWithQuote(whatsappMsg);
  };

  return (
    <div
      className={`min-h-screen bg-[#F7F7F4] text-[#0D1117] pt-8 sm:pt-12 ${
        landing ? 'pb-0' : 'pb-28'
      }`}
    >
      <div className="max-w-[1380px] mx-auto px-4 sm:px-10">
        {/* ===================================================================
            1. MINIMALIST ARCHITECTURAL HEADER
        =================================================================== */}
        <header className="pb-12 border-b border-[#0D1117]/[0.08] flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div>
            {landing ? (
              <>
                <button
                  type="button"
                  onClick={() => onNavigate?.('zonas')}
                  className="flex items-center gap-3 mb-4 text-left group"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF]" />
                  <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#0D1117]/55 group-hover:text-[#0052FF] transition-colors">
                    01 — INGENIERÍA ÓPTICA A MEDIDA · {formatLandingUbicacion(landing.ciudad, landing.estado)} · NOM-229-SSA1
                  </span>
                </button>

                <h1
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold leading-[1.03] tracking-[-0.035em] text-[#0D1117] max-w-3xl"
                >
                  {landing.hook}
                </h1>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF]" />
                  <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/45">
                    01 — INGENIERÍA ÓPTICA A MEDIDA · NOM-229-SSA1
                  </span>
                </div>

                <h1
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-4xl sm:text-6xl lg:text-[64px] leading-[0.94] tracking-[-0.035em] uppercase text-[#0D1117]"
                >
                  <span className="font-extralight block text-[#0D1117]/55">
                    Vidrio Emplomado
                  </span>
                  <span className="font-extrabold block mt-1">
                    Configurador 3D.
                  </span>
                </h1>
              </>
            )}
          </div>

          <p className="text-sm sm:text-base text-[#0D1117]/60 max-w-md font-light leading-relaxed">
            {landing
              ? landing.excerpt
              : 'Consulta medidas estándar de entrega inmediata en 8 mm, 10 mm y 12 mm o dimensiona tu cristal personalizado al milímetro con cálculo de masa y precio aproximado.'}
          </p>
        </header>

        {/* ===================================================================
            2. SPLIT-SCREEN WORKSPACE (LEFT 3D STAGE + RIGHT 2-STEP FLOW)
        =================================================================== */}
        <div className="pt-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* ─── LEFT STICKY 3D ISOMETRIC STUDIO STAGE (Cols 1-6) ─── */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-6">
            <div className="relative rounded-[24px] sm:rounded-[28px] bg-white overflow-hidden flex flex-col justify-between">
              {/* Top Spec Tag + View Mode Switcher */}
              <div className="p-4 sm:p-6 pb-1 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                <div className="pointer-events-none">
                  <div className="font-mono text-[10px] uppercase tracking-[0.18em] sm:tracking-[0.2em] text-[#0D1117]/40">
                    SIMULACIÓN ÓPTICA 3D · ESPESOR {activeSpec.thicknessMm} MM
                  </div>
                  <div
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-base sm:text-lg font-extrabold text-[#0D1117] mt-0.5"
                  >
                    {widthCm} × {heightCm} cm{' '}
                    <span className="font-light text-[#0D1117]/45 text-xs sm:text-sm">
                      ({widthInches}" × {heightInches}")
                    </span>
                  </div>
                </div>

                <div className="hidden sm:inline-flex p-1 rounded-full bg-[#F7F7F4] border border-[#0D1117]/[0.08] self-start sm:self-auto">
                  {(
                    [
                      { id: 'auto' as StageMode, label: 'Ciclo' },
                      { id: 'exploded' as StageMode, label: 'Despiece' },
                      { id: 'assembled' as StageMode, label: 'Ensamble' }
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setViewMode(m.id)}
                      className={`px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.14em] transition-all ${
                        viewMode === m.id
                          ? 'bg-[#0D1117] text-white font-semibold'
                          : 'text-[#0D1117]/50 hover:text-[#0D1117]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Interactive 60fps 3D Isometric Canvas */}
              <div className="relative h-[240px] sm:h-[340px]">
                <IsometricGlassVisualizer
                  widthCm={widthCm}
                  heightCm={heightCm}
                  spec={activeSpec}
                  viewMode={viewMode}
                />
              </div>

              {/* Bottom Physics Legend inside Canvas */}
              <div className="pointer-events-none px-4 sm:px-6 pb-4 sm:pb-5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#0D1117]/45">
                <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                    Haz RX Primario
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#0052FF]" />
                    Visión Libre 0.00 µSv/h
                  </span>
                </div>
                <span className="text-[#0052FF] font-semibold">
                  {activeSpec.pbEquivalency}
                </span>
              </div>
            </div>

            {/* Minimalist Hairline Telemetry Readout Strip */}
            <div className="grid grid-cols-4 border-t border-b border-[#0D1117]/[0.08] py-3 sm:py-5 gap-2 sm:gap-6">
              <div className="min-w-0">
                <span className="font-mono text-[8.5px] sm:text-[10px] uppercase tracking-[0.04em] sm:tracking-[0.18em] text-[#0D1117]/45 block truncate">
                  <span className="sm:hidden">Atenuación</span>
                  <span className="hidden sm:inline">Atenuación Pb</span>
                </span>
                <span
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-[11.5px] sm:text-lg font-extrabold text-[#0052FF] mt-0.5 sm:mt-1 block leading-tight tabular-nums truncate"
                >
                  {activeSpec.pbEquivalency}
                </span>
              </div>

              <div className="min-w-0">
                <span className="font-mono text-[8.5px] sm:text-[10px] uppercase tracking-[0.04em] sm:tracking-[0.18em] text-[#0D1117]/45 block truncate">
                  Área Óptica
                </span>
                <span
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-[11.5px] sm:text-lg font-extrabold text-[#0D1117] mt-0.5 sm:mt-1 block leading-tight tabular-nums truncate"
                >
                  {areaSqM.toFixed(2)} m²
                </span>
              </div>

              <div className="min-w-0">
                <span className="font-mono text-[8.5px] sm:text-[10px] uppercase tracking-[0.04em] sm:tracking-[0.18em] text-[#0D1117]/45 block truncate">
                  Masa ({quantity} pza)
                </span>
                <span
                  style={{ fontFamily: "'Outfit', sans-serif" }}
                  className="text-[11.5px] sm:text-lg font-extrabold text-[#0D1117] mt-0.5 sm:mt-1 block leading-tight tabular-nums truncate"
                >
                  {(unitWeightKg * quantity).toFixed(1)} kg
                </span>
              </div>

              <div className="min-w-0">
                <span className="font-mono text-[8.5px] sm:text-[10px] uppercase tracking-[0.04em] sm:tracking-[0.18em] text-[#0D1117]/45 block truncate">
                  Precio Aprox.
                </span>
                {calcStep === 2 ? (
                  <span
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-[11.5px] sm:text-lg font-extrabold text-[#0D1117] mt-0.5 sm:mt-1 block leading-tight tabular-nums truncate"
                  >
                    {formatPrice(
                      matchedStandardProducts.length > 0
                        ? matchedStandardProducts[0].product.basePrice * quantity
                        : totalEstimatedMXN,
                      { decimals: 0 }
                    )}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCalcStep(2)}
                    className="font-mono text-[10px] sm:text-xs font-semibold text-[#0052FF] mt-1 sm:mt-2 block text-left leading-tight hover:underline"
                  >
                    <span className="sm:hidden">Paso 02 →</span>
                    <span className="hidden sm:inline">Ver en Paso 02 →</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* ─── RIGHT COLUMN: 2-STEP FLOW (Cols 7-12) ─── */}
          <div className="lg:col-span-6 space-y-10">
            {/* 2-Step Minimalist Progress Header */}
            <div className="grid grid-cols-2 gap-3 p-1.5 rounded-2xl bg-white border border-[#0D1117]/[0.08]">
              <button
                type="button"
                onClick={() => setCalcStep(1)}
                className={`py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl text-left transition-all flex items-center justify-between ${
                  calcStep === 1
                    ? 'bg-[#0D1117] text-white'
                    : 'text-[#0D1117]/65 hover:text-[#0D1117]'
                }`}
              >
                <div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.18em] block ${
                      calcStep === 1 ? 'text-white/60' : 'text-[#0D1117]/40'
                    }`}
                  >
                    Paso 01 / 02
                  </span>
                  <span
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-xs sm:text-sm font-bold block mt-0.5"
                  >
                    Datos de Contacto
                  </span>
                </div>
                {leadSubmitted && calcStep !== 1 && (
                  <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-700 flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>

              <button
                type="button"
                disabled={!leadSubmitted}
                onClick={() => {
                  if (leadSubmitted) setCalcStep(2);
                }}
                className={`py-2.5 sm:py-3 px-3 sm:px-4 rounded-xl text-left transition-all flex items-center justify-between ${
                  calcStep === 2
                    ? 'bg-[#0D1117] text-white'
                    : leadSubmitted
                    ? 'text-[#0D1117]/65 hover:text-[#0D1117]'
                    : 'text-[#0D1117]/30 cursor-not-allowed'
                }`}
              >
                <div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.18em] block ${
                      calcStep === 2 ? 'text-white/60' : 'text-current opacity-70'
                    }`}
                  >
                    Paso 02 / 02
                  </span>
                  <span
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-xs sm:text-sm font-bold block mt-0.5"
                  >
                    Estándar y Personalizado
                  </span>
                </div>
              </button>
            </div>

            {calcStep === 1 ? (
              /* ===============================================================
                 PASO 01: SOLICITAR DATOS (SE GUARDA EN CMS Y EN CONTACTOS)
              =============================================================== */
              <form
                onSubmit={handleLeadStepSubmit}
                noValidate
                className="p-5 sm:p-9 rounded-[24px] sm:rounded-[28px] bg-white border border-[#0D1117]/[0.07] space-y-6 sm:space-y-7"
              >
                <div className="space-y-2 border-b border-[#0D1117]/[0.08] pb-5">
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0052FF] block">
                    PASO 01 · DATOS DE PROYECTO
                  </span>
                  <h2
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0D1117]"
                  >
                    Ingresa tus datos para ver medidas estándar y personalizadas.
                  </h2>
                  <p className="text-xs sm:text-sm text-[#0D1117]/55 font-light leading-relaxed">
                    En el Paso 02 podrás elegir entre nuestras medidas estándar en 0.5 mm, 0.8 mm, 8 mm, 10 mm y 12 mm o configurar un corte personalizado al milímetro.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-1.5">
                    <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/50 block">
                      Nombre / Arquitecto / Especialista *
                    </label>
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => {
                        setClientName(sanitizeNameInput(e.target.value));
                        if (leadStepError) setLeadStepError('');
                      }}
                      placeholder="Ej. Dra. Sofía Ramírez"
                      className="w-full py-3 bg-transparent border-b border-[#0D1117]/20 focus:border-[#0052FF] focus:outline-none text-sm text-[#0D1117] placeholder:text-[#0D1117]/30"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/50 block">
                      WhatsApp / Teléfono (10 dígitos) *
                    </label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      value={clientPhone}
                      onChange={(e) => {
                        setClientPhone(sanitizePhoneInput(e.target.value));
                        if (leadStepError) setLeadStepError('');
                      }}
                      placeholder="Ej. 5512345678"
                      className="w-full py-3 bg-transparent border-b border-[#0D1117]/20 focus:border-[#0052FF] focus:outline-none text-sm text-[#0D1117] placeholder:text-[#0D1117]/30"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/50 block">
                      Correo Electrónico *
                    </label>
                    <input
                      type="email"
                      required
                      value={clientEmail}
                      onChange={(e) => {
                        setClientEmail(sanitizeEmailInput(e.target.value));
                        if (leadStepError) setLeadStepError('');
                      }}
                      placeholder="Ej. compras@clinica.mx"
                      className="w-full py-3 bg-transparent border-b border-[#0D1117]/20 focus:border-[#0052FF] focus:outline-none text-sm text-[#0D1117] placeholder:text-[#0D1117]/30"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/50 block">
                      Hospital, Clínica o Constructora
                    </label>
                    <input
                      type="text"
                      value={clientCompany}
                      onChange={(e) => setClientCompany(e.target.value)}
                      placeholder="Opcional"
                      className="w-full py-3 bg-transparent border-b border-[#0D1117]/20 focus:border-[#0052FF] focus:outline-none text-sm text-[#0D1117] placeholder:text-[#0D1117]/30"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/50 block">
                      Ciudad y Estado de entrega *
                    </label>
                    <input
                      type="text"
                      required
                      value={clientCity}
                      onChange={(e) => {
                        setClientCity(sanitizeCityInput(e.target.value));
                        if (leadStepError) setLeadStepError('');
                      }}
                      placeholder="Ej. Guadalajara, Jal."
                      className="w-full py-3 bg-transparent border-b border-[#0D1117]/20 focus:border-[#0052FF] focus:outline-none text-sm text-[#0D1117] placeholder:text-[#0D1117]/30"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/50 block">
                    Tipo de Sala Radiológica
                  </label>
                  <select
                    value={roomType}
                    onChange={(e) => setRoomType(e.target.value)}
                    className="w-full py-3.5 px-4 rounded-2xl bg-[#F7F7F4] border border-[#0D1117]/10 text-sm text-[#0D1117] focus:outline-none focus:border-[#0D1117]"
                  >
                    <option value="Rayos X Convencional">Sala de Rayos X Convencional</option>
                    <option value="Tomografía Axial (CT)">Sala de Tomografía (CT / TAC)</option>
                    <option value="Mastografía">Sala de Mastografía</option>
                    <option value="Consultorio Dental / CBCT">Gabinete Dental / CBCT</option>
                    <option value="Hemodinamia / Quirófano">Hemodinamia / Quirófano</option>
                    <option value="Clínica Veterinaria">Sala Radiológica Veterinaria</option>
                  </select>
                </div>

                {leadStepError && (
                  <div className="p-3.5 rounded-2xl bg-red-500/10 border border-red-500/25 text-red-700 text-xs font-medium">
                    {leadStepError}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full py-4 px-6 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white text-xs font-mono uppercase tracking-[0.18em] transition-all flex items-center justify-center gap-2.5"
                >
                  <span>Guardar Datos y Ver Medidas (Paso 02)</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="pt-1 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#0D1117]/55">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0052FF] shrink-0" />
                    <span>Certificado NOM-229</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Truck className="w-3.5 h-3.5 text-[#0052FF] shrink-0" />
                    <span>Caja de madera</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <FileCheck className="w-3.5 h-3.5 text-[#0052FF] shrink-0" />
                    <span>Factura CFDI 4.0</span>
                  </div>
                </div>
              </form>
            ) : (
              /* ===============================================================
                 PASO 02: MEDIDAS ESTÁNDAR (8, 10, 12 MM) + MEDIDA PERSONALIZADA
              =============================================================== */
              <div className="space-y-10">
                {/* Compact Lead Confirmation Bar */}
                <div className="py-3 px-4 rounded-2xl bg-white border border-[#0D1117]/[0.08] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-700 flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                    <span className="text-xs text-[#0D1117]/75 truncate">
                      <strong className="font-semibold text-[#0D1117]">
                        {clientName}
                      </strong>{' '}
                      · {clientCity}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCalcStep(1)}
                    className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0052FF] hover:underline shrink-0"
                  >
                    Editar datos
                  </button>
                </div>

                {/* ===========================================================
                    SECTION 01: MEDIDAS ESTÁNDAR POR GROSOR (8 mm, 10 mm, 12 mm)
                =========================================================== */}
                <section className="space-y-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#0D1117]/[0.08] pb-3">
                    <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#0D1117]/45">
                      01 / Medidas Estándar en Stock (8 mm · 10 mm · 12 mm)
                    </span>
                    <span className="font-mono text-[11px] text-[#0052FF]">
                      {standardByThickness.length} medidas en {selectedThicknessGroup} mm
                    </span>
                  </div>

                  {/* 5 Thickness Selector Pills: 0.5 mm, 0.8 mm, 8 mm, 10 mm, 12 mm */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {(
                      [
                        {
                          t: 0.5 as const,
                          sub: '0.5 mm Pb',
                          use: 'Blindaje Ligero'
                        },
                        {
                          t: 0.8 as const,
                          sub: '0.8 mm Pb',
                          use: 'Dental / Vet.'
                        },
                        {
                          t: 8 as const,
                          sub: '1.7–2.1 mm Pb',
                          use: 'Dental / Mamo'
                        },
                        {
                          t: 10 as const,
                          sub: '2.0–2.6 mm Pb',
                          use: 'Rayos X / CT'
                        },
                        {
                          t: 12 as const,
                          sub: '2.5–2.9 mm Pb',
                          use: 'Tomografía / Hemo'
                        }
                      ] as const
                    ).map((grp) => {
                      const active = selectedThicknessGroup === grp.t;
                      return (
                        <button
                          key={grp.t}
                          type="button"
                          onClick={() => handleThicknessGroupSelect(grp.t)}
                          className={`py-3.5 px-3.5 rounded-2xl text-left transition-all border ${
                            active
                              ? 'bg-[#0D1117] border-[#0D1117] text-white'
                              : 'bg-white border-[#0D1117]/[0.06] text-[#0D1117] hover:border-[#0D1117]/25'
                          }`}
                        >
                          <span
                            className={`font-mono text-[9.5px] uppercase tracking-[0.12em] block ${
                              active ? 'text-[#60A5FA]' : 'text-[#0052FF]'
                            }`}
                          >
                            {grp.sub}
                          </span>
                          <span
                            style={{ fontFamily: "'Outfit', sans-serif" }}
                            className="text-xl font-extrabold block mt-0.5"
                          >
                            {grp.t} mm
                          </span>
                          <span
                            className={`text-[10.5px] block mt-0.5 truncate ${
                              active ? 'text-white/60' : 'text-[#0D1117]/45'
                            }`}
                          >
                            {grp.use}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Scrollable List of Standard Sizes for Selected Thickness */}
                  <div className="max-h-[310px] overflow-y-auto pr-1 divide-y divide-[#0D1117]/[0.07] rounded-2xl bg-white border border-[#0D1117]/[0.08]">
                    {standardByThickness.length === 0 ? (
                      <div className="p-6 text-center space-y-2">
                        <p className="font-display font-bold text-sm text-[#0D1117]">
                          Espesor {selectedThicknessGroup} mm disponible bajo corte a medida
                        </p>
                        <p className="text-xs text-[#0D1117]/60 max-w-md mx-auto">
                          Define ancho y alto en la sección inferior (02 / Medidas Personalizadas) para obtener tu cotización inmediata en {selectedThicknessGroup} mm.
                        </p>
                      </div>
                    ) : (
                      standardByThickness.map((std) => {
                      const isCurrentSize =
                        activeSpec.thicknessMm === std.thicknessMm &&
                        Math.abs(widthCm - std.wCm) <= 1.2 &&
                        Math.abs(heightCm - std.hCm) <= 1.2;

                      return (
                        <div
                          key={std.id}
                          onClick={() => handleSelectStandardGlass(std)}
                          className={`p-4 cursor-pointer transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isCurrentSize
                              ? 'bg-[#0052FF]/[0.06]'
                              : 'hover:bg-[#F7F7F4]/70'
                          }`}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                style={{ fontFamily: "'Outfit', sans-serif" }}
                                className="font-bold text-sm sm:text-base text-[#0D1117]"
                              >
                                {std.dimensionsLabel}
                              </span>
                              <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[#0D1117]/[0.06] text-[#0D1117]/70">
                                {std.thicknessMm} mm
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-[#0D1117]/45">
                              SKU: {std.sku} · {std.pbEquivalency}
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                            <div className="text-left sm:text-right">
                              <span
                                style={{ fontFamily: "'Outfit', sans-serif" }}
                                className="font-extrabold text-base text-[#0D1117] block tabular-nums"
                              >
                                {formatPrice(std.product.basePrice, {
                                  priceUsd: std.product.priceUsd,
                                  decimals: 2
                                })}
                              </span>
                              <span className="font-mono text-[10px] text-emerald-700">
                                En stock · {currency}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onAddToCart(std.product);
                              }}
                              className="px-3.5 py-2 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-[10px] uppercase tracking-[0.14em] transition-colors inline-flex items-center gap-1.5 shrink-0"
                            >
                              <ShoppingBag className="w-3 h-3" />
                              <span>Comprar</span>
                            </button>
                          </div>
                        </div>
                      );
                    })
                    )}
                  </div>
                </section>

                {/* ===========================================================
                    SECTION 02: MEDIDAS PERSONALIZADAS (GROSOR, ANCHO Y ALTO)
                =========================================================== */}
                <section className="p-5 sm:p-7 rounded-[24px] sm:rounded-[26px] bg-white border border-[#0D1117]/[0.08] space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 border-b border-[#0D1117]/[0.08] pb-4">
                    <div className="flex items-center gap-2.5">
                      <SlidersHorizontal className="w-4 h-4 text-[#0052FF]" />
                      <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#0D1117] font-semibold">
                        02 / Medidas Personalizadas · Grosor, Ancho y Alto
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#0052FF]">
                      Corte ±1 mm
                    </span>
                  </div>

                  {/* Custom Thickness Selector (0.5mm, 0.8mm, 8mm, 10mm, 12mm) */}
                  <div className="space-y-2.5">
                    <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/50 block">
                      Grosor del Cristal (0.5 mm · 0.8 mm · 8 mm · 10 mm · 12 mm)
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
                      {liveSpecsMeta.specs.map((spec) => {
                        const isSelected = spec.id === selectedSpecId;
                        return (
                          <button
                            key={spec.id}
                            type="button"
                            onClick={() => handleSpecSelect(spec)}
                            className={`py-3 px-3.5 rounded-2xl text-left transition-all border flex items-center justify-between gap-2 ${
                              isSelected
                                ? 'bg-[#0D1117] border-[#0D1117] text-white'
                                : 'bg-[#F7F7F4] border-transparent text-[#0D1117] hover:border-[#0D1117]/20'
                            }`}
                          >
                            <div className="min-w-0">
                              <span
                                style={{ fontFamily: "'Outfit', sans-serif" }}
                                className="font-bold text-sm block truncate"
                              >
                                {spec.shortLabel}
                              </span>
                              <span
                                className={`font-mono text-[10px] block ${
                                  isSelected ? 'text-[#60A5FA]' : 'text-[#0052FF]'
                                }`}
                              >
                                {spec.pbEquivalency}
                              </span>
                            </div>
                            <span
                              className={`font-mono text-[10px] shrink-0 ${
                                isSelected ? 'text-white/65' : 'text-[#0D1117]/45'
                              }`}
                            >
                              {spec.densityGcm3} g/cm³
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Width & Height Sliders + Inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-7 pt-1">
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between">
                        <label className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#0D1117]/55">
                          Ancho (cm)
                        </label>
                        <div className="flex items-baseline gap-1.5">
                          <input
                            type="number"
                            min={10}
                            max={250}
                            step={0.1}
                            value={widthCm}
                            onChange={(e) =>
                              setWidthCm(parseFloat(e.target.value) || 20)
                            }
                            style={{ fontFamily: "'Outfit', sans-serif" }}
                            className="w-20 text-right bg-transparent border-b border-[#0D1117]/20 focus:border-[#0052FF] focus:outline-none text-2xl font-extrabold text-[#0D1117]"
                          />
                          <span className="font-mono text-xs text-[#0D1117]/40">
                            cm ({widthInches}")
                          </span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={200}
                        step={0.5}
                        value={widthCm}
                        onChange={(e) =>
                          setWidthCm(parseFloat(e.target.value) || 20)
                        }
                        className="w-full accent-[#0D1117] cursor-pointer h-1 bg-[#0D1117]/15 rounded-lg"
                      />
                    </div>

                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between">
                        <label className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#0D1117]/55">
                          Alto (cm)
                        </label>
                        <div className="flex items-baseline gap-1.5">
                          <input
                            type="number"
                            min={10}
                            max={250}
                            step={0.1}
                            value={heightCm}
                            onChange={(e) =>
                              setHeightCm(parseFloat(e.target.value) || 25)
                            }
                            style={{ fontFamily: "'Outfit', sans-serif" }}
                            className="w-20 text-right bg-transparent border-b border-[#0D1117]/20 focus:border-[#0052FF] focus:outline-none text-2xl font-extrabold text-[#0D1117]"
                          />
                          <span className="font-mono text-xs text-[#0D1117]/40">
                            cm ({heightInches}")
                          </span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={220}
                        step={0.5}
                        value={heightCm}
                        onChange={(e) =>
                          setHeightCm(parseFloat(e.target.value) || 25)
                        }
                        className="w-full accent-[#0D1117] cursor-pointer h-1 bg-[#0D1117]/15 rounded-lg"
                      />
                    </div>
                  </div>

                  {/* Quantity & Wood Crate */}
                  <div className="pt-2 border-t border-[#0D1117]/[0.08] flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/50">
                        Cantidad
                      </span>
                      <div className="inline-flex items-center rounded-full bg-[#F7F7F4] border border-[#0D1117]/10 px-2 py-1">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[#0D1117]/60 hover:text-[#0D1117]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono text-sm font-semibold">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => q + 1)}
                          className="w-7 h-7 rounded-full flex items-center justify-center text-[#0D1117]/60 hover:text-[#0D1117]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIncludeWoodCrate((v) => !v)}
                      className={`py-2.5 px-4 rounded-full border text-xs transition-all inline-flex items-center gap-2.5 ${
                        includeWoodCrate
                          ? 'bg-[#F7F7F4] border-[#0D1117] text-[#0D1117] font-medium'
                          : 'bg-transparent border-[#0D1117]/15 text-[#0D1117]/50'
                      }`}
                    >
                      <span>Caja de Madera Blindada</span>
                      <span
                        className={`w-4 h-4 rounded-full flex items-center justify-center ${
                          includeWoodCrate
                            ? 'bg-[#0D1117] text-white'
                            : 'border border-[#0D1117]/30'
                        }`}
                      >
                        {includeWoodCrate && <Check className="w-2.5 h-2.5" />}
                      </span>
                    </button>
                  </div>
                </section>

                {/* ===========================================================
                    SECTION 03: CONDITIONAL RESULT — STANDARD MATCH VS CUSTOM QUOTE
                =========================================================== */}
                {matchedStandardProducts.length > 0 ? (
                  /* ─── CASE A: EXACT STANDARD PRODUCT EXISTS ─── */
                  <div className="p-6 sm:p-7 rounded-[26px] bg-white border border-emerald-600/25 space-y-5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-emerald-700 font-semibold">
                        ✓ Medida Estándar Disponible para Compra Inmediata
                      </span>
                      <span className="font-mono text-[11px] text-[#0D1117]/45">
                        SKU: {matchedStandardProducts[0].sku}
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div>
                        <div
                          style={{ fontFamily: "'Outfit', sans-serif" }}
                          className="text-xl font-extrabold text-[#0D1117]"
                        >
                          {matchedStandardProducts[0].product.name}
                        </div>
                        <p className="text-xs text-[#0D1117]/55 mt-1">
                          {matchedStandardProducts[0].dimensionsLabel} ·{' '}
                          {matchedStandardProducts[0].pbEquivalency} ·{' '}
                          {(unitWeightKg * quantity).toFixed(1)} kg
                        </p>
                      </div>

                      <div className="sm:text-right shrink-0">
                        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/45 block">
                          Precio en Tienda ({quantity} pza)
                        </span>
                        <span
                          style={{ fontFamily: "'Outfit', sans-serif" }}
                          className="text-3xl font-extrabold text-[#0D1117] tabular-nums"
                        >
                          {formatPrice(
                            matchedStandardProducts[0].product.basePrice *
                              quantity,
                            {
                              priceUsd:
                                typeof matchedStandardProducts[0].product
                                  .priceUsd === 'number'
                                  ? matchedStandardProducts[0].product
                                      .priceUsd * quantity
                                  : undefined,
                              decimals: 2,
                              showCode: true
                            }
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          for (let i = 0; i < quantity; i++) {
                            onAddToCart(matchedStandardProducts[0].product);
                          }
                        }}
                        className="py-4 px-5 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white text-xs font-mono uppercase tracking-[0.16em] transition-all flex items-center justify-center gap-2"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        <span>Agregar al Carrito</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleQuoteSelectedMeasure}
                        className="py-4 px-5 rounded-full bg-[#F7F7F4] hover:bg-[#0D1117]/10 text-[#0D1117] text-xs font-mono uppercase tracking-[0.16em] transition-all flex items-center justify-center gap-2"
                      >
                        <span>Cotizar por WhatsApp</span>
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ─── CASE B: NO STANDARD PRODUCT WITH THIS MEASURE → SHOW DATA & QUOTE BUTTON ─── */
                  <div className="p-6 sm:p-8 rounded-[28px] bg-[#0D1117] text-white space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#60A5FA] block">
                          SIN EQUIVALENTE ESTÁNDAR · CORTE ESPECIAL A MEDIDA
                        </span>
                        <h3
                          style={{ fontFamily: "'Outfit', sans-serif" }}
                          className="text-xl sm:text-2xl font-extrabold mt-1"
                        >
                          Especificación de tu Medida Personalizada
                        </h3>
                      </div>
                      <span className="font-mono text-[10px] px-3 py-1 rounded-full bg-white/10 text-white/80">
                        Espesor {activeSpec.thicknessMm} mm
                      </span>
                    </div>

                    {/* Full Data Summary of the Chosen Measure */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
                      <div className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/[0.08]">
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/50 block">
                          Medida Exacta
                        </span>
                        <strong className="text-sm font-bold text-white block mt-1">
                          {widthCm} × {heightCm} cm
                        </strong>
                        <span className="font-mono text-[10px] text-white/55">
                          ({widthInches}" × {heightInches}")
                        </span>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/[0.08]">
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/50 block">
                          Grosor y Blindaje
                        </span>
                        <strong className="text-sm font-bold text-white block mt-1">
                          {activeSpec.thicknessMm} mm
                        </strong>
                        <span className="font-mono text-[10px] text-[#60A5FA]">
                          {activeSpec.pbEquivalency}
                        </span>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-white/[0.05] border border-white/[0.08]">
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/50 block">
                          Área y Peso
                        </span>
                        <strong className="text-sm font-bold text-white block mt-1">
                          {areaSqM.toFixed(2)} m²
                        </strong>
                        <span className="font-mono text-[10px] text-white/55">
                          {(unitWeightKg * quantity).toFixed(1)} kg ({quantity} pza)
                        </span>
                      </div>
                    </div>

                    {/* Approximate Price + Quote CTA (Updates CMS & Sends WhatsApp) */}
                    <div className="pt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#60A5FA] font-semibold block">
                          Precio Aproximado ({quantity}{' '}
                          {quantity === 1 ? 'pieza' : 'piezas'})
                        </span>
                        <div
                          style={{ fontFamily: "'Outfit', sans-serif" }}
                          className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white mt-1 tabular-nums"
                        >
                          {formatPrice(totalEstimatedMXN, {
                            decimals: 2,
                            showCode: true
                          })}
                        </div>
                        <p className="text-[11px] text-white/50 mt-1">
                          Incluye {includeWoodCrate ? 'caja de madera blindada' : 'corte óptico'} · Entrega en {clientCity || 'obra'}.
                        </p>
                      </div>

                      <span className="font-mono text-[10px] text-white/45">
                        Base m²: {formatPrice(activeSpec.pricePerSqMeterMXN, { decimals: 0 })}/m²
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={isSyncingQuote}
                      onClick={handleQuoteSelectedMeasure}
                      className="w-full py-4 px-6 rounded-full bg-[#0052FF] hover:bg-white hover:text-[#0D1117] text-white text-xs font-mono uppercase tracking-[0.18em] font-semibold transition-all flex items-center justify-center gap-2.5"
                    >
                      <span>
                        {isSyncingQuote
                          ? 'Abriendo atención en WhatsApp...'
                          : 'Cotizar esta Medida Personalizada'}
                      </span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>

                    {savedRecordId && (
                      <p className="font-mono text-xs text-emerald-400">
                        ✓ Especificación lista y enviada a atención por WhatsApp.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ===================================================================
            3. CLOSEST STANDARD SIZES IN STOCK (FRAMELESS GALLERY)
        =================================================================== */}
        <section className="mt-28 pt-14 border-t border-[#0D1117]/[0.08]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#0D1117]/40 block mb-2">
                ENTREGA INMEDIATA · ESPESOR {activeSpec.thicknessMm} MM
              </span>
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-2xl sm:text-4xl tracking-[-0.025em] text-[#0D1117] uppercase"
              >
                <span className="font-extralight text-[#0D1117]/60">Medidas de línea </span>
                <span className="font-extrabold">en stock.</span>
              </h2>
            </div>

            <p className="text-xs text-[#0D1117]/50 max-w-sm font-light">
              Si tu obra permite ajustar el vano a una medida estándar, puedes ordenar con envío inmediato hoy mismo.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
            {closestCatalogGlass.map((item) => {
              const measure = extractProductMeasure(item);
              return (
              <div
                key={item.id}
                onClick={() => onSelectProduct(item)}
                className="group cursor-pointer flex flex-col justify-between p-6 rounded-[24px] bg-white hover:shadow-[0_20px_50px_-20px_rgba(13,17,23,0.1)] transition-all"
              >
                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/40 mb-4 gap-2">
                  <span className="text-[#0052FF] font-bold truncate">
                    {measure?.badge || item.leadEquivalency}
                  </span>
                  <span className="shrink-0">SKU: {item.sku || 'STD'}</span>
                </div>

                <div className="h-40 flex items-center justify-center my-2">
                  <img
                    src={getPrimaryProductImage(item.media, '/products/orbit-01-vidrio.png')}
                    alt={item.name}
                    className="max-h-36 object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
                  />
                </div>

                <div className="pt-4 border-t border-[#0D1117]/[0.06] flex items-end justify-between gap-3">
                  <div>
                    <h3
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="font-bold text-sm text-[#0D1117] group-hover:text-[#0052FF] transition-colors line-clamp-1"
                    >
                      {item.name}
                    </h3>
                    <span
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-lg font-extrabold text-[#0D1117] mt-0.5 block tabular-nums"
                    >
                      {formatPrice(item.basePrice, {
                        priceUsd: item.priceUsd,
                        decimals: 2,
                        showCode: true
                      })}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddToCart(item);
                    }}
                    className="w-9 h-9 rounded-full bg-[#F7F7F4] group-hover:bg-[#0D1117] group-hover:text-white flex items-center justify-center transition-colors shrink-0"
                    aria-label="Agregar al carrito"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </section>
      </div>

      {landing && (
        <div className="mt-20">
          <CityDynamicFaqSection
            landing={landing}
            onOpenCustomGlass={() =>
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }
            onOpenZonas={() => onNavigate?.('zonas')}
          />
        </div>
      )}
    </div>
  );
};
