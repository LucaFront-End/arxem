import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FileDown, X, CheckCircle2, ArrowUpRight } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { saveQuoteToCMS } from '../data/taxonomyData';
import { syncArxemLeadAndQuote } from '../lib/wixVisitorSession';
import { downloadArxemCatalogPdf } from '../lib/catalogPdf';
import {
  sanitizeNameInput,
  sanitizeEmailInput,
  sanitizePhoneInput,
  sanitizeCityInput,
  validateLeadContact
} from '../lib/leadValidation';
import type { ActiveRoute } from './Navbar';

const DISMISSED_KEY = 'arxem_catalog_dismissed';
const CLAIMED_KEY = 'arxem_catalog_claimed';
const CALC_LEAD_STORAGE_KEY = 'arxem_calc_lead_v1';

interface CatalogDownloadPopupProps {
  activeRoute: ActiveRoute;
  isCartOpen: boolean;
}

export const CatalogDownloadPopup: React.FC<CatalogDownloadPopupProps> = ({
  activeRoute,
  isCartOpen
}) => {
  const { products, currency, formatPrice } = useCatalog();
  const [isOpen, setIsOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Prefill visitor data if entered previously in calculators or chat
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(CALC_LEAD_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        clientName?: string;
        clientPhone?: string;
        clientEmail?: string;
        clientCity?: string;
      };
      setName((prev) => prev || parsed.clientName || '');
      setPhone((prev) => prev || parsed.clientPhone || '');
      setEmail((prev) => prev || parsed.clientEmail || '');
      setCity((prev) => prev || parsed.clientCity || '');
    } catch {
      // Ignore storage access errors
    }
  }, [isOpen]);

  // Auto-open once after 4.5 seconds unless previously claimed/dismissed
  useEffect(() => {
    if (
      activeRoute === 'thank-you' ||
      activeRoute === 'demo-tipografia' ||
      activeRoute === 'cuenta' ||
      activeRoute === 'politica-envios' ||
      activeRoute === 'politica-devoluciones' ||
      activeRoute === 'aviso-privacidad'
    )
      return;
    try {
      const dismissed = window.localStorage.getItem(DISMISSED_KEY) === 'true';
      const claimed = window.localStorage.getItem(CLAIMED_KEY) === 'true';
      if (!dismissed && !claimed) {
        const timer = window.setTimeout(() => {
          setIsOpen(true);
        }, 4500);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // Ignore storage access errors
    }
  }, [activeRoute]);

  // Hide catalog trigger pill while chat widget is expanded
  useEffect(() => {
    const onChatToggle = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      setIsChatOpen(Boolean(detail?.open));
    };
    window.addEventListener('arxem:chat-toggle', onChatToggle);
    return () => window.removeEventListener('arxem:chat-toggle', onChatToggle);
  }, []);

  // Allow footer or other triggers to open the catalog popup anytime
  useEffect(() => {
    const onOpenTrigger = () => {
      setErrorMsg('');
      setIsOpen(true);
    };
    window.addEventListener('arxem-open-catalog-popup', onOpenTrigger);
    return () =>
      window.removeEventListener('arxem-open-catalog-popup', onOpenTrigger);
  }, []);

  const handleClose = () => {
    setIsOpen(false);
    try {
      window.localStorage.setItem(DISMISSED_KEY, 'true');
    } catch {
      // Ignore storage access errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { valid, errors, cleaned } = validateLeadContact({
      name,
      email,
      phone,
      city
    });
    if (!valid) {
      setErrorMsg(
        errors.name ||
          errors.email ||
          errors.phone ||
          errors.city ||
          'Por favor completa nombre, correo válido, teléfono de 10 dígitos y ciudad.'
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const prevRaw = window.sessionStorage.getItem(CALC_LEAD_STORAGE_KEY);
      const prev = prevRaw
        ? (JSON.parse(prevRaw) as Record<string, string>)
        : {};
      window.sessionStorage.setItem(
        CALC_LEAD_STORAGE_KEY,
        JSON.stringify({
          ...prev,
          clientName: cleaned.name,
          clientPhone: cleaned.phone,
          clientEmail: cleaned.email,
          clientCity: cleaned.city
        })
      );
    } catch {
      // Ignore storage errors
    }

    const record = saveQuoteToCMS({
      type: 'DESCARGA_CATALOGO',
      clientName: cleaned.name,
      clientPhone: cleaned.phone,
      clientEmail: cleaned.email,
      clientCity: cleaned.city,
      clientCompany: 'Descarga Catálogo PDF',
      summary: `Descarga de Catálogo ARXEM (${cleaned.city})`,
      specs: {
        origen: 'popup-descarga-catalogo',
        ciudad: cleaned.city,
        moneda: currency
      },
      estimatedTotalMXN: 0,
      status: 'GUARDADO_EN_CMS'
    });

    try {
      await syncArxemLeadAndQuote(record.id, {
        action: 'create',
        folio: record.id,
        quoteType: 'DESCARGA_CATALOGO',
        clientName: cleaned.name,
        clientPhone: cleaned.phone,
        clientEmail: cleaned.email,
        clientCity: cleaned.city,
        clientCompany: 'Descarga de Catálogo',
        summary: `Descarga de Catálogo Técnico (${cleaned.city})`,
        status: 'GUARDADO_EN_CMS',
        estimatedTotalMXN: 0,
        specs: {
          origen: 'popup-descarga-catalogo',
          ciudad: cleaned.city
        }
      });
    } catch {
      // Continue PDF download smoothly even if network sync is busy
    }

    downloadArxemCatalogPdf(products, { formatPrice, currency });
    setSubmitting(false);
    setDownloaded(true);

    try {
      window.localStorage.setItem(CLAIMED_KEY, 'true');
    } catch {
      // Ignore storage errors
    }
  };

  return (
    <>
      {/* Subtle Bottom-Left Trigger Pill when modal, cart & chat are closed */}
      {!isOpen && !isCartOpen && !isChatOpen && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9, duration: 0.3 }}
          onClick={() => {
            setErrorMsg('');
            setIsOpen(true);
          }}
          className="fixed bottom-[max(0.875rem,env(safe-area-inset-bottom))] left-3 sm:bottom-6 sm:left-6 z-40 inline-flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 rounded-full bg-white/95 backdrop-blur-md border border-[#0D1117]/15 shadow-lg hover:border-[#0052FF] hover:text-[#0052FF] text-[#0D1117] font-display font-bold text-[11px] sm:text-xs tracking-tight transition-all"
          aria-label="Descarga nuestro catálogo"
        >
          <span className="w-6 h-6 rounded-full bg-[#0D1117] text-white flex items-center justify-center shrink-0">
            <FileDown className="w-3.5 h-3.5" />
          </span>
          <span className="sm:hidden">Catálogo PDF</span>
          <span className="hidden sm:inline">Descargar Catálogo</span>
        </motion.button>
      )}

      {/* Popup Modal */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-[1005] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClose}
              className="fixed inset-0 bg-[#0D1117]/55 backdrop-blur-sm"
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-md max-h-[90dvh] flex flex-col rounded-[28px] bg-white border border-[#0D1117]/12 shadow-2xl overflow-hidden"
            >
              {/* Architectural Obsidian Header Bar */}
              <div className="px-6 py-4 bg-[#0D1117] text-white flex items-center justify-between shrink-0">
                <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#60A5FA] font-semibold">
                  CATÁLOGO TÉCNICO ARXEM®
                </span>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Cerrar ventana"
                  className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 sm:p-7 overflow-y-auto overscroll-contain">
                {!downloaded ? (
                  <>
                    <h3
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-2xl font-extrabold tracking-tight text-[#0D1117]"
                    >
                      Descarga nuestro catálogo
                    </h3>
                    <p className="text-xs sm:text-sm text-[#0D1117]/65 mt-1.5 leading-relaxed">
                      Recibe al instante nuestro catálogo completo en PDF con vidrios emplomados, láminas de plomo, protección radiológica y equipos médicos.
                    </p>

                    <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D1117]/55 mb-1">
                          Nombre completo *
                        </label>
                        <input
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(sanitizeNameInput(e.target.value))}
                          placeholder="Nombre completo (solo letras)"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 focus:border-[#0052FF] focus:outline-none text-sm text-[#0D1117]"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D1117]/55 mb-1">
                          Correo electrónico *
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(sanitizeEmailInput(e.target.value))}
                          placeholder="tu@correo.mx"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 focus:border-[#0052FF] focus:outline-none text-sm text-[#0D1117]"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D1117]/55 mb-1">
                          Teléfono / WhatsApp (10 dígitos) *
                        </label>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={10}
                          required
                          value={phone}
                          onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                          placeholder="5512345678"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 focus:border-[#0052FF] focus:outline-none text-sm text-[#0D1117]"
                        />
                      </div>

                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D1117]/55 mb-1">
                          Ciudad *
                        </label>
                        <input
                          type="text"
                          required
                          value={city}
                          onChange={(e) => setCity(sanitizeCityInput(e.target.value))}
                          placeholder="Ciudad y Estado"
                          className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F7F4] border border-[#0D1117]/15 focus:border-[#0052FF] focus:outline-none text-sm text-[#0D1117]"
                        />
                      </div>

                      {errorMsg && (
                        <p className="text-xs font-medium text-red-600">
                          {errorMsg}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full py-3.5 px-5 rounded-full bg-[#0D1117] hover:bg-[#0052FF] disabled:opacity-65 text-white font-display font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg mt-2"
                      >
                        <FileDown className="w-4 h-4" />
                        <span>
                          {submitting
                            ? 'Preparando Catálogo...'
                            : 'Descargar Catálogo PDF'}
                        </span>
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="py-4 text-center space-y-4">
                    <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-700 flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                      <h3
                        style={{ fontFamily: "'Outfit', sans-serif" }}
                        className="text-xl font-extrabold text-[#0D1117]"
                      >
                        ¡Catálogo descargado!
                      </h3>
                      <p className="text-xs sm:text-sm text-[#0D1117]/65 mt-1">
                        Tu catálogo PDF de ARXEM® comenzó a descargarse. Si no inició automáticamente, haz clic abajo.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          downloadArxemCatalogPdf(products, {
                            formatPrice,
                            currency
                          })
                        }
                        className="w-full py-3 px-4 rounded-full bg-[#0052FF] text-white font-display font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2"
                      >
                        <FileDown className="w-4 h-4" />
                        <span>Volver a descargar PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleClose}
                        className="w-full py-2.5 px-4 rounded-full bg-[#F7F7F4] text-[#0D1117]/75 font-mono text-xs uppercase tracking-wider"
                      >
                        Cerrar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
