import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Database,
  FileText,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Truck
} from 'lucide-react';
import type { ActiveRoute } from '../components/Navbar';
import { buildArxemWhatsAppUrl } from '../data/taxonomyData';
import {
  POLICY_META_BY_ROUTE,
  buildFallbackPolicyDocument,
  fetchPolicyForClient,
  type PolicyRouteSlug,
  type ResolvedPolicyDocument
} from '../lib/wixPolicies';

interface PolicyViewProps {
  policySlug: PolicyRouteSlug;
  onNavigate: (route: ActiveRoute) => void;
}

const POLICY_TABS: Array<{
  slug: PolicyRouteSlug;
  label: string;
  collectionId: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    slug: 'politica-envios',
    label: 'Política de Envíos',
    collectionId: 'Politicadeenvios',
    icon: Truck
  },
  {
    slug: 'politica-devoluciones',
    label: 'Devoluciones y Garantías',
    collectionId: 'Devoluciones',
    icon: RotateCcw
  },
  {
    slug: 'aviso-privacidad',
    label: 'Aviso de Privacidad',
    collectionId: 'Avisodeprivacidad',
    icon: ShieldCheck
  }
];

function sanitizePolicyHtml(raw: string): string {
  return raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
}

function isLikelyHtml(text: string): boolean {
  return /<(?:p|br|ul|ol|li|strong|em|b|i|h[1-6]|div|span|a)\b[^>]*>/i.test(
    text
  );
}

function renderFormattedValue(val: string): React.ReactNode {
  if (/^https?:\/\/\S+$/i.test(val)) {
    return (
      <a
        href={val}
        target="_blank"
        rel="noopener noreferrer"
        className="text-[#0052FF] hover:underline break-all inline-flex items-center gap-1"
      >
        <span>{val}</span>
        <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
      </a>
    );
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val)) {
    return (
      <a
        href={`mailto:${val}`}
        className="text-[#0052FF] hover:underline break-all"
      >
        {val}
      </a>
    );
  }
  return <span className="whitespace-pre-line">{val}</span>;
}

