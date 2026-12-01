import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  CheckCircle2,
  FileCheck,
  Loader2,
  Package,
  PhoneCall,
  ShoppingBag,
  ShieldCheck,
  Truck
} from 'lucide-react';
import { ActiveRoute } from '../components/Navbar';
import { openWhatsAppWithQuote } from '../data/taxonomyData';
import { trackPurchase } from '../lib/metaPixel';
import type { NormalizedOrderResponse } from '../lib/wixOrder';
import {
  ARXEM_LAST_CHECKOUT_KEY,
  fetchVisitorOrderFallback,
  type StoredCheckoutSnapshot
} from '../lib/wixVisitorSession';

interface ThankYouViewProps {
  onNavigate: (route: ActiveRoute) => void;
  onClearCart: () => void;
}

interface OrderDisplayState {
  orderId?: string;
  orderNumber?: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  shippingAddress?: string | null;
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    price: string;
    totalPrice: string;
    priceNum?: number;
    image?: string;
    options?: string[];
  }>;
  totalQuantity: number;
  subtotal?: string;
  shipping?: string;
  isFreeShipping?: boolean;
  tax?: string;
  taxAmount?: number;
  discount?: string | null;
  couponCode?: string;
  total?: string;
  totalAmount?: number;
  paymentStatus?: string;
}

