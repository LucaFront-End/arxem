import React, { useEffect, useRef, useState } from 'react';
import { Eye, RotateCcw } from 'lucide-react';
import {
  getVisualAssistState,
  resetVisualAssist,
  setVisualAssistState,
  type VisualAssistState,
  type VisualFontScale,
} from '../lib/visualAssist';

interface VisualAssistControlProps {
  variant?: 'floating-left' | 'drawer';
}

const SCALE_OPTIONS: Array<{
  id: VisualFontScale;
  shortLabel: string;
  pctLabel: string;
  title: string;
}> = [
  { id: 'normal', shortLabel: 'Normal', pctLabel: '100%', title: 'Tamaño estándar' },
  { id: 'lg', shortLabel: 'A+', pctLabel: '115%', title: 'Letra grande' },
  { id: 'xl', shortLabel: 'A++', pctLabel: '125%', title: 'Letra extra grande' },
];

export const VisualAssistControl: React.FC<VisualAssistControlProps> = ({
  variant = 'floating-left',
}) => {
  const [state, setState] = useState<VisualAssistState>(() => getVisualAssistState());
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onChanged = (ev: Event) => {
      const detail = (ev as CustomEvent<VisualAssistState>).detail;
      if (detail) {
        setState(detail);
      } else {
        setState(getVisualAssistState());
      }
    };
    window.addEventListener('arxem-visual-assist-changed', onChanged);
    return () => window.removeEventListener('arxem-visual-assist-changed', onChanged);
  }, []);

  useEffect(() => {
    if (!open || variant !== 'floating-left') return;
    const onMouseDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, variant]);

  const isActive = state.scale !== 'normal' || state.highContrast;
  const scaleBadge = state.scale === 'xl' ? '++' : state.scale === 'lg' ? '+' : '';

  if (variant === 'drawer') {
    return (
      <div className="px-3 py-2.5 rounded-2xl bg-[#F7F7F4] border border-[#0D1117]/10 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Eye className="w-3.5 h-3.5 text-[#0052FF]" />
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D1117]/75 font-semibold">
              Apoyo Visual · Tamaño de Letra
            </span>
          </div>
          {isActive && (
            <button
              type="button"
              onClick={() => resetVisualAssist()}
              className="font-mono text-[10px] uppercase tracking-wider text-[#0052FF] font-semibold inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restablecer</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-white p-1 rounded-xl border border-[#0D1117]/10">
          {SCALE_OPTIONS.map((opt) => {
            const active = state.scale === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setVisualAssistState({ scale: opt.id })}
                className={`py-1.5 px-2 rounded-lg text-center transition-all ${
                  active
                    ? 'bg-[#0D1117] text-white font-bold shadow-xs'
                    : 'text-[#1E293B] hover:bg-[#F7F7F4] font-medium'
                }`}
              >
                <span className="block text-xs leading-tight">{opt.shortLabel}</span>
                <span
                  className={`block font-mono text-[9px] leading-tight ${
                    active ? 'text-white/75' : 'text-[#475569]'
                  }`}
                >
                  {opt.pctLabel}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={state.highContrast}
          onClick={() => setVisualAssistState({ highContrast: !state.highContrast })}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-[#0D1117]/10 text-left"
        >
          <div>
            <div className="text-xs font-bold text-[#0D1117]">Contraste Nítido</div>
            <div className="text-[11px] text-[#334155]">Tonos más oscuros para lectura</div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase ${
              state.highContrast
                ? 'bg-[#0052FF] text-white'
                : 'bg-[#0D1117]/10 text-[#334155]'
            }`}
          >
            {state.highContrast ? 'ON' : 'OFF'}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="fixed left-0 top-1/2 -translate-y-1/2 z-[75]">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Apoyo visual: tamaño de letra y contraste"
        aria-expanded={open}
        title="Apoyo Visual (tamaño de texto y contraste)"
        className={`h-11 pl-2.5 pr-3 rounded-r-2xl border border-l-0 text-xs font-bold inline-flex items-center justify-center gap-0.5 transition-all backdrop-blur-md shadow-[0_12px_30px_-8px_rgba(13,17,23,0.18)] ${
          isActive || open
            ? 'bg-[#0052FF] text-white border-[#0052FF]'
            : 'bg-white/95 text-[#0D1117] border-[#0D1117]/15 hover:border-[#0052FF] hover:pl-3.5'
        }`}
      >
        <span className="tracking-tight leading-none inline-flex items-baseline">
          <span className="text-[14px] font-extrabold">A</span>
          <span className="text-[11px] font-semibold">a</span>
        </span>
        {scaleBadge && (
          <span className="font-mono text-[10px] font-extrabold leading-none">
            {scaleBadge}
          </span>
        )}
        {!scaleBadge && state.highContrast && (
          <span className="w-1.5 h-1.5 rounded-full bg-amber-300 ml-0.5" />
        )}
      </button>

      {open && (
        <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2.5 w-[260px] sm:w-[280px] max-w-[calc(100vw-56px)] rounded-2xl bg-white border border-[#0D1117]/12 shadow-[0_24px_60px_-15px_rgba(13,17,23,0.22)] p-3.5 z-50 space-y-3 text-[#0D1117]">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#0D1117]/10">
            <div className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-[#0052FF]" />
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] font-bold text-[#0D1117]">
                Apoyo Visual
              </span>
            </div>
            {isActive && (
              <button
                type="button"
                onClick={() => resetVisualAssist()}
                className="font-mono text-[10px] uppercase tracking-wider text-[#0052FF] font-semibold inline-flex items-center gap-1 hover:underline"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restablecer</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155]">
              Tamaño de Tipografía
            </div>
            <div className="grid grid-cols-3 gap-1.5 bg-[#F7F7F4] p-1 rounded-xl border border-[#0D1117]/10">
              {SCALE_OPTIONS.map((opt) => {
                const active = state.scale === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.title}
                    onClick={() => setVisualAssistState({ scale: opt.id })}
                    className={`py-1.5 px-2 rounded-lg text-center transition-all ${
                      active
                        ? 'bg-[#0D1117] text-white font-bold shadow-xs'
                        : 'text-[#1E293B] hover:bg-white font-medium'
                    }`}
                  >
                    <span className="block text-xs leading-tight">{opt.shortLabel}</span>
                    <span
                      className={`block font-mono text-[9px] leading-tight ${
                        active ? 'text-white/75' : 'text-[#475569]'
                      }`}
                    >
                      {opt.pctLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={state.highContrast}
            onClick={() => setVisualAssistState({ highContrast: !state.highContrast })}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F7F7F4] hover:bg-[#EAE8E1]/60 border border-[#0D1117]/10 text-left transition-colors"
          >
            <div>
              <div className="text-xs font-bold text-[#0D1117]">Contraste Nítido</div>
              <div className="text-[11px] text-[#334155]">Oscurece textos claros</div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full font-mono text-[10px] font-bold uppercase shrink-0 ${
                state.highContrast
                  ? 'bg-[#0052FF] text-white'
                  : 'bg-white border border-[#0D1117]/15 text-[#334155]'
              }`}
            >
              {state.highContrast ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