export const PolicyView: React.FC<PolicyViewProps> = ({
  policySlug,
  onNavigate
}) => {
  const [doc, setDoc] = useState<ResolvedPolicyDocument>(() =>
    buildFallbackPolicyDocument(policySlug)
  );
  const [syncing, setSyncing] = useState<boolean>(true);
  const [activeAnchor, setActiveAnchor] = useState<string>('');

  const loadLivePolicy = useCallback(async (slug: PolicyRouteSlug) => {
    setSyncing(true);
    try {
      const live = await fetchPolicyForClient(slug);
      setDoc(live);
      if (live.sections[0]) {
        setActiveAnchor(live.sections[0].id);
      }
    } catch {
      // Keep fallback document visible on network failure
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const fallback = buildFallbackPolicyDocument(policySlug);
    setDoc(fallback);
    if (fallback.sections[0]) {
      setActiveAnchor(fallback.sections[0].id);
    }
    let mounted = true;
    setSyncing(true);
    fetchPolicyForClient(policySlug)
      .then((live) => {
        if (!mounted) return;
        setDoc(live);
        if (live.sections[0]) {
          setActiveAnchor(live.sections[0].id);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (mounted) setSyncing(false);
      });
    return () => {
      mounted = false;
    };
  }, [policySlug]);

  const meta = POLICY_META_BY_ROUTE[policySlug] || doc.meta;

  const scrollToSection = (sectionId: string) => {
    setActiveAnchor(sectionId);
    const el = document.getElementById(`clausula-${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117] pt-6 sm:pt-10 pb-28">
      <div className="max-w-[1320px] mx-auto px-4 sm:px-10">
        {/* Top Breadcrumb + CMS Live Sync Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-[#0D1117]/10">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="group inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#334155] hover:text-[#0D1117] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
            <span>Volver al Inicio</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#0D1117]/10 font-mono text-[10px] uppercase tracking-[0.14em] text-[#334155]">
              <Database className="w-3 h-3 text-[#0052FF]" />
              <span>CMS: {meta.collectionId}</span>
              <span className="text-[#0D1117]/25">·</span>
              <span>{doc.lastUpdatedLabel}</span>
            </span>

            <button
              type="button"
              onClick={() => void loadLivePolicy(policySlug)}
              disabled={syncing}
              title="Consultar última versión en tiempo real desde Wix CMS"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white hover:bg-[#0D1117] hover:text-white border border-[#0D1117]/12 font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D1117] transition-colors disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3 h-3 ${syncing ? 'animate-spin text-[#0052FF]' : ''}`}
              />
              <span>{syncing ? 'Sincronizando...' : 'Actualizar CMS'}</span>
            </button>
          </div>
        </div>

        {/* 3-Policy Switcher Tabs */}
        <div className="pt-6">
          <div
            role="tablist"
            aria-label="Políticas legales y operativas ARXEM"
            className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 p-1.5 rounded-2xl bg-white border border-[#0D1117]/10 shadow-2xs"
          >
            {POLICY_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.slug === policySlug;
              return (
                <button
                  key={tab.slug}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onNavigate(tab.slug)}
                  className={`py-3 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                    isActive
                      ? 'bg-[#0D1117] text-white shadow-xs'
                      : 'text-[#334155] hover:text-[#0D1117] hover:bg-[#F7F7F4]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-[#60A5FA]' : 'text-[#0052FF]'
                    }`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Hero Monograph Header */}
        <header className="pt-10 pb-10 sm:pt-12 sm:pb-12 border-b border-[#0D1117]/10">
          <div className="max-w-4xl space-y-4">
            <div className="inline-flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#0052FF] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0052FF]" />
              <span>{meta.eyebrow}</span>
            </div>

            <h1
              style={{ fontFamily: "'Outfit', sans-serif" }}
              className="text-4xl sm:text-5xl lg:text-[54px] tracking-[-0.035em] leading-[1.04] text-[#0D1117]"
            >
              <span className="font-extralight text-[#1E293B]">
                {meta.thinHeading}{' '}
              </span>
              <span className="font-extrabold">
                {meta.boldHeading}
                <span className="text-[#0052FF]">.</span>
              </span>
            </h1>

            <p className="text-sm sm:text-base text-[#1E293B] leading-relaxed max-w-3xl">
              {meta.summary}
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0052FF]/10 text-[#0052FF] font-mono text-[11px] font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{meta.normBadge}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#0D1117]/10 font-mono text-[11px] text-[#334155]">
                <FileText className="w-3.5 h-3.5 text-[#0D1117]/60" />
                <span>{doc.sections.length} apartados vigentes</span>
              </span>
            </div>
          </div>
        </header>

        {/* Two-Column Editorial Layout: Sticky Index + Dynamic Clauses */}
        <div className="pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Sticky Sidebar: Clause Index + Direct Support */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
            {doc.sections.length > 1 && (
              <nav
                aria-label="Índice de apartados"
                className="p-5 sm:p-6 rounded-[24px] bg-white border border-[#0D1117]/10 shadow-2xs space-y-3"
              >
                <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#475569] font-semibold pb-2 border-b border-[#0D1117]/8">
                  Índice del Documento ({doc.sections.length})
                </div>

                <ul className="space-y-1 max-h-[360px] overflow-y-auto pr-1">
                  {doc.sections.map((sec) => {
                    const active = activeAnchor === sec.id;
                    return (
                      <li key={sec.id}>
                        <button
                          type="button"
                          onClick={() => scrollToSection(sec.id)}
                          className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-all flex items-start gap-2.5 ${
                            active
                              ? 'bg-[#0D1117] text-white font-semibold'
                              : 'text-[#334155] hover:bg-[#F7F7F4] hover:text-[#0D1117]'
                          }`}
                        >
                          <span
                            className={`font-mono text-[10px] mt-0.5 shrink-0 ${
                              active ? 'text-[#60A5FA]' : 'text-[#0052FF]'
                            }`}
                          >
                            {sec.numero}
                          </span>
                          <span className="line-clamp-2 leading-snug">
                            {sec.title}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}

            {/* Official Legal & Logistics Contact Box */}
            <div className="p-5 sm:p-6 rounded-[24px] bg-[#0D1117] text-white space-y-4">
              <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#60A5FA] font-semibold">
                ATENCIÓN DIRECTA · SIN CONMUTADORES
              </div>
              <h2
                style={{ fontFamily: "'Outfit', sans-serif" }}
                className="text-lg font-extrabold tracking-tight"
              >
                ¿Dudas sobre envíos, garantías o datos fiscales?
              </h2>
              <p className="text-xs text-white/75 leading-relaxed">
                Nuestro equipo en Tecámac atiende directamente seguimiento de
                guías, autorizaciones RMA, facturación CFDI 4.0 y solicitudes de
                Derechos ARCO.
              </p>

              <div className="space-y-2.5 pt-1 text-xs">
                <a
                  href="mailto:ventas@arxem.mx"
                  className="flex items-center gap-2.5 text-white/90 hover:text-[#60A5FA] transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <span>ventas@arxem.mx</span>
                </a>
                <a
                  href={buildArxemWhatsAppUrl(
                    `Hola ARXEM®, solicito apoyo respecto a ${meta.shortLabel}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2.5 text-white/90 hover:text-[#60A5FA] transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <span>55 1313 5860 (WhatsApp &amp; Línea Directa)</span>
                </a>
                <div className="flex items-center gap-2.5 text-white/70">
                  <MapPin className="w-4 h-4 text-[#60A5FA] shrink-0" />
                  <span>Tecámac, Estado de México · Lun–Vie 9:00 a 18:00</span>
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('tienda')}
                  className="px-4 py-2 rounded-full bg-white text-[#0D1117] hover:bg-[#0052FF] hover:text-white text-xs font-bold transition-colors"
                >
                  Ir a Tienda
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('contacto')}
                  className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors"
                >
                  Contacto Formal
                </button>
              </div>
            </div>
          </aside>

          {/* Right Main Column: Dynamic Sections from Wix CMS */}
          <div className="lg:col-span-8 space-y-5">
            {doc.sections.map((sec) => {
              const paragraphs =
                sec.contenido && !isLikelyHtml(sec.contenido)
                  ? sec.contenido
                      .split(/\n{2,}/)
                      .map((p) => p.trim())
                      .filter(Boolean)
                  : [];

              return (
                <article
                  key={sec.id}
                  id={`clausula-${sec.id}`}
                  className="scroll-mt-28 p-6 sm:p-8 rounded-[26px] bg-white border border-[#0D1117]/10 shadow-[0_16px_40px_-24px_rgba(13,17,23,0.08)] space-y-4"
                >
                  {/* Section Eyebrow + Title */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#0052FF] font-bold">
                        <span className="px-2 py-0.5 rounded-md bg-[#0052FF]/10">
                          {sec.numero}
                        </span>
                        {sec.subtitulo && (
                          <span className="text-[#475569] font-medium normal-case tracking-normal text-xs">
                            {sec.subtitulo}
                          </span>
                        )}
                      </span>
                      {sec.ultimaActualizacion && (
                        <span className="font-mono text-[10px] text-[#64748B]">
                          {sec.ultimaActualizacion}
                        </span>
                      )}
                    </div>

                    <h2
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-[#0D1117] leading-snug"
                    >
                      {sec.title}
                    </h2>
                  </div>

                  {/* Primary Content (HTML or Multi-Paragraph Text) */}
                  {sec.contenido &&
                    (isLikelyHtml(sec.contenido) ? (
                      <div
                        className="text-sm sm:text-[15px] text-[#1E293B] leading-relaxed space-y-3 [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-bold [&_a]:text-[#0052FF] [&_a]:underline"
                        dangerouslySetInnerHTML={{
                          __html: sanitizePolicyHtml(sec.contenido)
                        }}
                      />
                    ) : (
                      <div className="space-y-3">
                        {paragraphs.map((p, idx) => (
                          <p
                            key={idx}
                            className="text-sm sm:text-[15px] text-[#1E293B] leading-relaxed whitespace-pre-line"
                          >
                            {p}
                          </p>
                        ))}
                      </div>
                    ))}

                  {/* Structured Key Bullet Points */}
                  {sec.bullets.length > 0 && (
                    <ul className="space-y-2.5 pt-1">
                      {sec.bullets.map((bullet, bIdx) => (
                        <li
                          key={bIdx}
                          className="flex items-start gap-2.5 text-sm text-[#1E293B] leading-relaxed"
                        >
                          <span className="w-5 h-5 rounded-full bg-[#0052FF]/10 text-[#0052FF] flex items-center justify-center shrink-0 mt-0.5">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Highlighted Callout Note */}
                  {sec.notaDestacada && (
                    <div className="p-4 rounded-2xl bg-[#0052FF]/[0.05] border border-[#0052FF]/20 text-xs sm:text-sm text-[#0D1117] leading-relaxed">
                      <strong className="font-bold text-[#0052FF] uppercase font-mono text-[10px] tracking-wider block mb-1">
                        Nota Importante
                      </strong>
                      <span>{sec.notaDestacada}</span>
                    </div>
                  )}

                  {/* Dynamic Custom Columns Added in Wix CMS */}
                  {sec.extraFields.length > 0 && (
                    <div className="pt-3 border-t border-[#0D1117]/8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {sec.extraFields.map((field) => (
                        <div
                          key={field.key}
                          className="p-3.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/8 text-xs space-y-1"
                        >
                          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#475569] font-semibold">
                            {field.label}
                          </div>
                          <div className="text-[#0D1117] font-medium leading-relaxed">
                            {renderFormattedValue(field.value)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