export const ThankYouView: React.FC<ThankYouViewProps> = ({
  onNavigate,
  onClearCart
}) => {
  const orderId =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('orderId')
      : null;

  const [orderDetails, setOrderDetails] = useState<OrderDisplayState | null>(
    null
  );
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(orderId));

  useEffect(() => {
    window.scrollTo(0, 0);
    onClearCart();

    // 1. Instant preview from sessionStorage (Kamibi pattern)
    try {
      const cached = window.sessionStorage.getItem(ARXEM_LAST_CHECKOUT_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as StoredCheckoutSnapshot;
        if (
          !parsed.timestamp ||
          Date.now() - parsed.timestamp < 2 * 60 * 60 * 1000
        ) {
          setOrderDetails({
            items: parsed.items || [],
            totalQuantity: parsed.totalQuantity || 1,
            subtotal: parsed.subtotal,
            total: parsed.total,
            totalAmount: parsed.totalAmount,
            paymentStatus: 'PAID'
          });
        }
      }
    } catch {
      // Ignore storage access errors
    }

    if (!orderId) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;

    async function loadOrder() {
      setIsLoading(true);
      let loaded: NormalizedOrderResponse | null = null;

      // Attempt A: Server-side API with WIX_API_KEY
      try {
        const res = await fetch(
          `/api/order?orderId=${encodeURIComponent(orderId as string)}`
        );
        if (res.ok) {
          const data = (await res.json()) as NormalizedOrderResponse;
          if (data && data.orderId) {
            loaded = data;
          }
        }
      } catch {
        // Fallback to client visitor token
      }

      // Attempt B: Client-side Wix visitor token fallback (Kamibi pattern)
      if (!loaded) {
        loaded = await fetchVisitorOrderFallback(orderId as string);
      }

      if (!isMounted) return;

      if (loaded) {
        setOrderDetails((prev) => ({
          ...(prev || {}),
          orderId: loaded.orderId,
          orderNumber: loaded.orderNumber,
          customerName: loaded.customerName || prev?.customerName,
          customerEmail: loaded.customerEmail || prev?.customerEmail,
          customerPhone: loaded.customerPhone || prev?.customerPhone,
          shippingAddress: loaded.shippingAddress ?? prev?.shippingAddress,
          items:
            loaded.items.length > 0
              ? loaded.items.map((it) => ({
                  id: it.id,
                  name: it.name,
                  quantity: it.quantity,
                  price: it.price,
                  totalPrice: it.totalPrice,
                  priceNum: it.netPriceNum,
                  image: it.image,
                  options: it.options
                }))
              : prev?.items || [],
          totalQuantity: loaded.totalQuantity || prev?.totalQuantity || 1,
          subtotal: loaded.subtotal || prev?.subtotal,
          shipping: loaded.shipping,
          isFreeShipping: loaded.isFreeShipping,
          tax: loaded.tax,
          taxAmount: loaded.taxAmount,
          discount: loaded.discount,
          couponCode: loaded.couponCode,
          total: loaded.total || prev?.total,
          totalAmount: loaded.totalAmount || prev?.totalAmount,
          paymentStatus: loaded.paymentStatus || 'PAID'
        }));

        trackPurchase(
          loaded.orderId,
          loaded.totalAmount,
          loaded.items.map((it) => ({
            id: it.id,
            name: it.name,
            quantity: it.quantity,
            priceNum: it.netPriceNum
          }))
        );
      }

      setIsLoading(false);
    }

    void loadOrder();
    return () => {
      isMounted = false;
    };
  }, [orderId, onClearCart]);

  const displayOrderNumber =
    orderDetails?.orderNumber ||
    (orderId ? `#${orderId.substring(0, 8).toUpperCase()}` : null);

  const displayTotalQty =
    orderDetails?.totalQuantity ||
    (orderDetails?.items || []).reduce((sum, it) => sum + (it.quantity || 1), 0);

  const handleRequestCfdi = () => {
    const orderTag = displayOrderNumber || 'Confirmado en Web';
    const msg = [
      `Hola *ARXEM®*, acabo de completar mi pedido en línea (*${orderTag}*) y solicito mi *Factura CFDI 4.0* y seguimiento de envío:`,
      ``,
      ...(orderDetails?.customerName
        ? [`• *Cliente:* ${orderDetails.customerName}`]
        : []),
      ...(orderDetails?.total ? [`• *Total Pagado:* ${orderDetails.total}`] : []),
      ``,
      `Adjunto mi Constancia de Situación Fiscal (CSF) y uso de CFDI.`
    ].join('\n');
    openWhatsAppWithQuote(msg);
  };

  return (
    <div className="min-h-screen bg-[#F7F7F4] text-[#0D1117] pt-14 pb-28">
      <div className="max-w-[920px] mx-auto px-6 sm:px-10">
        {/* Top Minimalist Header + Animated SVG Confirmation */}
        <div className="text-center space-y-5 pb-12 border-b border-[#0D1117]/[0.08]">
          <motion.div
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 18 }}
            className="w-20 h-20 rounded-full bg-white border border-[#0D1117]/10 shadow-sm mx-auto flex items-center justify-center text-[#0052FF]"
          >
            <svg
              width="38"
              height="38"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <motion.path
                d="M22 11.08V12a10 10 0 1 1-5.93-9.14"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.85, ease: 'easeInOut' }}
              />
              <motion.polyline
                points="22 4 12 14.01 9 11.01"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.45, delay: 0.75, ease: 'easeOut' }}
              />
            </svg>
          </motion.div>

          <div className="font-mono text-[11px] uppercase tracking-[0.26em] text-[#0052FF] font-semibold">
            ORDEN CONFIRMADA · ARXEM PROTECCIÓN RADIOLÓGICA
          </div>

          <h1
            style={{ fontFamily: "'Outfit', sans-serif" }}
            className="text-4xl sm:text-6xl tracking-[-0.035em] text-[#0D1117] leading-[0.98]"
          >
            <span className="font-extralight text-[#0D1117]/60">Gracias por tu </span>
            <span className="font-extrabold">compra.</span>
          </h1>

          <p className="text-sm sm:text-base text-[#0D1117]/60 max-w-xl mx-auto font-light leading-relaxed">
            Tu pago fue procesado correctamente. Preparamos tu pedido con trazabilidad NOM-229-SSA1 y embalaje certificado para envío a todo México.
          </p>
        </div>

        {/* Order Summary Monolith Card */}
        {(orderId || orderDetails) && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.15 }}
            className="mt-10 rounded-[32px] bg-white border border-[#0D1117]/[0.08] shadow-[0_24px_60px_-24px_rgba(13,17,23,0.1)] overflow-hidden"
          >
            {/* Card Header */}
            <div className="p-6 sm:p-8 border-b border-[#0D1117]/[0.08] flex flex-wrap items-center justify-between gap-4 bg-[#F7F7F4]/50">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 text-emerald-700 font-mono text-[11px] font-bold uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    Pago Aprobado
                  </span>
                  {displayOrderNumber && (
                    <span className="font-mono text-xs text-[#0D1117]/65">
                      Orden <strong className="text-[#0D1117]">{displayOrderNumber}</strong>
                    </span>
                  )}
                </div>

                {orderDetails?.customerName && (
                  <p className="text-xs text-[#0D1117]/70 pt-1">
                    Cliente: <strong className="text-[#0D1117]">{orderDetails.customerName}</strong>
                    {orderDetails.customerEmail && (
                      <span className="text-[#0D1117]/50"> ({orderDetails.customerEmail})</span>
                    )}
                  </p>
                )}

                {orderDetails?.shippingAddress && (
                  <p className="text-xs text-[#0D1117]/60">
                    Envío a: <span className="text-[#0D1117]/80">{orderDetails.shippingAddress}</span>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleRequestCfdi}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-[11px] uppercase tracking-[0.12em] transition-colors"
              >
                <FileCheck className="w-3.5 h-3.5" />
                <span>Solicitar CFDI 4.0</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Line Items */}
            <div className="p-6 sm:p-8 space-y-4">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D1117]/45 pb-2 border-b border-[#0D1117]/[0.06]">
                <span>Artículos en tu orden ({displayTotalQty})</span>
                <span>Importe</span>
              </div>

              {isLoading && !orderDetails?.items?.length ? (
                <div className="py-10 flex items-center justify-center gap-3 text-xs font-mono text-[#0D1117]/55">
                  <Loader2 className="w-4 h-4 animate-spin text-[#0052FF]" />
                  <span>Sincronizando detalles de la orden...</span>
                </div>
              ) : (
                <div className="divide-y divide-[#0D1117]/[0.06]">
                  {(orderDetails?.items || []).map((item, idx) => (
                    <div
                      key={item.id || idx}
                      className="py-4 flex items-center gap-4"
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt={item.name}
                          className="w-16 h-16 rounded-2xl object-contain bg-[#F7F7F4] p-2 border border-[#0D1117]/[0.06] shrink-0"
                        />
                      ) : (
                        <div className="w-16 h-16 rounded-2xl bg-[#F7F7F4] flex items-center justify-center shrink-0 text-[#0D1117]/35">
                          <Package className="w-6 h-6" />
                        </div>
                      )}

                      <div className="flex-1 min-w-0">
                        <h3
                          style={{ fontFamily: "'Outfit', sans-serif" }}
                          className="font-bold text-sm text-[#0D1117] line-clamp-2"
                        >
                          {item.name}
                        </h3>
                        {item.options && item.options.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-1">
                            {item.options.map((opt, oIdx) => (
                              <span
                                key={oIdx}
                                className="px-2 py-0.5 rounded-full bg-[#F7F7F4] font-mono text-[10px] text-[#0052FF]"
                              >
                                {opt}
                              </span>
                            ))}
                          </div>
                        )}
                        <span className="font-mono text-[11px] text-[#0D1117]/50 block mt-1">
                          Cantidad: {item.quantity} · Unitario {item.price}
                        </span>
                      </div>

                      <div className="text-right font-mono font-bold text-sm text-[#0D1117] tabular-nums shrink-0">
                        {item.totalPrice || item.price}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Totals Breakdown */}
              <div className="pt-4 border-t border-[#0D1117]/[0.08] space-y-2 text-xs font-mono">
                {orderDetails?.subtotal && (
                  <div className="flex justify-between text-[#0D1117]/65">
                    <span>Subtotal</span>
                    <span>{orderDetails.subtotal}</span>
                  </div>
                )}
                {orderDetails?.discount && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>
                      Descuento
                      {orderDetails.couponCode ? ` (${orderDetails.couponCode})` : ''}
                    </span>
                    <span>{orderDetails.discount}</span>
                  </div>
                )}
                {orderDetails?.shipping && (
                  <div className="flex justify-between text-[#0D1117]/65">
                    <span>Envío</span>
                    <span>
                      {orderDetails.isFreeShipping
                        ? 'Sin costo / Acordado'
                        : orderDetails.shipping}
                    </span>
                  </div>
                )}
                {typeof orderDetails?.taxAmount === 'number' &&
                  orderDetails.taxAmount > 0 &&
                  orderDetails.tax && (
                    <div className="flex justify-between text-[#0D1117]/65">
                      <span>IVA</span>
                      <span>{orderDetails.tax}</span>
                    </div>
                  )}
                {orderDetails?.total && (
                  <div className="pt-3 border-t border-[#0D1117]/[0.08] flex items-baseline justify-between">
                    <span className="text-xs uppercase tracking-wider text-[#0D1117] font-bold">
                      Total Pagado
                    </span>
                    <span
                      style={{ fontFamily: "'Outfit', sans-serif" }}
                      className="text-2xl sm:text-3xl font-extrabold text-[#0D1117] tabular-nums"
                    >
                      {orderDetails.total}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Trust Footer Strip */}
            <div className="px-6 sm:px-8 py-4 bg-[#F7F7F4] border-t border-[#0D1117]/[0.06] grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px] font-mono text-[#0D1117]/60">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0052FF]" />
                <span>Certificación NOM-229-SSA1</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#0052FF]" />
                <span>Embalaje Seguro a 32 Estados</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Soporte Directo 55 1313 5860</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* Navigation Actions */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate('tienda')}
            className="px-7 py-4 rounded-full bg-[#0D1117] hover:bg-[#0052FF] text-white font-mono text-xs uppercase tracking-[0.16em] transition-all inline-flex items-center gap-2"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Seguir Explorando Tienda</span>
          </button>

          <button
            type="button"
            onClick={handleRequestCfdi}
            className="px-7 py-4 rounded-full bg-white hover:bg-[#0D1117]/5 text-[#0D1117] border border-[#0D1117]/15 font-mono text-xs uppercase tracking-[0.16em] transition-all inline-flex items-center gap-2"
          >
            <PhoneCall className="w-4 h-4 text-[#0052FF]" />
            <span>Asesoría / Guía de Rastreo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
