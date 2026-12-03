import React, { useState, useMemo, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  ShoppingBag,
  Plus,
  ShieldCheck,
  Truck,
  FileCheck,
  Check
} from 'lucide-react';
import { CatalogProduct } from '../data/catalogData';
import { useCatalog } from '../context/CatalogContext';
import { saveQuoteToCMS, openWhatsAppWithQuote } from '../data/taxonomyData';
import { ActiveRoute } from '../components/Navbar';

interface LeadGlassCampaignLandingProps {
  onSelectProduct: (product: CatalogProduct) => void;
  onAddToCart: (product: CatalogProduct, variantLabel?: string, price?: number) => void;
  onNavigate: (route: ActiveRoute) => void;
}

type Vec3 = { x: number; y: number; z: number };

interface PolyFace {
  verts: Vec3[];
  fill: string;
  stroke: string;
  strokeWidth?: number;
  alpha?: number;
  depthBias?: number;
}

interface HeroPreset {
  id: string;
  label: string;
  pb: string;
  density: string;
  thicknessMm: 0.5 | 0.8 | 8 | 10 | 12;
  thickFactor: number;
}

const HERO_PRESETS: HeroPreset[] = [
  {
    id: '0.5mm',
    label: '0.5 mm',
    pb: '0.5 mm Pb',
    density: '4.1 g/cm³',
    thicknessMm: 0.5,
    thickFactor: 0.45
  },
  {
    id: '0.8mm',
    label: '0.8 mm',
    pb: '0.8 mm Pb',
    density: '4.15 g/cm³',
    thicknessMm: 0.8,
    thickFactor: 0.56
  },
  {
    id: '8mm',
    label: '8 mm',
    pb: '1.7 – 1.92 mm Pb',
    density: '4.2 g/cm³',
    thicknessMm: 8,
    thickFactor: 0.75
  },
  {
    id: '10mm',
    label: '10 mm',
    pb: '2.0 – 2.40 mm Pb',
    density: '4.35 g/cm³',
    thicknessMm: 10,
    thickFactor: 1.0
  },
  {
    id: '12mm',
    label: '12 mm',
    pb: '2.5 – 2.90 mm Pb',
    density: '4.4 g/cm³',
    thicknessMm: 12,
    thickFactor: 1.32
  }
];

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
  const sw = opts.strokeWidth ?? 1.1;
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

function drawProjectedFaces(
  ctx: CanvasRenderingContext2D,
  faces: PolyFace[],
  project: (v: Vec3) => { sx: number; sy: number; depth: number }
) {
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
}

function drawCalloutPill(
  ctx: CanvasRenderingContext2D,
  canvasW: number,
  canvasH: number,
  anchorX: number,
  anchorY: number,
  targetX: number,
  targetY: number,
  text: string,
  accentColor: string
) {
  ctx.save();
  ctx.font = '600 9.5px "JetBrains Mono", monospace';
  const metrics = ctx.measureText(text);
  const padX = 9;
  const badgeW = Math.ceil(metrics.width) + padX * 2;
  const badgeH = 22;

  const bx = Math.max(12, Math.min(canvasW - badgeW - 12, targetX - badgeW * 0.5));
  const by = Math.max(10, Math.min(canvasH - badgeH - 10, targetY - badgeH * 0.5));
  const connX = Math.max(bx + 8, Math.min(bx + badgeW - 8, anchorX));
  const connY = by + badgeH * 0.5;

  // Leader line + anchor dot
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.lineTo(connX, connY);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Rounded pill
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.strokeStyle = 'rgba(13, 17, 23, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, badgeW, badgeH, 11);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0D1117';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + padX, by + badgeH * 0.52);
  ctx.restore();
}

/**
 * 60fps 3D Isometric Optical Monolith & X-Ray Refraction Stage (Hero).
 */
const IsometricOpticalMonolith: React.FC<{
  preset: HeroPreset;
  chapterIndex?: number;
}> = ({ preset, chapterIndex = 0 }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef({ tx: 0, ty: 0, cx: 0, cy: 0 });
  const animRef = useRef({
    thick: preset.thickFactor,
    explode: 0.35,
    simTime: 0,
    lastNow: performance.now()
  });

  const propsRef = useRef({ preset, chapterIndex });
  propsRef.current = { preset, chapterIndex };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    animRef.current.lastNow = performance.now();

    const render = (now: number) => {
      const st = animRef.current;
      const dt = Math.min(0.05, (now - st.lastNow) / 1000);
      st.lastNow = now;
      st.simTime += dt;
      const t = st.simTime;

      const { preset: curPreset, chapterIndex: cIdx } = propsRef.current;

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

      const cyc = (Math.sin(t * 0.8 - 0.3) + 1) * 0.5;
      const targetExp = Math.max(0.15, Math.min(0.95, cyc));
      st.explode += (targetExp - st.explode) * 0.06;
      st.thick += (curPreset.thickFactor - st.thick) * 0.1;

      const m = mouseRef.current;
      m.cx += (m.tx - m.cx) * 0.08;
      m.cy += (m.ty - m.cy) * 0.08;

      const yaw = Math.PI / 4 + Math.sin(t * 0.36) * 0.04 + m.cx * 0.24 + cIdx * 0.08;
      const pitch = 0.52 + Math.cos(t * 0.3) * 0.02 + m.cy * 0.12;
      const scale = Math.min(W, H) * 0.0029;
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

      // Subtle architectural floor calibration grid
      const floorY = -68;
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(13, 17, 23, 0.045)';
      for (let g = -120; g <= 120; g += 30) {
        const p1 = project({ x: g, y: floorY, z: -120 });
        const p2 = project({ x: g, y: floorY, z: 120 });
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();

        const q1 = project({ x: -120, y: floorY, z: g });
        const q2 = project({ x: 120, y: floorY, z: g });
        ctx.beginPath();
        ctx.moveTo(q1.sx, q1.sy);
        ctx.lineTo(q2.sx, q2.sy);
        ctx.stroke();
      }

      const glassHalfT = 8.5 * st.thick;
      const spread = st.explode * 36;
      const floatY = Math.sin(t * 1.2) * 3.5;

      const faces: PolyFace[] = [];

      // Rear Telescopic Steel Subframe
      const f1X = -16 - spread;
      faces.push(
        ...makeHollowFrame(f1X - 5, f1X, -42 + floatY, 54 + floatY, -68, 68, 7, {
          top: '#475569',
          left: '#1E293B',
          right: '#0F172A',
          stroke: '#0D1117',
          depthBias: -14
        })
      );

      // Perimeter Lead Gasket
      const f2X = -8 - spread * 0.45;
      faces.push(
        ...makeHollowFrame(f2X - 3, f2X, -39 + floatY, 51 + floatY, -65, 65, 4.5, {
          top: '#60A5FA',
          left: '#2563EB',
          right: '#1D4ED8',
          stroke: '#1E40AF',
          depthBias: -6
        })
      );

      // Core Lead-Silicate Crystal Monolith
      const palette =
        curPreset.thicknessMm === 12
          ? {
            top: 'rgba(56, 189, 248, 0.75)',
            left: 'rgba(14, 165, 233, 0.52)',
            right: 'rgba(2, 132, 199, 0.65)',
            stroke: '#0284C7'
          }
          : curPreset.thicknessMm === 10
            ? {
              top: 'rgba(99, 102, 241, 0.70)',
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
        ...makeBox(-glassHalfT, glassHalfT, -36 + floatY, 48 + floatY, -62, 62, {
          ...palette,
          strokeWidth: 1.5,
          alpha: 0.92,
          depthBias: 4
        })
      );

      // Internal Golden PbO Atomic Lattice Planes (2 planes inside the crystal)
      for (const offset of [-glassHalfT * 0.3, glassHalfT * 0.3]) {
        faces.push({
          verts: [
            { x: offset, y: -32 + floatY, z: -57 },
            { x: offset, y: 44 + floatY, z: -57 },
            { x: offset, y: 44 + floatY, z: 57 },
            { x: offset, y: -32 + floatY, z: 57 }
          ],
          fill: 'rgba(245, 158, 11, 0.20)',
          stroke: 'rgba(217, 119, 6, 0.48)',
          alpha: 0.85,
          depthBias: 6
        });
      }

      // Specular Light Sweep
      const specZ = ((t * 40) % 104) - 52;
      faces.push({
        verts: [
          { x: glassHalfT + 0.4, y: -32 + floatY, z: specZ - 10 },
          { x: glassHalfT + 0.4, y: 44 + floatY, z: specZ + 5 },
          { x: glassHalfT + 0.4, y: 44 + floatY, z: specZ + 16 },
          { x: glassHalfT + 0.4, y: -32 + floatY, z: specZ }
        ],
        fill: 'rgba(255, 255, 255, 0.72)',
        stroke: 'transparent',
        alpha: 0.9,
        depthBias: 9
      });

      // Front Brushed Inox 304 Frame
      const f4X = 14 + spread * 0.9;
      faces.push(
        ...makeHollowFrame(f4X, f4X + 5.5, -42 + floatY, 54 + floatY, -68, 68, 7, {
          top: '#FFFFFF',
          left: '#E2E8F0',
          right: '#CBD5E1',
          stroke: '#0D1117',
          depthBias: 18
        })
      );

      drawProjectedFaces(ctx, faces, project);

      // Live X-Ray Attenuation Beam
      const src = project({ x: -118, y: 6 + floatY, z: 0 });
      const hit = project({ x: 0, y: 6 + floatY, z: 0 });
      const out = project({ x: 118, y: 6 + floatY, z: 0 });

      ctx.save();
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(src.sx, src.sy);
      ctx.lineTo(hit.sx, hit.sy);
      ctx.stroke();

      const p = (t * 1.3) % 1;
      const px = src.sx + (hit.sx - src.sx) * p;
      const py = src.sy + (hit.sy - src.sy) * p;
      ctx.setLineDash([]);
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#0052FF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hit.sx, hit.sy);
      ctx.lineTo(out.sx, out.sy);
      ctx.stroke();
      ctx.restore();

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
    </div>
  );
};

