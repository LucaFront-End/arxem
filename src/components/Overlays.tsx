import React, { useState } from 'react';
import {
  X,
  ShoppingBag,
  Trash2,
  PhoneCall,
  Database,
  ArrowUpRight,
  Code2,
  Lock,
  Loader2,
  CreditCard,
  AlertCircle
} from 'lucide-react';
import { CatalogProduct } from '../data/catalogData';
import {
  CMSQuoteRecord,
  saveQuoteToCMS,
  openWhatsAppWithQuote
} from '../data/taxonomyData';
import { useCatalog } from '../context/CatalogContext';
import { trackInitiateCheckout } from '../lib/metaPixel';
import { startArxemCheckoutRedirect } from '../lib/wixVisitorSession';
import { getPrimaryProductImage } from '../lib/productMedia';

export interface CartItem {
  id: string;
  product: CatalogProduct;
  variantLabel: string;
  unitPrice: number;
  quantity: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (id: string, delta: number) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onClear
}) => {
  const { currency, formatPrice, effectiveRate } = useCatalog();
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  if (!isOpen) return null;

  const totalMXN = items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);
  const totalUsdExact = items.reduce((acc, it) => {
    const matchedVar = it.product.variants.find(
      (v) => v.label === it.variantLabel
    );
    const unitUsd =
      matchedVar?.priceUsd ??
      (!matchedVar ? it.product.priceUsd : undefined) ??
      it.unitPrice / effectiveRate;
    return acc + unitUsd * it.quantity;
  }, 0);

  const handleWixOnlineCheckout = async () => {
    if (items.length === 0 || checkoutLoading) return;
    setCheckoutError(null);
    setCheckoutLoading(true);
    try {
      trackInitiateCheckout(items, totalMXN);
      const { checkoutUrl } = await startArxemCheckoutRedirect(items);
      window.location.href = checkoutUrl;
    } catch (err) {
      setCheckoutError(
        err instanceof Error
          ? err.message
          : 'No pudimos conectar con el checkout. Intenta nuevamente o cotiza por WhatsApp.'
      );
      setCheckoutLoading(false);
    }
  };

  const handleCheckoutWhatsAppAndCMS = () => {
    if (items.length === 0) return;
    trackInitiateCheckout(items, totalMXN);
    const summaryText = items
      .map((i) => `${i.quantity}x ${i.product.name} (${i.variantLabel})`)
      .join(', ');

    const saved = saveQuoteToCMS({
      type: 'COTIZACION_PRODUCTO',
      clientName: 'Pedido E-Commerce ARXEM',
      clientCompany: 'Carrito Web',
      clientPhone: 'WhatsApp Checkout',
      clientCity: 'México',
      summary: summaryText,
      specs: {
        itemsCount: items.length,
        totalMXN
      },
      estimatedTotalMXN: totalMXN,
      status: 'ENVIADO_WHATSAPP'
    });

    const lines = items.map(
      (it, idx) =>
        `${idx + 1}. *${it.product.name}* (${it.variantLabel}) — ${it.quantity} pza × $${it.unitPrice.toLocaleString('es-MX')} = *$${(it.unitPrice * it.quantity).toLocaleString('es-MX')} MXN*`
    );

    const msg = [
      `Hola *ARXEM®*, quiero finalizar mi pedido / cotización desde la tienda en línea:`,
      ``,
      ...lines,
      ``,
      `💰 *TOTAL ESTIMADO:* $${totalMXN.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN`,
      ``,
      `Solicito datos de pago / liga de pago y confirmación de envío.`
    ].join('\n');

    openWhatsAppWithQuote(msg);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[85] flex justify-end bg-black/50 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white h-[100dvh] shadow-2xl flex flex-col justify-between p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain"
      >
        <div>
          <div className="flex items-center justify-between pb-4 border-b border-[#0D1117]/10">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#0052FF]" />
              <h2 className="font-display font-extrabold text-lg text-[#0D1117]">
                Carrito E-Commerce & Cotizador
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-[#F7F7F4] text-[#0D1117]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {items.length === 0 ? (
            <div className="py-20 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-[#0D1117]/25 mx-auto" />
              <div className="font-display font-bold text-base text-[#0D1117]">
                Tu carrito está vacío
              </div>
              <p className="text-xs text-[#0D1117]/60 max-w-xs mx-auto">
                Agrega productos del catálogo, vidrios emplomados o láminas de plomo para comprar en línea o solicitar cotización formal.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#0D1117]/10 my-4">
              {items.map((item) => {
                const matchedVar = item.product.variants.find(
                  (v) => v.label === item.variantLabel
                );
                const unitUsd =
                  matchedVar?.priceUsd ??
                  (!matchedVar ? item.product.priceUsd : undefined);

                return (
                  <div key={item.id} className="py-4 flex gap-3 items-start">
                    <img
                      src={getPrimaryProductImage(item.product.media)}
                      alt={item.product.name}
                      className="w-16 h-16 rounded-xl object-contain bg-[#F7F7F4] p-1.5 border border-[#0D1117]/10 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="font-display font-bold text-xs text-[#0D1117] line-clamp-2">
                        {item.product.name}
                      </div>
                      <div className="font-mono text-[11px] text-[#0052FF] mt-0.5">
                        {item.variantLabel}
                      </div>
                      <div className="font-mono font-bold text-xs text-[#0D1117] mt-1 tabular-nums">
                        {formatPrice(item.unitPrice * item.quantity, {
                          priceUsd:
                            typeof unitUsd === 'number'
                              ? unitUsd * item.quantity
                              : undefined,
                          decimals: 2,
                          showCode: true
                        })}
                      </div>

                      <div className="flex items-center gap-2 mt-2">
                        <button
                          onClick={() => onUpdateQty(item.id, -1)}
                          aria-label="Disminuir cantidad"
                          className="w-8 h-8 rounded-lg bg-[#F7F7F4] font-mono text-xs font-bold flex items-center justify-center"
                        >
                          -
                        </button>
                        <span className="font-mono text-xs font-bold min-w-[20px] text-center">{item.quantity}</span>
                        <button
                          onClick={() => onUpdateQty(item.id, 1)}
                          aria-label="Aumentar cantidad"
                          className="w-8 h-8 rounded-lg bg-[#F7F7F4] font-mono text-xs font-bold flex items-center justify-center"
                        >
                          +
                        </button>
                        <button
                          onClick={() => onRemove(item.id)}
                          aria-label={`Eliminar ${item.product.name}`}
                          className="ml-auto text-red-500 hover:text-red-700 p-1.5"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="pt-4 border-t border-[#0D1117]/10 space-y-3">
            <div>
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-xs uppercase text-[#0D1117]/60">
                  Total Neto:
                </span>
                <span className="font-mono text-2xl font-extrabold text-[#0D1117] tabular-nums">
                  {formatPrice(totalMXN, {
                    priceUsd: totalUsdExact,
                    decimals: 2,
                    showCode: true
                  })}
                </span>
              </div>
              {currency === 'USD' && (
                <p className="text-right font-mono text-[10px] text-[#0D1117]/50 mt-0.5">
                  Checkout en MXN ($
                  {totalMXN.toLocaleString('es-MX', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2
                  })}{' '}
                  MXN · TC ${effectiveRate.toFixed(2)})
                </p>
              )}
            </div>

            {checkoutError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{checkoutError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={checkoutLoading}
              onClick={handleWixOnlineCheckout}
              className="w-full py-4 px-5 rounded-2xl bg-[#0D1117] hover:bg-[#0052FF] disabled:opacity-65 text-white font-display font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg"
            >
              {checkoutLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Redirigiendo a Pago Seguro...</span>
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4" />
                  <span>Pagar en Línea (Checkout Seguro)</span>
                  <Lock className="w-3.5 h-3.5 opacity-75" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCheckoutWhatsAppAndCMS}
              className="w-full py-3 px-4 rounded-2xl bg-[#F7F7F4] hover:bg-[#0D1117]/10 text-[#0D1117] font-display font-semibold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2"
            >
              <PhoneCall className="w-3.5 h-3.5 text-[#0052FF]" />
              <span>Cotizar por WhatsApp</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onClear}
              className="w-full py-2 text-xs font-mono text-[#0D1117]/50 hover:text-red-600"
            >
              Vaciar carrito
            </button>

            <div className="pt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono text-[10px] text-[#475569]">
              <a
                href="/politica-de-envios"
                onClick={onClose}
                className="hover:text-[#0052FF] hover:underline"
              >
                Política de Envíos
              </a>
              <span>·</span>
              <a
                href="/politica-de-devoluciones"
                onClick={onClose}
                className="hover:text-[#0052FF] hover:underline"
              >
                Devoluciones
              </a>
              <span>·</span>
              <a
                href="/aviso-de-privacidad"
                onClick={onClose}
                className="hover:text-[#0052FF] hover:underline"
              >
                Aviso de Privacidad
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface CMSModalProps {
  isOpen: boolean;
  onClose: () => void;
  records: CMSQuoteRecord[];
}

export const WixCMSModal: React.FC<CMSModalProps> = ({ isOpen, onClose, records }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl bg-white rounded-[32px] border border-[#0D1117]/15 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
        <div className="p-6 bg-[#0D1117] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Database className="w-5 h-5 text-[#60A5FA]" />
            <div>
              <div className="text-[10px] font-mono uppercase tracking-widest text-[#60A5FA]">
                WIX HEADLESS CMS COLLECTION // ARXEM_CUSTOM_QUOTES
              </div>
              <h3 className="font-display font-bold text-lg">
                Registros de Medidas Personalizadas y Cotizaciones ({records.length})
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4 flex-1 bg-[#F7F7F4]">
          <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/25 text-xs text-[#0D1117]/80 flex items-start gap-3">
            <Code2 className="w-5 h-5 text-[#0052FF] shrink-0 mt-0.5" />
            <div>
              <strong>Preparado para Fase 2 (Wix Headless SDK):</strong> Cada cálculo de{' '}
              <em>Vidrio Emplomado Personalizado</em> o <em>Blindaje Personalizado</em> se almacena con esta estructura JSON exacta lista para sincronizar con{' '}
              <code>@wix/data</code> (`items.insert('CustomQuotes', payload)`) antes de disparar la ventana de WhatsApp.
            </div>
          </div>

          {records.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#0D1117]/50 font-mono">
              Aún no has guardado cálculos personalizados en esta sesión. Usa las calculadoras de Vidrio Emplomado o Blindaje Personalizado para probar el guardado en CMS.
            </div>
          ) : (
            records.map((rec) => (
              <div
                key={rec.id}
                className="rounded-2xl bg-white border border-[#0D1117]/10 p-5 space-y-2 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#0D1117] text-amber-300 font-mono text-[11px] font-bold">
                    {rec.id} · {rec.type}
                  </span>
                  <span className="font-mono text-xs text-emerald-700 font-bold">
                    ✓ {rec.status} ({rec.createdAt})
                  </span>
                </div>
                <div className="font-display font-bold text-sm text-[#0D1117]">
                  {rec.summary}
                </div>
                <div className="text-xs text-[#0D1117]/65">
                  Cliente: <strong>{rec.clientName}</strong> ({rec.clientCompany} · {rec.clientCity}) — Total Estimado:{' '}
                  <strong className="text-[#0052FF]">
                    ${rec.estimatedTotalMXN.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                  </strong>
                </div>
                <pre className="p-3 rounded-xl bg-[#0D1117] text-emerald-300 font-mono text-[10px] overflow-x-auto">
                  {JSON.stringify(rec.specs, null, 2)}
                </pre>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

