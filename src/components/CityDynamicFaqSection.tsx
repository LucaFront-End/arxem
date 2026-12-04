import React, { useState } from 'react';
import { ChevronDown, MessageCircle, Ruler, ShieldCheck, ArrowUpRight } from 'lucide-react';
import {
  buildLandingFaqItems,
  formatLandingUbicacion,
  type DynamicLandingEntry,
} from '../lib/landingService';
import { openWhatsAppWithQuote } from '../data/taxonomyData';

interface CityDynamicFaqSectionProps {
  landing: DynamicLandingEntry;
  onOpenCustomGlass: () => void;
  onOpenZonas: () => void;
}

export const CityDynamicFaqSection: React.FC<CityDynamicFaqSectionProps> = ({
  landing,
  onOpenCustomGlass,
  onOpenZonas,
}) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const faqItems = buildLandingFaqItems(landing);
  const ubicacion = formatLandingUbicacion(landing.ciudad, landing.estado);
  const isVidrio = landing.kind === 'vidrio';
  const isLamina = landing.kind === 'lamina';

  return (
    <section
      id="preguntas-frecuentes-ciudad"
      className="relative w-full bg-[#F8F8F7] text-[#0D1117] border-t border-black/10 py-16 sm:py-24 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-5xl mx-auto">
        {/* Dynamic Hook + Dynamic Excerpt Header */}
        <div className="max-w-3xl mb-10 sm:mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-black/10 shadow-xs mb-4">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0055FF]" />
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-black/65">
              Preguntas Frecuentes · {ubicacion}
            </span>
          </div>

          <h2
            style={{ fontFamily: "'Outfit', sans-serif" }}
            className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#0D1117] leading-[1.08]"
          >
            {landing.faqHook}
          </h2>

          <p className="mt-4 text-base sm:text-lg text-black/65 leading-relaxed">
            {landing.faqExcerpt}
          </p>

          {landing.parrafoSeo && (
            <div className="mt-5 p-4 sm:p-5 rounded-2xl bg-white border border-black/[0.08] text-sm text-black/70 leading-relaxed">
              {landing.parrafoSeo}
            </div>
          )}
        </div>

        {/* 5 Preguntas Dinámicas por Ciudad */}
        <div className="space-y-3">
          {faqItems.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.question}
                className={`rounded-2xl border transition-all duration-200 ${
                  isOpen
                    ? 'bg-white border-black/20 shadow-md shadow-black/[0.04]'
                    : 'bg-white/75 border-black/[0.08] hover:border-black/20'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full flex items-center justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 text-left"
                >
                  <div className="flex items-start sm:items-center gap-3.5">
                    <span className="shrink-0 w-7 h-7 rounded-full bg-[#0D1117]/5 text-[11px] font-mono font-bold text-[#0D1117] flex items-center justify-center mt-0.5 sm:mt-0">
                      0{idx + 1}
                    </span>
                    <span
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-base sm:text-lg font-bold text-[#0D1117] leading-snug"
                    >
                      {item.question}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-5 h-5 shrink-0 text-black/45 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#0055FF]' : ''
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 sm:px-6 pb-5 sm:pb-6 pl-14 sm:pl-16">
                    <p className="text-sm sm:text-base text-black/70 leading-relaxed">
                      {item.answer}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* CTA Contextual para la Ciudad */}
        <div className="mt-10 sm:mt-12 p-6 sm:p-8 rounded-3xl bg-[#0D1117] text-white flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-xl">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-blue-400">
              Cobertura Activa en {ubicacion}
            </span>
            <h3
              style={{ fontFamily: "'Outfit', sans-serif" }}
              className="mt-1.5 text-xl sm:text-2xl font-bold text-white"
            >
              {isLamina
                ? `¿Necesitas cuantificar láminas de plomo para tu proyecto en ${landing.ciudad}?`
                : isVidrio
                  ? `¿Necesitas cotizar vidrios emplomados a medida o estándar en ${landing.ciudad}?`
                  : `¿Necesitas cotizar vidrio emplomado o blindaje para un proyecto en ${landing.ciudad}?`}
            </h3>
            <p className="mt-2 text-sm text-white/65">
              {isLamina
                ? 'Te asesoramos con rollos y placas en 0.5 mm, 1.0 mm, 1.5 mm, 2.0 mm o corte especial con entrega asegurada a obra.'
                : 'Te asesoramos con medidas estándar, cortes a la orden, equivalencia en plomo y envío asegurado en caja de madera.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                openWhatsAppWithQuote(
                  isLamina
                    ? `Hola, necesito cotizar láminas de plomo para blindaje radiológico en ${ubicacion}.`
                    : `Hola, necesito cotizar vidrio emplomado para rayos X en ${ubicacion}.`
                )
              }
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full bg-white text-[#0D1117] text-xs font-bold uppercase tracking-wider hover:bg-white/90 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              Cotizar por WhatsApp
            </button>

            <button
              type="button"
              onClick={onOpenCustomGlass}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-white/20 text-white text-xs font-bold uppercase tracking-wider hover:bg-white/10 transition-colors"
            >
              <Ruler className="w-4 h-4 text-blue-400" />
              {isLamina
                ? 'Ir a Calculadora 3D'
                : isVidrio
                  ? 'Configurar Vidrio 3D'
                  : 'Medida Personalizada'}
            </button>

            <button
              type="button"
              onClick={onOpenZonas}
              className="inline-flex items-center gap-1.5 px-4 py-3 text-xs font-medium text-white/75 hover:text-white transition-colors"
            >
              Ver más zonas
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