/**
 * 60fps Dedicated 3D Isometric Storytelling Stage for Section 02:
 *  - sceneIndex 0: Protección radiológica (floating plate, red rays attenuating on glass, thickness/Pb callouts, scroll rotation)
 *  - sceneIndex 1: Claridad y transparencia (vertical partition glass, X-ray room + table behind, control station in front, blue operator sightlines, scroll camera shift)
 *  - sceneIndex 2: Integración arquitectónica (shielded wall, lead core, blinded door, adaptable standard/custom glass frame + dimensions)
 */
const StoryChapterIsometricStage: React.FC<{
  sceneIndex: 0 | 1 | 2;
  chapterProgress: number;
}> = ({ sceneIndex, chapterProgress }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mouseRef = useRef({ tx: 0, ty: 0, cx: 0, cy: 0 });
  const animRef = useRef({
    smoothProgress: chapterProgress,
    simTime: 0,
    lastNow: performance.now()
  });

  const propsRef = useRef({ sceneIndex, chapterProgress });
  propsRef.current = { sceneIndex, chapterProgress };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    animRef.current.lastNow = performance.now();

    const render = (now: number) => {
      const st = animRef.current;
      const dt = Math.min(0.05, (now - st.lastNow) / 1000);
      st.lastNow = now;
      st.simTime += dt;
      const t = st.simTime;

      const { sceneIndex: curScene, chapterProgress: targetProg } = propsRef.current;
      st.smoothProgress += (targetProg - st.smoothProgress) * 0.09;
      const prog = st.smoothProgress;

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

      const m = mouseRef.current;
      m.cx += (m.tx - m.cx) * 0.08;
      m.cy += (m.ty - m.cy) * 0.08;

      // Scroll-driven camera perspective per chapter
      let yaw = Math.PI / 4;
      let pitch = 0.5;
      if (curScene === 0) {
        yaw = Math.PI / 4 - 0.22 + prog * 0.44 + Math.sin(t * 0.35) * 0.03 + m.cx * 0.22;
        pitch = 0.5 + Math.cos(t * 0.3) * 0.02 + m.cy * 0.1;
      } else if (curScene === 1) {
        yaw = Math.PI / 4 + 0.18 - prog * 0.38 + m.cx * 0.18;
        pitch = 0.44 + prog * 0.14 + m.cy * 0.1;
      } else {
        yaw = Math.PI / 4 - 0.16 + prog * 0.34 + m.cx * 0.18;
        pitch = 0.5 + prog * 0.06 + m.cy * 0.1;
      }

      const scale = Math.min(W, H) * 0.0029;
      const centerX = W * 0.5;
      const centerY = H * 0.53;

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

      // Technical floor grid
      const floorY = -68;
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(13, 17, 23, 0.055)';
      for (let g = -120; g <= 120; g += 24) {
        const p1 = project({ x: g, y: floorY, z: -120 });
        const p2 = project({ x: g, y: floorY, z: 120 });
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();

        const q1 = project({ x: -120, y: floorY, z: g });
        const q2 = project({ x: 120, y: floorY, z: g });
        ctx.beginPath();
        ctx.moveTo(q1.sx, q1.sy);
        ctx.lineTo(q2.sx, q2.sy);
        ctx.stroke();
      }

      if (curScene === 0) {
        // ─── SCENE 0: PROTECCIÓN RADIOLÓGICA ──────────────────────────────
        const floatY = Math.sin(t * 1.35) * 3.5;
        const faces: PolyFace[] = [];

        // Perimeter structural gasket frame
        faces.push(
          ...makeHollowFrame(-12, 12, -41 + floatY, 53 + floatY, -65, 65, 4.5, {
            top: '#334155',
            left: '#1E293B',
            right: '#0F172A',
            stroke: '#0D1117',
            depthBias: -2
          })
        );

        // Floating lead-glass crystal plate
        faces.push(
          ...makeBox(-9.5, 9.5, -38 + floatY, 50 + floatY, -61, 61, {
            top: 'rgba(96, 165, 250, 0.72)',
            left: 'rgba(37, 99, 235, 0.44)',
            right: 'rgba(0, 82, 255, 0.58)',
            stroke: '#1D4ED8',
            strokeWidth: 1.4,
            alpha: 0.9,
            depthBias: 4
          })
        );

        // Internal PbO atomic lattice planes
        for (const offset of [-3, 3]) {
          faces.push({
            verts: [
              { x: offset, y: -33 + floatY, z: -56 },
              { x: offset, y: 45 + floatY, z: -56 },
              { x: offset, y: 45 + floatY, z: 56 },
              { x: offset, y: -33 + floatY, z: 56 }
            ],
            fill: 'rgba(245, 158, 11, 0.20)',
            stroke: 'rgba(217, 119, 6, 0.45)',
            alpha: 0.85,
            depthBias: 6
          });
        }

        // Specular reflection sweep
        const specZ = ((t * 36) % 98) - 49;
        faces.push({
          verts: [
            { x: 9.8, y: -33 + floatY, z: specZ - 9 },
            { x: 9.8, y: 45 + floatY, z: specZ + 4 },
            { x: 9.8, y: 45 + floatY, z: specZ + 14 },
            { x: 9.8, y: -33 + floatY, z: specZ }
          ],
          fill: 'rgba(255, 255, 255, 0.68)',
          stroke: 'transparent',
          alpha: 0.85,
          depthBias: 10
        });

        drawProjectedFaces(ctx, faces, project);

        // Red incident radiation rays & photon particles attenuating across glass
        const rays: Array<{ z: number; y: number; phase: number }> = [
          { z: -38, y: 20, phase: 0.0 },
          { z: -18, y: 2, phase: 0.25 },
          { z: 0, y: 14, phase: 0.5 },
          { z: 19, y: -4, phase: 0.72 },
          { z: 38, y: 10, phase: 0.15 }
        ];

        for (const ray of rays) {
          const yPos = ray.y + floatY;
          const pSrc = project({ x: -126, y: yPos, z: ray.z });
          const pEnter = project({ x: -10, y: yPos, z: ray.z });
          const pExit = project({ x: 10, y: yPos, z: ray.z });
          const pOut = project({ x: 118, y: yPos, z: ray.z });

          // Strong incident red ray
          ctx.save();
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
          ctx.lineWidth = 1.9;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(pSrc.sx, pSrc.sy);
          ctx.lineTo(pEnter.sx, pEnter.sy);
          ctx.stroke();

          // Attenuating amber segment inside crystal
          ctx.setLineDash([]);
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.moveTo(pEnter.sx, pEnter.sy);
          ctx.lineTo(pExit.sx, pExit.sy);
          ctx.stroke();

          // Faint attenuated line past the glass
          ctx.strokeStyle = 'rgba(0, 82, 255, 0.16)';
          ctx.lineWidth = 0.9;
          ctx.setLineDash([2, 6]);
          ctx.beginPath();
          ctx.moveTo(pExit.sx, pExit.sy);
          ctx.lineTo(pOut.sx, pOut.sy);
          ctx.stroke();

          // Moving red photon particle hitting glass surface
          const pProg = (t * 0.95 + ray.phase) % 1;
          const ptX = pSrc.sx + (pEnter.sx - pSrc.sx) * pProg;
          const ptY = pSrc.sy + (pEnter.sy - pSrc.sy) * pProg;
          ctx.setLineDash([]);
          ctx.fillStyle = '#EF4444';
          ctx.beginPath();
          ctx.arc(ptX, ptY, 3, 0, Math.PI * 2);
          ctx.fill();

          // Subtle impact absorption glow when near glass entry
          if (pProg > 0.84) {
            const glowAlpha = (1 - (pProg - 0.84) / 0.16) * 0.55;
            ctx.strokeStyle = `rgba(239, 68, 68, ${glowAlpha.toFixed(2)})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(pEnter.sx, pEnter.sy, 6.5, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Technical indicator callouts
        const topAnchor = project({ x: 0, y: 53 + floatY, z: -28 });
        drawCalloutPill(
          ctx,
          W,
          H,
          topAnchor.sx,
          topAnchor.sy,
          topAnchor.sx + 28,
          Math.max(28, topAnchor.sy - 30),
          'ESPESOR: 8 · 10 · 12 MM',
          '#0052FF'
        );

        const bottomAnchor = project({ x: 10, y: -36 + floatY, z: 46 });
        drawCalloutPill(
          ctx,
          W,
          H,
          bottomAnchor.sx,
          bottomAnchor.sy,
          bottomAnchor.sx + 22,
          Math.min(H - 28, bottomAnchor.sy + 32),
          '1.7 – 2.9 MM PB · ATENUACIÓN RX',
          '#EF4444'
        );
      } else if (curScene === 1) {
        // ─── SCENE 1: CLARIDAD Y TRANSPARENCIA ────────────────────────────
        const faces: PolyFace[] = [];

        // 1. Rear X-Ray Room (x < 0, depthBias -28)
        // Patient X-Ray Table (Camilla)
        faces.push(
          ...makeBox(-72, -52, -68, -36, -14, 14, {
            top: '#CBD5E1',
            left: '#94A3B8',
            right: '#64748B',
            stroke: '#475569',
            depthBias: -30
          }),
          ...makeBox(-82, -40, -36, -30, -48, 48, {
            top: '#FFFFFF',
            left: '#E2E8F0',
            right: '#CBD5E1',
            stroke: '#475569',
            depthBias: -28
          }),
          ...makeBox(-80, -42, -30, -25, -44, 44, {
            top: '#93C5FD',
            left: '#3B82F6',
            right: '#2563EB',
            stroke: '#1D4ED8',
            depthBias: -26
          })
        );

        // X-Ray Vertical Mast, Overhead Arm & Tube Head
        faces.push(
          ...makeBox(-96, -86, -68, 54, -8, 8, {
            top: '#475569',
            left: '#334155',
            right: '#1E293B',
            stroke: '#0D1117',
            depthBias: -30
          }),
          ...makeBox(-96, -58, 46, 54, -6, 6, {
            top: '#F8FAFC',
            left: '#E2E8F0',
            right: '#CBD5E1',
            stroke: '#334155',
            depthBias: -26
          }),
          ...makeBox(-69, -51, 24, 46, -12, 12, {
            top: '#FFFFFF',
            left: '#DBEAFE',
            right: '#93C5FD',
            stroke: '#0052FF',
            depthBias: -24
          })
        );

        // 2. Center Vertical Partition & High-Clarity Lead Glass (x = 0)
        faces.push(
          ...makeBox(-6, 6, -68, -20, -92, 92, {
            top: '#E2E8F0',
            left: '#F1F5F9',
            right: '#CBD5E1',
            stroke: '#64748B',
            depthBias: 0
          }),
          ...makeHollowFrame(-6, 6, -20, 52, -62, 62, 5, {
            top: '#FFFFFF',
            left: '#CBD5E1',
            right: '#94A3B8',
            stroke: '#0D1117',
            depthBias: 2
          }),
          ...makeBox(-3.5, 3.5, -15, 47, -57, 57, {
            top: 'rgba(147, 197, 253, 0.42)',
            left: 'rgba(96, 165, 250, 0.25)',
            right: 'rgba(59, 130, 246, 0.34)',
            stroke: '#0052FF',
            strokeWidth: 1.3,
            alpha: 0.48,
            depthBias: 4
          })
        );

        // 3. Front Operator Control Station (x > 0, depthBias +24)
        faces.push(
          ...makeBox(48, 76, -68, -28, -42, 42, {
            top: '#334155',
            left: '#1E293B',
            right: '#0F172A',
            stroke: '#0D1117',
            depthBias: 22
          }),
          ...makeBox(45, 79, -28, -23, -45, 45, {
            top: '#FFFFFF',
            left: '#E2E8F0',
            right: '#CBD5E1',
            stroke: '#0D1117',
            depthBias: 24
          }),
          // Left & Right Dual Control Monitors
          ...makeBox(54, 59, -23, -4, -29, -5, {
            top: '#0D1117',
            left: '#1E293B',
            right: '#0052FF',
            stroke: '#0D1117',
            depthBias: 28
          }),
          ...makeBox(54, 59, -23, -4, 5, 29, {
            top: '#0D1117',
            left: '#1E293B',
            right: '#0052FF',
            stroke: '#0D1117',
            depthBias: 28
          })
        );

        drawProjectedFaces(ctx, faces, project);

        // Operator blue field-of-vision lines passing transparently through the vertical glass
        const origin3D = { x: 54, y: 8, z: 0 };
        const pEye = project(origin3D);
        const targets = [
          { x: -60, y: -23, z: -38 },
          { x: -60, y: 12, z: -24 },
          { x: -60, y: 12, z: 24 },
          { x: -60, y: -23, z: 38 }
        ];

        ctx.save();
        // Translucent field-of-vision frustum polygon
        const pTopLeft = project(targets[1]);
        const pTopRight = project(targets[2]);
        const pBotRight = project(targets[3]);
        const pBotLeft = project(targets[0]);
        ctx.fillStyle = 'rgba(0, 82, 255, 0.08)';
        ctx.beginPath();
        ctx.moveTo(pEye.sx, pEye.sy);
        ctx.lineTo(pTopLeft.sx, pTopLeft.sy);
        ctx.lineTo(pTopRight.sx, pTopRight.sy);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(pEye.sx, pEye.sy);
        ctx.lineTo(pBotLeft.sx, pBotLeft.sy);
        ctx.lineTo(pBotRight.sx, pBotRight.sy);
        ctx.closePath();
        ctx.fill();

        // Animated blue sightlines
        targets.forEach((tgt, idx) => {
          const pTgt = project(tgt);
          ctx.strokeStyle = 'rgba(0, 82, 255, 0.72)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(pEye.sx, pEye.sy);
          ctx.lineTo(pTgt.sx, pTgt.sy);
          ctx.stroke();

          const pulse = (t * 0.8 + idx * 0.22) % 1;
          ctx.setLineDash([]);
          ctx.fillStyle = '#0052FF';
          ctx.beginPath();
          ctx.arc(
            pEye.sx + (pTgt.sx - pEye.sx) * pulse,
            pEye.sy + (pTgt.sy - pEye.sy) * pulse,
            2.6,
            0,
            Math.PI * 2
          );
          ctx.fill();
        });
        ctx.restore();

        const visionAnchor = project({ x: 0, y: 52, z: -24 });
        drawCalloutPill(
          ctx,
          W,
          H,
          visionAnchor.sx,
          visionAnchor.sy,
          visionAnchor.sx - 18,
          Math.max(28, visionAnchor.sy - 26),
          'CAMPO DE VISIÓN ÓPTICO · >85% LUZ',
          '#0052FF'
        );
      } else {
        // ─── SCENE 2: INTEGRACIÓN ARQUITECTÓNICA ──────────────────────────
        const winZ = 36 + Math.sin(t * 0.9 + prog * 2.2) * 13; // Adaptive width 23..49
        const faces: PolyFace[] = [];

        // Left shielded wall flanking window
        faces.push(
          ...makeBox(-9, 9, -68, 60, -104, -winZ - 6, {
            top: '#E2E8F0',
            left: '#F8FAFC',
            right: '#CBD5E1',
            stroke: '#475569',
            depthBias: -6
          }),
          // Lower sill under window
          ...makeBox(-9, 9, -68, -18, -winZ - 6, winZ + 6, {
            top: '#E2E8F0',
            left: '#F8FAFC',
            right: '#CBD5E1',
            stroke: '#475569',
            depthBias: -2
          }),
          // Upper lintel header above window
          ...makeBox(-9, 9, 44, 60, -winZ - 6, winZ + 6, {
            top: '#E2E8F0',
            left: '#F8FAFC',
            right: '#CBD5E1',
            stroke: '#475569',
            depthBias: 4
          }),
          // Wall pillar between window and door
          ...makeBox(-9, 9, -68, 60, winZ + 6, 62, {
            top: '#E2E8F0',
            left: '#F8FAFC',
            right: '#CBD5E1',
            stroke: '#475569',
            depthBias: 6
          }),
          // Visible internal Lead Sheet Core (Lámina Pb) along top header cut
          ...makeBox(-1.5, 1.5, 59.5, 61, -103, 102, {
            top: '#0052FF',
            left: '#0052FF',
            right: '#0052FF',
            stroke: '#0052FF',
            alpha: 0.75,
            depthBias: 8
          })
        );

        // Right-side wall header & adjacent Shielded Hospital Door
        faces.push(
          ...makeBox(-9, 9, 48, 60, 62, 104, {
            top: '#E2E8F0',
            left: '#F8FAFC',
            right: '#CBD5E1',
            stroke: '#475569',
            depthBias: 10
          }),
          ...makeBox(-5.5, 5.5, -68, 48, 64, 98, {
            top: '#334155',
            left: '#1E293B',
            right: '#0F172A',
            stroke: '#0D1117',
            depthBias: 12
          }),
          // Door small vision lite
          ...makeBox(-6, 6, 8, 28, 75, 87, {
            top: 'rgba(147, 197, 253, 0.7)',
            left: 'rgba(96, 165, 250, 0.5)',
            right: 'rgba(59, 130, 246, 0.65)',
            stroke: '#0052FF',
            alpha: 0.9,
            depthBias: 14
          })
        );

        // Telescopic Inox 304 Frame + Custom Lead-Glass Pane
        faces.push(
          ...makeHollowFrame(-7, 7, -18, 44, -winZ - 5, winZ + 5, 5, {
            top: '#FFFFFF',
            left: '#E2E8F0',
            right: '#CBD5E1',
            stroke: '#0D1117',
            depthBias: 10
          }),
          ...makeBox(-3.5, 3.5, -13, 39, -winZ, winZ, {
            top: 'rgba(96, 165, 250, 0.66)',
            left: 'rgba(37, 99, 235, 0.42)',
            right: 'rgba(0, 82, 255, 0.56)',
            stroke: '#0052FF',
            strokeWidth: 1.4,
            alpha: 0.78,
            depthBias: 12
          })
        );

        drawProjectedFaces(ctx, faces, project);

        // Architectural dimension ticks along width & height
        const dLeft = project({ x: 16, y: -26, z: -winZ });
        const dRight = project({ x: 16, y: -26, z: winZ });
        const dBot = project({ x: 16, y: -18, z: -winZ - 8 });
        const dTop = project({ x: 16, y: 44, z: -winZ - 8 });

        ctx.save();
        ctx.strokeStyle = '#0052FF';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(dLeft.sx, dLeft.sy);
        ctx.lineTo(dRight.sx, dRight.sy);
        ctx.moveTo(dBot.sx, dBot.sy);
        ctx.lineTo(dTop.sx, dTop.sy);
        ctx.stroke();

        for (const pt of [dLeft, dRight, dBot, dTop]) {
          ctx.fillStyle = '#0052FF';
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        const winAnchor = project({ x: 6, y: 46, z: -winZ * 0.4 });
        drawCalloutPill(
          ctx,
          W,
          H,
          winAnchor.sx,
          winAnchor.sy,
          winAnchor.sx - 24,
          Math.max(28, winAnchor.sy - 26),
          'FORMATOS ESTÁNDAR Y A MEDIDA',
          '#0052FF'
        );

        const wallAnchor = project({ x: 8, y: 58, z: 44 });
        drawCalloutPill(
          ctx,
          W,
          H,
          wallAnchor.sx,
          wallAnchor.sy,
          wallAnchor.sx + 26,
          Math.max(30, wallAnchor.sy - 22),
          'HOSPITALES · CLÍNICAS · TODO MÉXICO',
          '#0D1117'
        );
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
    </div>
  );
};

interface StoryAttributeChapter {
  index: '01' | '02' | '03';
  sceneIndex: 0 | 1 | 2;
  eyebrow: string;
  titleLight: string;
  titleBold: string;
  summary: string;
  bullets: string[];
  metric1Label: string;
  metric1Value: string;
  metric2Label: string;
  metric2Value: string;
  ctaLabel: string;
  ctaType: 'scroll-catalog' | 'custom-configurator';
  stageTag: string;
  stageHeadline: string;
  stageFooterLeft: string;
  stageFooterRight: string;
}

const STORY_CHAPTERS: StoryAttributeChapter[] = [
  {
    index: '01',
    sceneIndex: 0,
    eyebrow: 'BLINDAJE RADIOLÓGICO · RAYOS X',
    titleLight: 'PROTECCIÓN QUE',
    titleBold: 'VA MÁS ALLÁ DEL VIDRIO.',
    summary:
      'Diseñado para contribuir a la atenuación de los rayos X, proporcionando una barrera de protección radiológica sin sacrificar la visibilidad del entorno clínico.',
    bullets: [
      'Atenuación de radiación ionizante.',
      'Diferentes equivalencias de plomo.',
      'Aplicaciones médicas e industriales.',
      'Protección para áreas de diagnóstico por imagen.'
    ],
    metric1Label: 'PROTECCIÓN',
    metric1Value: 'Rayos X',
    metric2Label: 'TECNOLOGÍA',
    metric2Value: 'Vidrio Pb',
    ctaLabel: 'CONOCE NUESTROS VIDRIOS EMPLOMADOS',
    ctaType: 'scroll-catalog',
    stageTag: '01 / 03 · PROTECCIÓN RADIOLÓGICA',
    stageHeadline: 'Atenuación de Rayos X',
    stageFooterLeft: 'Espesores 0.5 · 0.8 · 8 · 10 · 12 mm',
    stageFooterRight: 'Equivalencia 1.7 – 2.9 mm Pb'
  },
  {
    index: '02',
    sceneIndex: 1,
    eyebrow: 'INGENIERÍA ÓPTICA · VISIBILIDAD CLÍNICA',
    titleLight: 'MÁXIMA VISIBILIDAD.',
    titleBold: 'PROTECCIÓN SIN COMPROMISOS.',
    summary:
      'Vidrios emplomados que combinan transparencia óptica y protección radiológica, facilitando la observación de pacientes y procedimientos desde áreas protegidas.',
    bullets: [
      'Transparencia para observación clínica.',
      'Comunicación visual con el paciente.',
      'Integración en cabinas de control.',
      'Equilibrio entre visibilidad y blindaje.'
    ],
    metric1Label: 'VISIBILIDAD',
    metric1Value: 'Óptica clínica',
    metric2Label: 'COMPOSICIÓN',
    metric2Value: 'Vidrio con Pb',
    ctaLabel: 'EXPLORA NUESTROS FORMATOS',
    ctaType: 'scroll-catalog',
    stageTag: '02 / 03 · CLARIDAD Y TRANSPARENCIA',
    stageHeadline: 'Visibilidad Óptica Clínica',
    stageFooterLeft: 'Campo de Visión Directo',
    stageFooterRight: 'Cabinas de Control y Diagnóstico'
  },
  {
    index: '03',
    sceneIndex: 2,
    eyebrow: 'SOLUCIONES A MEDIDA · INTEGRACIÓN ESTRUCTURAL',
    titleLight: 'DISEÑADO PARA',
    titleBold: 'CADA PROYECTO.',
    summary:
      'Soluciones en vidrio emplomado para proyectos hospitalarios, clínicas, consultorios y centros de diagnóstico, con diferentes formatos y opciones de medidas personalizadas.',
    bullets: [
      'Formatos estándar y medidas personalizadas.',
      'Integración en muros blindados y cabinas de control.',
      'Para hospitales, clínicas, consultorios y centros de diagnóstico.',
      'Envíos protegidos en caja de madera a todo México.'
    ],
    metric1Label: 'FORMATOS',
    metric1Value: 'A medida',
    metric2Label: 'COBERTURA',
    metric2Value: 'Todo México',
    ctaLabel: 'COTIZA TU VIDRIO EMPLOMADO',
    ctaType: 'custom-configurator',
    stageTag: '03 / 03 · INTEGRACIÓN ARQUITECTÓNICA',
    stageHeadline: 'Soluciones Estándar y a Medida',
    stageFooterLeft: 'Hospitales · Clínicas · Consultorios',
    stageFooterRight: 'Cobertura en Todo México'
  }
];

type GlassThicknessValue = '0.5' | '0.8' | '8' | '10' | '12';
type GlassThicknessTab = 'all' | GlassThicknessValue | 'personalizado';

const THICKNESS_META: Record<
  GlassThicknessValue,
  { pbLabel: string; density: string; order: number }
> = {
  '0.5': { pbLabel: '0.5 mm Pb (Blindaje Ligero)', density: '4.1 g/cm³', order: 0.5 },
  '0.8': { pbLabel: '0.8 mm Pb (Estándar Ligero)', density: '4.15 g/cm³', order: 0.8 },
  '8': { pbLabel: '1.7 – 1.92 mm Pb (8 mm)', density: '4.2 g/cm³', order: 8 },
  '10': { pbLabel: '2.0 – 2.40 mm Pb (10 mm)', density: '4.35 g/cm³', order: 10 },
  '12': { pbLabel: '2.5 – 2.90 mm Pb (12 mm)', density: '4.4 g/cm³', order: 12 }
};

function extractGlassThicknessKey(p: CatalogProduct): GlassThicknessValue {
  const primaryText = `${p.name || ''} ${p.sku || ''} ${p.plainText || ''}`;
  const skuUpper = (p.sku || '').trim().toUpperCase();

  if (/(?:^|[^\d])0[.,]5\s*mm\b/i.test(primaryText) || /^VE0?5/i.test(skuUpper)) {
    return '0.5';
  }
  if (/(?:^|[^\d])0[.,]8\s*mm\b/i.test(primaryText) || /^VE0?8/i.test(skuUpper)) {
    return '0.8';
  }
  if (/(?:^|[^\d.,])12\s*mm\b/i.test(primaryText) || /^VE12/i.test(skuUpper)) {
    return '12';
  }
  if (/(?:^|[^\d.,])10\s*mm\b/i.test(primaryText) || /^VE10/i.test(skuUpper)) {
    return '10';
  }
  if (/(?:^|[^\d.,])8\s*mm\b/i.test(primaryText) || /^VE8/i.test(skuUpper)) {
    return '8';
  }
  return '8';
}

/** Extracts approximate width & height in cm from a product name for proportional visual scale */
function parseDimensionsCm(name: string): { wCm: number; hCm: number; label: string } {
  const meterMatch = name.match(
    /(\d*\.\d+|\d+(?:\.\d+)?)\s*[xX×]\s*(\d*\.\d+|\d+(?:\.\d+)?)\s*m\b/i
  );
  if (meterMatch) {
    const w = Math.round(parseFloat(meterMatch[1]) * 100);
    const h = Math.round(parseFloat(meterMatch[2]) * 100);
    if (w > 0 && h > 0) {
      return { wCm: w, hCm: h, label: `${w} × ${h} cm` };
    }
  }
  const cmMatch = name.match(
    /(\d+(?:\.\d+)?)\s*[xX×]\s*(\d+(?:\.\d+)?)\s*cm\b/i
  );
  if (cmMatch) {
    const w = parseFloat(cmMatch[1]);
    const h = parseFloat(cmMatch[2]);
    if (w > 0 && h > 0) {
      return { wCm: w, hCm: h, label: `${w} × ${h} cm` };
    }
  }
  const inMatch = name.match(
    /(\d+(?:\.\d+)?)\s*["”']?\s*[xX×]\s*(\d+(?:\.\d+)?)\s*["”']?/i
  );
  if (inMatch) {
    const wIn = parseFloat(inMatch[1]);
    const hIn = parseFloat(inMatch[2]);
    if (wIn > 0 && hIn > 0) {
      return {
        wCm: Math.round(wIn * 2.54),
        hCm: Math.round(hIn * 2.54),
        label: `${wIn}" × ${hIn}"`
      };
    }
  }
  return { wCm: 61, hCm: 91, label: '24" × 36"' };
}

export const LeadGlassCampaignLanding: React.FC<LeadGlassCampaignLandingProps> = ({
  onSelectProduct,
  onAddToCart,
  onNavigate
}) => {
  const { products, currency, formatPrice, getGlassPricePerM2Mxn } = useCatalog();
  const [heroPreset, setHeroPreset] = useState<HeroPreset>(HERO_PRESETS[3]);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);
  const [chapterProgress, setChapterProgress] = useState<number>(0.35);
  const chapterRefs = useRef<(HTMLDivElement | null)[]>([]);

  const [thicknessFilter, setThicknessFilter] = useState<GlassThicknessTab>('all');
  const [customThickMm, setCustomThickMm] = useState<GlassThicknessValue>('8');
  const [customWidthCm, setCustomWidthCm] = useState<number>(60);
  const [customHeightCm, setCustomHeightCm] = useState<number>(90);
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const allLeadGlassProducts = useMemo(() => {
    const list = products.filter(
      (p) => p.storePillar === 'vidrios-emplomados' && p.variants.length <= 1
    );
    return [...list].sort((a, b) => {
      const tA = THICKNESS_META[extractGlassThicknessKey(a)].order;
      const tB = THICKNESS_META[extractGlassThicknessKey(b)].order;
      if (tA !== tB) return tA - tB;
      const dA = parseDimensionsCm(a.name);
      const dB = parseDimensionsCm(b.name);
      return dA.wCm * dA.hCm - dB.wCm * dB.hCm;
    });
  }, [products]);

  const filteredGlassProducts = useMemo(() => {
    if (thicknessFilter === 'all') return allLeadGlassProducts;
    if (thicknessFilter === 'personalizado') return [];
    return allLeadGlassProducts.filter(
      (p) => extractGlassThicknessKey(p) === thicknessFilter
    );
  }, [allLeadGlassProducts, thicknessFilter]);

  const [selectedGlass, setSelectedGlass] = useState<CatalogProduct>(
    () =>
      allLeadGlassProducts.find((p) => p.sku === 'VE8C24') ||
      allLeadGlassProducts[0] ||
      products[0]
  );

  // Keep selectedGlass synced when filter or live catalog changes
  useEffect(() => {
    if (filteredGlassProducts.length === 0) return;
    const match = filteredGlassProducts.find((p) => p.id === selectedGlass.id);
    if (match) {
      if (match !== selectedGlass) setSelectedGlass(match);
    } else {
      setSelectedGlass(filteredGlassProducts[0]);
    }
  }, [filteredGlassProducts, selectedGlass]);

  const handleThicknessTabSelect = (tab: GlassThicknessTab) => {
    setThicknessFilter(tab);
    if (tab !== 'all' && tab !== 'personalizado') {
      setCustomThickMm(tab);
    }
  };

  // Sticky scroll observer for Section 02 chapters + continuous scroll progress
  useEffect(() => {
    const handleScroll = () => {
      const viewportCenter = window.innerHeight * 0.48;
      let closestIdx = 0;
      let minDistance = Infinity;
      let closestProg = 0.5;

      chapterRefs.current.forEach((el, idx) => {
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const center = rect.top + rect.height * 0.5;
        const dist = Math.abs(center - viewportCenter);
        if (dist < minDistance) {
          minDistance = dist;
          closestIdx = idx;
          const rawProg = (viewportCenter - rect.top) / Math.max(rect.height, 1);
          closestProg = Math.max(0, Math.min(1, rawProg));
        }
      });

      setActiveChapterIdx(closestIdx);
      setChapterProgress(closestProg);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleExpressWhatsAppQuote = (glass: CatalogProduct) => {
    const record = saveQuoteToCMS({
      type: 'CAMPANA_VIDRIO',
      clientName: 'Especialista / Arquitecto',
      clientCompany: 'Proyecto Radiológico',
      clientPhone: 'WhatsApp Directo',
      clientCity: 'México',
      summary: `Vidrio Emplomado: ${glass.name} (SKU: ${glass.sku || 'STD'})`,
      specs: {
        producto: glass.name,
        sku: glass.sku || 'STD',
        equivalenciaPb: glass.leadEquivalency,
        pesoKg: glass.weight,
        precioMXN: glass.basePrice
      },
      estimatedTotalMXN: glass.basePrice,
      status: 'ENVIADO_WHATSAPP'
    });

    const msg = [
      `Hola *ARXEM®*, me interesa cotizar / adquirir este *Vidrio Emplomado*:`,
      ``,
      `• *Pieza:* ${glass.name}`,
      `• *Atenuación:* ${glass.leadEquivalency}`,
      `• *SKU:* ${glass.sku || 'Estándar'}`,
      `• *Precio Publicado:* $${glass.basePrice.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN`,
      ``,
      `¿Me confirman disponibilidad inmediata para envío en caja de madera?`
    ].join('\n');

    openWhatsAppWithQuote(msg);
  };

  const selectedDims = useMemo(() => parseDimensionsCm(selectedGlass.name), [selectedGlass.name]);
  const activeChapter = STORY_CHAPTERS[activeChapterIdx] || STORY_CHAPTERS[0];

  const isCustomMode =
    thicknessFilter === 'personalizado' || filteredGlassProducts.length === 0;
  const effectiveCustomThick: GlassThicknessValue =
    thicknessFilter !== 'all' && thicknessFilter !== 'personalizado'
      ? thicknessFilter
      : customThickMm;
  const clampedCustomW = Math.max(15, Math.min(240, Number(customWidthCm) || 60));
  const clampedCustomH = Math.max(15, Math.min(120, Number(customHeightCm) || 90));
  const customAreaM2 = Math.max(0.05, (clampedCustomW / 100) * (clampedCustomH / 100));
  const customThickMeta = THICKNESS_META[effectiveCustomThick];
  const customUnitWeightKg = Math.max(
    1.2,
    Number(
      (
        (clampedCustomW *
          clampedCustomH *
          (customThickMeta.order / 10) *
          4.25) /
        1000
      ).toFixed(1)
    )
  );
  const customRatePerM2 = getGlassPricePerM2Mxn(customThickMeta.order);
  const customEstPriceMxn = Math.max(2500, Math.round(customAreaM2 * customRatePerM2));

  const handleCustomWhatsAppQuote = () => {
    const wIn = (clampedCustomW / 2.54).toFixed(1);
    const hIn = (clampedCustomH / 2.54).toFixed(1);
    saveQuoteToCMS({
      type: 'VIDRIO_PERSONALIZADO',
      clientName: 'Especialista / Arquitecto',
      clientCompany: 'Proyecto Radiológico',
      clientPhone: 'WhatsApp Directo',
      clientCity: 'México',
      summary: `Vidrio Emplomado Personalizado ${clampedCustomW}×${clampedCustomH} cm · ${effectiveCustomThick} mm`,
      specs: {
        espesorMm: customThickMeta.order,
        equivalenciaPb: customThickMeta.pbLabel,
        anchoCm: clampedCustomW,
        altoCm: clampedCustomH,
        areaM2: Number(customAreaM2.toFixed(3)),
        pesoKg: customUnitWeightKg,
        precioAproxMXN: customEstPriceMxn
      },
      estimatedTotalMXN: customEstPriceMxn,
      status: 'ENVIADO_WHATSAPP'
    });

    const msg = [
      `Hola *ARXEM®*, solicito cotización de *Vidrio Emplomado a Medida (${effectiveCustomThick} mm)*:`,
      ``,
      `• *Grosor Seleccionado:* ${effectiveCustomThick} mm (${customThickMeta.pbLabel})`,
      `• *Medidas:* ${clampedCustomW} × ${clampedCustomH} cm (${wIn}" × ${hIn}")`,
      `• *Área Óptica:* ${customAreaM2.toFixed(2)} m²`,
      `• *Peso Estimado:* ${customUnitWeightKg} kg`,
      `• *Inversión Aproximada:* $${customEstPriceMxn.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN`,
      ``,
      `¿Me confirman tiempo de corte y envío en caja de madera?`
    ].join('\n');

    openWhatsAppWithQuote(msg);
  };

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117]">
      {/* =====================================================================
          SECTION 01: MONUMENTAL MINIMALIST HERO + 3D ISOMETRIC OPTICAL MONOLITH
      ===================================================================== */}
      <section className="pt-12 pb-24 lg:pt-16 lg:pb-32 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            {/* Left Minimalist Editorial Pitch */}
            <div className="lg:col-span-6 space-y-8">
              <div className="flex items-center gap-3">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF]" />
                <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/45">
                  01 — ÓPTICA DE PROTECCIÓN RADIOLÓGICA · NOM-229
                </span>
              </div>

              <h1
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-4xl sm:text-7xl lg:text-[76px] leading-[0.92] tracking-[-0.035em] uppercase text-[#0D1117]"
              >
                <span className="font-extralight block text-[#0D1117]/50">
                  Claridad Óptica.
                </span>
                <span className="font-extrabold block mt-1">
                  Cero Radiación.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[#0D1117]/60 font-light leading-relaxed max-w-md">
                Cristal de silicato de plomo en espesores de 0.5 mm, 0.8 mm, 8 mm, 10 mm y 12 mm. Medidas estándar en inventario para envío inmediato o corte a medida.
              </p>

              {/* Minimalist Dual CTAs */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <a
                  href="#comparador-escala"
                  className="px-8 py-4 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.18em] transition-all inline-flex items-center gap-2.5"
                >
                  <span>Explorar Medidas</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>

                <button
                  type="button"
                  onClick={() => onNavigate('vidrio-personalizado')}
                  className="px-7 py-4 rounded-full bg-white hover:bg-[#0D1117] text-[#0D1117] hover:text-white border border-[#0D1117]/12 font-mono text-xs uppercase tracking-[0.18em] transition-all inline-flex items-center gap-2"
                >
                  <span>Corte a Medida 3D</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Minimalist 3-Metric Strip */}
              <div className="pt-6 sm:pt-8 border-t border-[#0D1117]/[0.08] grid grid-cols-3 gap-3 sm:gap-6">
                <div>
                  <span
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-xl sm:text-3xl font-extrabold text-[#0D1117] block"
                  >
                    &gt;87%
                  </span>
                  <span className="font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.18em] text-[#0D1117]/40 mt-1 block">
                    Transmisión Luz
                  </span>
                </div>

                <div>
                  <span
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-xl sm:text-3xl font-extrabold text-[#0052FF] block"
                  >
                    2.9 mm Pb
                  </span>
                  <span className="font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.18em] text-[#0D1117]/40 mt-1 block">
                    Máx. Atenuación
                  </span>
                </div>

                <div>
                  <span
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-xl sm:text-3xl font-extrabold text-[#0D1117] block"
                  >
                    21 SKUs
                  </span>
                  <span className="font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.12em] sm:tracking-[0.18em] text-[#0D1117]/40 mt-1 block">
                    Stock Inmediato
                  </span>
                </div>
              </div>
            </div>

            {/* Right Interactive 3D Isometric Prism Pedestal */}
            <div className="lg:col-span-6">
              <div className="relative rounded-[24px] sm:rounded-[32px] bg-white overflow-hidden flex flex-col justify-between">
                {/* Top Spec Readout + Thickness Pills */}
                <div className="p-4 sm:p-6 pb-2 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="pointer-events-none">
                    <span className="font-mono text-[10px] uppercase tracking-[0.18em] sm:tracking-[0.2em] text-[#0D1117]/40 block">
                      MONOLITO ISOMÉTRICO · ESPESOR {heroPreset.thicknessMm} MM
                    </span>
                    <span
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-base sm:text-lg font-extrabold text-[#0D1117] mt-0.5 block"
                    >
                      {heroPreset.pb} · {heroPreset.density}
                    </span>
                  </div>

                  <div className="inline-flex flex-wrap p-1 rounded-full bg-[#F7F7F4] border border-[#0D1117]/[0.08] self-start sm:self-auto">
                    {HERO_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setHeroPreset(p)}
                        className={`px-2.5 sm:px-3 py-1 rounded-full font-mono text-[10px] uppercase tracking-[0.1em] sm:tracking-[0.12em] transition-all ${heroPreset.id === p.id
                            ? 'bg-[#0D1117] text-white font-semibold'
                            : 'text-[#0D1117]/50 hover:text-[#0D1117]'
                          }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 60fps 3D Isometric Canvas */}
                <div className="relative h-[240px] sm:h-[340px]">
                  <IsometricOpticalMonolith preset={heroPreset} />
                </div>

                {/* Bottom Legend */}
                <div className="pointer-events-none px-4 sm:px-6 pb-4 sm:pb-5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#0D1117]/40">
                  <div className="flex flex-wrap items-center gap-3 sm:gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-500" />
                      Fotones RX
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#0052FF]" />
                      0.00 µSv/h Operador
                    </span>
                  </div>
                  <span>Silicato PbO 55%</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 02: STICKY-SCROLL STORYTELLING — 3 ATRIBUTOS & ESCENAS ISOMÉTRICAS
      ===================================================================== */}
      <section className="py-24 lg:py-32 border-b border-[#0D1117]/[0.08]">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          {/* Section Header */}
          <div className="pb-16 border-b border-[#0D1117]/[0.08] flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/40 block mb-3">
                02 — ATRIBUTOS TÉCNICOS Y COMERCIALES
              </span>
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-4xl sm:text-6xl leading-[0.94] tracking-[-0.03em] uppercase text-[#0D1117]"
              >
                <span className="font-extralight block text-[#0D1117]/55">
                  Protección, Óptica
                </span>
                <span className="font-extrabold block mt-1">
                  e Integración.
                </span>
              </h2>
            </div>

            <p className="text-sm text-[#0D1117]/55 max-w-sm font-light">
              Recorre los tres pilares de ingeniería de nuestros vidrios emplomados mientras avanzas por la página.
            </p>
          </div>

          {/* Sticky Scroll Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-start pt-10 sm:pt-12">
            {/* Left Scrolling Chapters */}
            <div className="lg:col-span-5 space-y-14 lg:space-y-28 lg:py-16">
              {STORY_CHAPTERS.map((chap, idx) => {
                const isActive = idx === activeChapterIdx;
                return (
                  <div
                    key={chap.index}
                    ref={(el) => {
                      chapterRefs.current[idx] = el;
                    }}
                    className={`transition-all duration-700 space-y-6 ${
                      isActive ? 'opacity-100 translate-y-0' : 'opacity-100 lg:opacity-25'
                    }`}
                  >
                    <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.2em] text-[#0052FF]">
                      <span>{chap.index} / 03</span>
                      <span>·</span>
                      <span>{chap.eyebrow}</span>
                    </div>

                    <h3
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-3xl sm:text-5xl leading-[0.96] tracking-[-0.03em] uppercase text-[#0D1117]"
                    >
                      <span className="font-extralight block text-[#0D1117]/55">
                        {chap.titleLight}
                      </span>
                      <span className="font-extrabold block mt-1">
                        {chap.titleBold}
                      </span>
                    </h3>

                    <p className="text-sm sm:text-base text-[#0D1117]/60 font-light leading-relaxed max-w-md">
                      {chap.summary}
                    </p>

                    {/* Technical Attribute Bullets */}
                    <ul className="space-y-2.5 pt-1 max-w-md">
                      {chap.bullets.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-2.5 text-xs sm:text-sm text-[#0D1117]/75 font-light"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF] mt-1.5 shrink-0" />
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>

                    {/* Minimalist 2-Metric Hairline Row */}
                    <div className="grid grid-cols-2 gap-6 pt-4 border-t border-[#0D1117]/[0.08]">
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D1117]/40 block">
                          {chap.metric1Label}
                        </span>
                        <span
                          style={{ fontFamily: "'Outfit', sans-serif" }}
                          className="text-2xl font-extrabold text-[#0D1117] mt-0.5 block"
                        >
                          {chap.metric1Value}
                        </span>
                      </div>
                      <div>
                        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D1117]/40 block">
                          {chap.metric2Label}
                        </span>
                        <span
                          style={{ fontFamily: "'Outfit', sans-serif" }}
                          className="text-2xl font-extrabold text-[#0052FF] mt-0.5 block"
                        >
                          {chap.metric2Value}
                        </span>
                      </div>
                    </div>

                    <div className="pt-2">
                      {chap.ctaType === 'scroll-catalog' ? (
                        <a
                          href="#comparador-escala"
                          onClick={() => setThicknessFilter('all')}
                          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[#0D1117] hover:text-[#0052FF] transition-colors"
                        >
                          <span>{chap.ctaLabel}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onNavigate('vidrio-personalizado')}
                          className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-[#0D1117] hover:text-[#0052FF] transition-colors"
                        >
                          <span>{chap.ctaLabel}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Sticky Visual Stage with Crossfade Dissolve */}
            <div className="lg:col-span-7 lg:sticky lg:top-24">
              <div className="relative aspect-[4/3.6] sm:aspect-[4/3.4] rounded-[24px] sm:rounded-[32px] bg-white overflow-hidden p-5 sm:p-8 flex flex-col justify-between">
                {/* Single-line Sculptural Background SVG that morphs per chapter */}
                <svg
                  viewBox="0 0 600 500"
                  fill="none"
                  className="pointer-events-none absolute inset-0 w-full h-full select-none"
                >
                  <g transform="translate(300, 250)">
                    <circle
                      r={160 + activeChapterIdx * 22}
                      stroke="#0D1117"
                      strokeOpacity="0.05"
                      strokeWidth="1"
                      className="transition-all duration-700"
                    />
                    <circle
                      r={115 + activeChapterIdx * 15}
                      stroke="#0052FF"
                      strokeOpacity="0.14"
                      strokeWidth="1"
                      strokeDasharray="6 10"
                      className="transition-all duration-700"
                    />
                  </g>
                </svg>

                {/* Top Bar inside Sticky Canvas */}
                <div className="relative z-20 flex items-center justify-between">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`head-${activeChapter.index}`}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D1117]/40 block">
                        {activeChapter.stageTag}
                      </span>
                      <span
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                        className="text-xl font-extrabold text-[#0D1117]"
                      >
                        {activeChapter.stageHeadline}
                      </span>
                    </motion.div>
                  </AnimatePresence>

                  <div className="flex items-center gap-1.5">
                    {STORY_CHAPTERS.map((c, i) => (
                      <button
                        key={c.index}
                        type="button"
                        aria-label={`Ir al capítulo ${c.index}`}
                        onClick={() => {
                          if (window.innerWidth < 1024) {
                            setActiveChapterIdx(i);
                            return;
                          }
                          chapterRefs.current[i]?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'center'
                          });
                        }}
                        className={`h-1.5 rounded-full transition-all duration-500 ${
                          i === activeChapterIdx
                            ? 'w-8 bg-[#0052FF]'
                            : 'w-2 bg-[#0D1117]/15 hover:bg-[#0D1117]/35'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Center 3D Isometric Canvas with Smooth Desvanecido Crossfade */}
                <div className="relative z-10 flex-1 my-2 min-h-[260px]">
                  <AnimatePresence initial={false}>
                    <motion.div
                      key={activeChapter.index}
                      initial={{ opacity: 0, scale: 0.97, filter: 'blur(6px)' }}
                      animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                      exit={{ opacity: 0, scale: 1.02, filter: 'blur(6px)' }}
                      transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                      className="absolute inset-0"
                    >
                      <StoryChapterIsometricStage
                        sceneIndex={activeChapter.sceneIndex}
                        chapterProgress={chapterProgress}
                      />
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Bottom Bar inside Sticky Canvas */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`foot-${activeChapter.index}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.3 }}
                    className="relative z-20 flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D1117]/45 pt-3 border-t border-[#0D1117]/[0.06]"
                  >
                    <span>{activeChapter.stageFooterLeft}</span>
                    <span>{activeChapter.stageFooterRight}</span>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 03: INTERACTIVE ARCHITECTURAL SCALE COMPARATOR & QUICK BUY
      ===================================================================== */}
      <section
        id="comparador-escala"
        className="py-24 lg:py-32 border-b border-[#0D1117]/[0.08]"
      >
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          {/* Header + Minimalist Origin Filter Pills */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-[#0D1117]/[0.08]">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/40 block mb-3">
                03 — COMPARADOR DE ESCALA ARQUITECTÓNICA
              </span>
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-4xl sm:text-6xl leading-[0.94] tracking-[-0.03em] uppercase text-[#0D1117]"
              >
                <span className="font-extralight block text-[#0D1117]/55">
                  Selecciona tu
                </span>
                <span className="font-extrabold block mt-1">
                  Medida en Escala.
                </span>
              </h2>
            </div>

            {/* Thickness & Custom Filter Pills */}
            <div className="inline-flex flex-wrap p-1.5 rounded-3xl lg:rounded-full bg-white border border-[#0D1117]/[0.08] self-start lg:self-auto gap-1">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: '0.5', label: '0.5 mm' },
                  { id: '0.8', label: '0.8 mm' },
                  { id: '8', label: '8 mm' },
                  { id: '10', label: '10 mm' },
                  { id: '12', label: '12 mm' },
                  { id: 'personalizado', label: 'Personalizado' }
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleThicknessTabSelect(tab.id)}
                  className={`px-3.5 py-2 rounded-full font-mono text-[11px] uppercase tracking-[0.12em] transition-all ${
                    thicknessFilter === tab.id
                      ? tab.id === 'personalizado'
                        ? 'bg-[#0052FF] text-white font-semibold'
                        : 'bg-[#0D1117] text-white font-semibold'
                      : 'text-[#0D1117]/55 hover:text-[#0D1117]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Horizontal Size Scrubber Pills (Standard Matching Sizes) */}
          {!isCustomMode ? (
            <div className="py-5 sm:py-6 border-b border-[#0D1117]/[0.08] overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-2 min-w-max">
                {filteredGlassProducts.map((glass) => {
                  const dims = parseDimensionsCm(glass.name);
                  const thickKey = extractGlassThicknessKey(glass);
                  const active = glass.id === selectedGlass.id;
                  return (
                    <button
                      key={glass.id}
                      type="button"
                      onClick={() => setSelectedGlass(glass)}
                      className={`px-4 py-2.5 rounded-full font-mono text-xs transition-all flex items-center gap-2 ${
                        active
                          ? 'bg-[#0052FF] text-white font-semibold shadow-sm'
                          : 'bg-white text-[#0D1117]/70 hover:text-[#0D1117]'
                      }`}
                    >
                      <span>{dims.label}</span>
                      <span
                        className={`text-[10px] ${
                          active ? 'text-white/80' : 'text-[#0D1117]/35'
                        }`}
                      >
                        · {thickKey}mm{glass.sku ? ` · ${glass.sku}` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="py-5 border-b border-[#0D1117]/[0.08] flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-xs uppercase tracking-[0.16em] text-[#0052FF] font-semibold">
                CORTE ESPECIAL Y ESPESORES A MEDIDA · {effectiveCustomThick} MM
              </span>
              <span className="font-mono text-[11px] text-[#0D1117]/55">
                Ajusta ancho, alto y grosor para cotizar tu pieza al milímetro
              </span>
            </div>
          )}

          {/* Split Interactive Stage: Left Proportional Scale Visualizer + Right Purchase/Custom Monolith */}
          <div className="pt-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
            {/* Left Proportional Control-Room Window Scale Stage (Cols 1-7) */}
            <div className="lg:col-span-7">
              <div className="relative aspect-[4/3.4] sm:aspect-[4/3.3] rounded-[24px] sm:rounded-[32px] bg-white p-5 sm:p-12 flex flex-col justify-between overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] sm:text-[10px] uppercase tracking-[0.14em] sm:tracking-[0.2em] text-[#0D1117]/40">
                  <span>ESCALA FRENTE A MURO DE CONTROL (2.10 M)</span>
                  <span className="text-[#0052FF] font-semibold shrink-0">
                    {isCustomMode
                      ? `${clampedCustomW} × ${clampedCustomH} CM`
                      : `${selectedDims.wCm} × ${selectedDims.hCm} CM`}
                  </span>
                </div>

                {/* Proportional Viewport Canvas */}
                <div className="relative flex-1 my-4 flex items-center justify-center">
                  {/* Reference Wall Elevation Outline */}
                  <div className="relative w-full h-full max-w-[460px] max-h-[280px] border border-dashed border-[#0D1117]/15 rounded-2xl flex items-center justify-center">
                    <span className="absolute -top-5 left-3 font-mono text-[9px] uppercase tracking-[0.18em] text-[#0D1117]/30">
                      Vano Muro Radiológico
                    </span>

                    {/* Dynamically Scaled Glass Window Pane */}
                    <motion.div
                      key={
                        isCustomMode
                          ? `custom-${effectiveCustomThick}`
                          : selectedGlass.id
                      }
                      initial={{ opacity: 0.6, scale: 0.94 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                      style={{
                        width: `${Math.min(
                          88,
                          Math.max(
                            22,
                            ((isCustomMode ? clampedCustomW : selectedDims.wCm) /
                              135) *
                              100
                          )
                        )}%`,
                        height: `${Math.min(
                          86,
                          Math.max(
                            22,
                            ((isCustomMode ? clampedCustomH : selectedDims.hCm) /
                              190) *
                              100
                          )
                        )}%`
                      }}
                      className="relative rounded-xl border-2 border-[#0052FF] bg-gradient-to-br from-[#0052FF]/[0.10] via-amber-400/[0.08] to-[#0052FF]/[0.18] shadow-[0_20px_50px_-15px_rgba(0,82,255,0.22)] flex flex-col items-center justify-center p-3 text-center"
                    >
                      <span
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                        className="font-extrabold text-sm sm:text-base text-[#0D1117]"
                      >
                        {isCustomMode
                          ? `${clampedCustomW} × ${clampedCustomH} cm`
                          : selectedDims.label}
                      </span>
                      <span className="font-mono text-[10px] text-[#0D1117]/55">
                        {isCustomMode
                          ? `${effectiveCustomThick} mm · Corte a medida`
                          : `${selectedDims.wCm} × ${selectedDims.hCm} cm · ${extractGlassThicknessKey(selectedGlass)} mm`}
                      </span>
                    </motion.div>
                  </div>

                  {/* Studio Cutout Floating Preview in Bottom-Right Corner */}
                  <img
                    src="/products/orbit-01-vidrio.png"
                    alt={isCustomMode ? 'Vidrio Emplomado a Medida' : selectedGlass.name}
                    className="hidden sm:block absolute -bottom-2 right-2 w-28 h-28 object-contain drop-shadow-[0_18px_28px_rgba(13,17,23,0.18)] pointer-events-none"
                  />
                </div>

                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D1117]/40 pt-3 border-t border-[#0D1117]/[0.06]">
                  <span>
                    {isCustomMode
                      ? `ESPESOR: ${effectiveCustomThick} MM`
                      : `SKU: ${selectedGlass.sku || 'STD'}`}
                  </span>
                  <span>
                    Masa:{' '}
                    {isCustomMode ? customUnitWeightKg : selectedGlass.weight} kg
                  </span>
                </div>
              </div>
            </div>

            {/* Right Minimalist Spec & Purchase / Custom Monolith (Cols 8-12) */}
            {!isCustomMode ? (
              <div className="lg:col-span-5 space-y-8">
                <div>
                  <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.2em] text-[#0052FF] mb-3">
                    <span>{selectedGlass.leadEquivalency}</span>
                    <span>·</span>
                    <span>
                      GROSOR {extractGlassThicknessKey(selectedGlass)} MM
                    </span>
                    {selectedGlass.sku && (
                      <>
                        <span>·</span>
                        <span>SKU {selectedGlass.sku}</span>
                      </>
                    )}
                  </div>

                  <h3
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#0D1117] leading-[1.08]"
                  >
                    {selectedGlass.name}
                  </h3>
                </div>

                {/* Hairline Spec Rows */}
                <div className="divide-y divide-[#0D1117]/[0.08] border-t border-b border-[#0D1117]/[0.08] text-xs">
                  <div className="py-3.5 flex items-center justify-between gap-3">
                    <span className="font-mono uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#0D1117]/45 shrink-0">
                      Dimensiones Nominales
                    </span>
                    <span className="font-mono font-semibold text-[#0D1117] text-right">
                      {selectedDims.label} ({selectedDims.wCm} ×{' '}
                      {selectedDims.hCm} cm)
                    </span>
                  </div>
                  <div className="py-3.5 flex items-center justify-between gap-3">
                    <span className="font-mono uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#0D1117]/45 shrink-0">
                      Espesor y Equivalencia
                    </span>
                    <span className="font-mono font-semibold text-[#0052FF] text-right">
                      {extractGlassThicknessKey(selectedGlass)} mm ·{' '}
                      {selectedGlass.leadEquivalency}
                    </span>
                  </div>
                  <div className="py-3.5 flex items-center justify-between gap-3">
                    <span className="font-mono uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#0D1117]/45 shrink-0">
                      Peso Físico
                    </span>
                    <span className="font-mono font-semibold text-[#0D1117] text-right">
                      {selectedGlass.weight} kg
                    </span>
                  </div>
                  <div className="py-3.5 flex items-center justify-between gap-3">
                    <span className="font-mono uppercase tracking-[0.14em] sm:tracking-[0.16em] text-[#0D1117]/45 shrink-0">
                      Normativa
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 text-right">
                      Cumple NOM-229-SSA1 COFEPRIS
                    </span>
                  </div>
                </div>

                {/* Price + Direct Actions */}
                <div className="space-y-5">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D1117]/40 block">
                        Precio Neto Publicado
                      </span>
                      <span
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                        className="text-4xl font-extrabold text-[#0D1117] mt-0.5 block tabular-nums"
                      >
                        {formatPrice(selectedGlass.basePrice, {
                          priceUsd: selectedGlass.priceUsd,
                          decimals: 2
                        })}{' '}
                        {currency === 'MXN' && (
                          <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#0D1117]/40 font-normal">
                            MXN
                          </span>
                        )}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectProduct(selectedGlass)}
                      className="font-mono text-xs uppercase tracking-[0.16em] text-[#0052FF] hover:underline"
                    >
                      Ver ficha →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => onAddToCart(selectedGlass)}
                      className="py-4 px-5 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.16em] transition-all flex items-center justify-center gap-2"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Agregar al Carrito</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExpressWhatsAppQuote(selectedGlass)}
                      className="py-4 px-5 rounded-full bg-white hover:bg-[#0D1117] text-[#0D1117] hover:text-white border border-[#0D1117]/15 font-mono text-xs uppercase tracking-[0.16em] transition-all flex items-center justify-center gap-2"
                    >
                      <span>Cotizar WhatsApp</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Minimalist Trust Micro-Row */}
                  <div className="pt-2 flex flex-wrap items-center gap-4 text-[11px] text-[#0D1117]/50">
                    <span className="inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#0052FF]" />
                      Certificado COFEPRIS
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-[#0052FF]" />
                      Caja de Madera Asegurada
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <FileCheck className="w-3.5 h-3.5 text-[#0052FF]" />
                      CFDI 4.0
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              /* Inline Custom & 0.5mm / 0.8mm Quick Configurator */
              <div className="lg:col-span-5 space-y-6 p-7 sm:p-8 rounded-[28px] bg-white border border-[#0D1117]/10 shadow-sm">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0052FF] block mb-1.5">
                    CONFIGURADOR RÁPIDO A MEDIDA
                  </span>
                  <h3
                    style={{ fontFamily: "'Outfit', sans-serif" }}
                    className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0D1117]"
                  >
                    Vidrio Emplomado {effectiveCustomThick} mm
                  </h3>
                  <p className="text-xs text-[#0D1117]/60 mt-1">
                    {customThickMeta.pbLabel} · Densidad {customThickMeta.density}
                  </p>
                </div>

                {/* Thickness Selector inside Custom Card */}
                <div>
                  <label className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D1117]/50 block mb-2">
                    Selecciona el Grosor
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(['0.5', '0.8', '8', '10', '12'] as const).map((tVal) => (
                      <button
                        key={tVal}
                        type="button"
                        onClick={() => {
                          setCustomThickMm(tVal);
                          if (thicknessFilter !== 'personalizado') {
                            setThicknessFilter(tVal);
                          }
                        }}
                        className={`px-3 py-1.5 rounded-full font-mono text-[11px] font-semibold transition-all ${
                          effectiveCustomThick === tVal
                            ? 'bg-[#0D1117] text-white'
                            : 'bg-[#F7F7F4] text-[#0D1117]/65 hover:text-[#0D1117]'
                        }`}
                      >
                        {tVal} mm
                      </button>
                    ))}
                  </div>
                </div>

                {/* Width & Height Inputs */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D1117]/50 block">
                      Ancho (cm)
                    </label>
                    <input
                      type="number"
                      min={15}
                      max={240}
                      value={customWidthCm}
                      onChange={(e) =>
                        setCustomWidthCm(parseFloat(e.target.value) || 60)
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 font-mono text-sm font-bold text-[#0D1117] focus:border-[#0052FF] focus:outline-none"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D1117]/50 block">
                      Alto (cm)
                    </label>
                    <input
                      type="number"
                      min={15}
                      max={120}
                      value={customHeightCm}
                      onChange={(e) =>
                        setCustomHeightCm(parseFloat(e.target.value) || 90)
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 font-mono text-sm font-bold text-[#0D1117] focus:border-[#0052FF] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Summary Readout */}
                <div className="p-4 rounded-2xl bg-[#F7F7F4] border border-[#0D1117]/[0.08] flex items-baseline justify-between gap-4">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D1117]/45 block">
                      Inversión Aproximada ({customAreaM2.toFixed(2)} m²)
                    </span>
                    <span
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-3xl font-extrabold text-[#0D1117] mt-0.5 block tabular-nums"
                    >
                      {formatPrice(customEstPriceMxn, {
                        decimals: 2,
                        showCode: true
                      })}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#0D1117]/50">
                    {customUnitWeightKg} kg
                  </span>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleCustomWhatsAppQuote}
                    className="w-full py-4 px-5 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.16em] transition-all flex items-center justify-center gap-2"
                  >
                    <span>Cotizar esta Medida por WhatsApp</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onNavigate('vidrio-personalizado')}
                    className="w-full py-3 px-4 rounded-full bg-[#F7F7F4] hover:bg-[#0D1117]/10 text-[#0D1117] font-mono text-[11px] uppercase tracking-[0.14em] transition-all flex items-center justify-center gap-2"
                  >
                    <span>Abrir Configurador 3D Completo</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION 04: FRAMELESS ARCHITECTURAL INDEX TABLE (ALL 21 SIZES)
      ===================================================================== */}
      <section className="py-24 lg:py-32">
        <div className="max-w-[1380px] mx-auto px-6 sm:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-10 border-b border-[#0D1117]/[0.08]">
            <div>
              <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#0D1117]/40 block mb-2">
                04 — ÍNDICE TÉCNICO COMPLETO ({filteredGlassProducts.length} MEDIDAS)
              </span>
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-3xl sm:text-5xl tracking-[-0.03em] uppercase text-[#0D1117]"
              >
                <span className="font-extralight text-[#0D1117]/55">Archivo </span>
                <span className="font-extrabold">de Medidas.</span>
              </h2>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('vidrio-personalizado')}
              className="font-mono text-xs uppercase tracking-[0.18em] text-[#0052FF] hover:underline inline-flex items-center gap-1.5"
            >
              <span>¿Necesitas un corte especial? Ir al Configurador 3D</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Hairline Architectural Index Table */}
          <div className="divide-y divide-[#0D1117]/[0.08] border-b border-[#0D1117]/[0.08]">
            {(filteredGlassProducts.length > 0
              ? filteredGlassProducts
              : allLeadGlassProducts
            ).map((glass, idx) => {
              const dims = parseDimensionsCm(glass.name);
              const isAdded = justAddedId === glass.id;
              return (
                <div
                  key={glass.id}
                  onClick={() => onSelectProduct(glass)}
                  className="group cursor-pointer py-4 sm:py-5 px-2 sm:px-3 hover:bg-white/80 transition-colors grid grid-cols-12 items-center gap-2 sm:gap-4"
                >
                  <div className="col-span-2 sm:col-span-1 font-mono text-xs text-[#0D1117]/35">
                    {String(idx + 1).padStart(2, '0')}
                  </div>

                  <div className="col-span-10 sm:col-span-5">
                    <div
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="font-bold text-sm sm:text-base text-[#0D1117] group-hover:text-[#0052FF] transition-colors"
                    >
                      {glass.name}
                    </div>
                    <div className="font-mono text-[11px] text-[#0D1117]/40">
                      SKU: {glass.sku || 'STD'} · {dims.wCm} × {dims.hCm} cm
                    </div>
                  </div>

                  <div className="col-span-5 sm:col-span-2 font-mono text-[11px] sm:text-xs text-[#0052FF] truncate">
                    {glass.leadEquivalency}
                  </div>

                  <div className="col-span-2 sm:col-span-2 font-mono text-[11px] sm:text-xs text-[#0D1117]/50">
                    {glass.weight} kg
                  </div>

                  <div className="col-span-5 sm:col-span-2 flex items-center justify-end gap-2 sm:gap-3">
                    <span
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="font-extrabold text-sm sm:text-base text-[#0D1117] tabular-nums"
                    >
                      {formatPrice(glass.basePrice, {
                        priceUsd: glass.priceUsd,
                        decimals: 0
                      })}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToCart(glass);
                        setJustAddedId(glass.id);
                        setTimeout(() => setJustAddedId(null), 1400);
                      }}
                      className={`w-9 h-9 rounded-full flex items-center justify-center transition-all shrink-0 ${isAdded
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white group-hover:bg-[#0D1117] group-hover:text-white text-[#0D1117]'
                        }`}
                      aria-label={`Agregar ${glass.name}`}
                    >
                      {isAdded ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
