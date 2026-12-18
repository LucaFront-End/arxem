import type { CartItem } from '../components/Overlays';
import {
  DEFAULT_WIX_CLIENT_ID,
  type ExchangeRateInfo
} from './wixHeadless';
import type {
  CheckoutItemSnapshot,
  CheckoutLineRequest
} from './wixCheckout';
import {
  normalizeRawWixOrder,
  type NormalizedOrderResponse
} from './wixOrder';
import {
  syncLeadWithWix,
  type WixLeadPayload,
  type WixLeadSyncResult
} from './wixLeads';
import { sendFormSubmitEmail } from './formSubmitService';
import { updateQuoteInCMS } from '../data/taxonomyData';

const WIX_SESSION_STORAGE_KEY = 'arxem_wix_tokens_v1';
export const ARXEM_LAST_CHECKOUT_KEY = 'arxem_last_checkout';

interface StoredWixTokens {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

function readStoredTokens(): StoredWixTokens | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WIX_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredWixTokens;
    if (parsed?.accessToken && parsed.expiresAt > Date.now() + 60_000) {
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

export async function getOrCreateVisitorToken(): Promise<string | undefined> {
  if (typeof window === 'undefined') return undefined;

  const cached = readStoredTokens();
  if (cached) return cached.accessToken;

  let existingRefresh: string | undefined;
  try {
    const raw = window.localStorage.getItem(WIX_SESSION_STORAGE_KEY);
    if (raw) {
      existingRefresh = (JSON.parse(raw) as StoredWixTokens).refreshToken;
    }
  } catch {
    existingRefresh = undefined;
  }

  try {
    const payload = existingRefresh
      ? {
          clientId: DEFAULT_WIX_CLIENT_ID,
          grantType: 'refresh_token',
          refreshToken: existingRefresh
        }
      : {
          clientId: DEFAULT_WIX_CLIENT_ID,
          grantType: 'anonymous'
        };

    const res = await fetch('https://www.wixapis.com/oauth2/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok && existingRefresh) {
      const retry = await fetch('https://www.wixapis.com/oauth2/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: DEFAULT_WIX_CLIENT_ID,
          grantType: 'anonymous'
        })
      });
      if (!retry.ok) return undefined;
      const fresh = (await retry.json()) as {
        access_token?: string;
        refresh_token?: string;
        expires_in?: number;
      };
      if (fresh.access_token) {
        saveTokens(fresh);
        return fresh.access_token;
      }
      return undefined;
    }

    if (!res.ok) return undefined;
    const data = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (data.access_token) {
      saveTokens(data);
      return data.access_token;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function saveTokens(data: {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
}) {
  if (typeof window === 'undefined' || !data.access_token) return;
  try {
    const expiresMs = Math.max(300, Number(data.expires_in) || 14400) * 1000;
    const entry: StoredWixTokens = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + expiresMs
    };
    window.localStorage.setItem(WIX_SESSION_STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore quota errors
  }
}

export interface StoredCheckoutSnapshot {
  checkoutId: string;
  timestamp: number;
  items: Array<{
    id: string;
    name: string;
    quantity: number;
    price: string;
    totalPrice: string;
    priceNum: number;
    image: string;
    options: string[];
  }>;
  totalQuantity: number;
  subtotal: string;
  total: string;
  totalAmount: number;
  currency: 'MXN';
  exchangeRate?: ExchangeRateInfo;
}

export async function startArxemCheckoutRedirect(items: CartItem[]): Promise<{
  checkoutId: string;
  checkoutUrl: string;
  mode: 'admin-custom-fx' | 'visitor-catalog';
}> {
  if (items.length === 0) {
    throw new Error('Tu carrito está vacío.');
  }

  const visitorAccessToken = await getOrCreateVisitorToken();

  const requestLines: CheckoutLineRequest[] = items.map((item) => {
    const matchedVariant = item.product.variants.find(
      (v) => v.label === item.variantLabel
    );
    return {
      productId: item.product.id,
      variantId: matchedVariant?.id,
      variantLabel: item.variantLabel,
      quantity: item.quantity,
      unitPriceClient: item.unitPrice
    };
  });

  const res = await fetch('/api/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      items: requestLines,
      origin: window.location.origin,
      visitorAccessToken
    })
  });

  const data = (await res.json()) as {
    checkoutId?: string;
    checkoutUrl?: string;
    mode?: 'admin-custom-fx' | 'visitor-catalog';
    subtotalMxn?: number;
    exchangeRate?: ExchangeRateInfo;
    itemsSnapshot?: CheckoutItemSnapshot[];
    error?: string;
    message?: string;
  };

  if (!res.ok || !data.checkoutUrl || !data.checkoutId) {
    throw new Error(
      data.message || data.error || 'No se pudo iniciar el checkout en línea.'
    );
  }

  // Persist checkout snapshot in sessionStorage for instant Thank You view hydration
  try {
    const snapItems = (data.itemsSnapshot || []).map((s) => ({
      id: s.id,
      name: s.name,
      quantity: s.quantity,
      price: `$${s.unitPriceMxn.toLocaleString('es-MX', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })} MXN`,
      totalPrice: `$${s.totalPriceMxn.toLocaleString('es-MX', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })} MXN`,
      priceNum: s.unitPriceMxn,
      image: s.image,
      options: s.variantLabel ? [s.variantLabel] : []
    }));

    const subtotalMxn =
      data.subtotalMxn ??
      items.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);
    const formattedTotal = `$${subtotalMxn.toLocaleString('es-MX', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })} MXN`;

    const snapshot: StoredCheckoutSnapshot = {
      checkoutId: data.checkoutId,
      timestamp: Date.now(),
      items: snapItems,
      totalQuantity: items.reduce((acc, it) => acc + it.quantity, 0),
      subtotal: formattedTotal,
      total: formattedTotal,
      totalAmount: subtotalMxn,
      currency: 'MXN',
      exchangeRate: data.exchangeRate
    };

    window.sessionStorage.setItem(
      ARXEM_LAST_CHECKOUT_KEY,
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore storage quota errors
  }

  return {
    checkoutId: data.checkoutId,
    checkoutUrl: data.checkoutUrl,
    mode: data.mode || 'visitor-catalog'
  };
}

export async function fetchVisitorOrderFallback(
  orderId: string
): Promise<NormalizedOrderResponse | null> {
  const token = await getOrCreateVisitorToken();
  if (!token) return null;

  try {
    const res = await fetch(
      `https://www.wixapis.com/ecom/v1/orders/${encodeURIComponent(orderId)}`,
      {
        headers: {
          'Content-Type': 'application/json',
          Authorization: token
        }
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { order?: Record<string, unknown> };
    const rawOrder = data.order || (data as Record<string, unknown>);
    if (!rawOrder || typeof rawOrder !== 'object') return null;
    return normalizeRawWixOrder(rawOrder, orderId);
  } catch {
    return null;
  }
}

const QUOTE_SECTION_LABELS: Record<WixLeadPayload['quoteType'], string> = {
  DESCARGA_CATALOGO: 'Descarga de Catálogo PDF',
  VIDRIO_PERSONALIZADO: 'Calculadora Vidrio Emplomado',
  BLINDAJE_PERSONALIZADO: 'Calculadora Blindaje en Plomo',
  CAMPANA_VIDRIO: 'Campaña Vidrio Emplomado',
  COTIZACION_PRODUCTO: 'Formulario de Contacto / Cotización',
  REGISTRO_USUARIO: 'Registro de Cuenta de Usuario'
};

export async function syncArxemLeadAndQuote(
  localRecordId: string,
  payload: Omit<WixLeadPayload, 'visitorAccessToken'>,
  options?: { skipFormSubmit?: boolean }
): Promise<WixLeadSyncResult> {
  const visitorAccessToken = await getOrCreateVisitorToken();
  const fullPayload: WixLeadPayload = {
    ...payload,
    visitorAccessToken
  };

  if (!options?.skipFormSubmit) {
    let seccion =
      QUOTE_SECTION_LABELS[payload.quoteType] || 'Formulario Sitio Web';
    if (payload.quoteType === 'VIDRIO_PERSONALIZADO') {
      seccion =
        payload.action === 'update'
          ? 'Cotización Vidrio Emplomado (Paso 2)'
          : 'Calculadora Vidrio Emplomado — Registro (Paso 1)';
    } else if (payload.quoteType === 'BLINDAJE_PERSONALIZADO') {
      seccion =
        payload.action === 'update'
          ? 'Cotización Rollo / Placa de Plomo (Paso 2)'
          : 'Calculadora Blindaje en Plomo — Registro (Paso 1)';
    }

    const extraSpecs: Record<string, string | number> = {};
    if (payload.specs) {
      for (const [k, v] of Object.entries(payload.specs)) {
        if (v !== undefined && v !== null && String(v).trim() !== '') {
          extraSpecs[`Detalle (${k})`] = v;
        }
      }
    }

    void sendFormSubmitEmail({
      seccion,
      correoRespuesta: payload.clientEmail || '',
      campos: {
        Folio: payload.folio,
        'Nombre Completo': payload.clientName,
        'Correo Electrónico': payload.clientEmail || 'No proporcionado',
        'Teléfono / WhatsApp': payload.clientPhone,
        Ciudad: payload.clientCity,
        'Empresa / Clínica': payload.clientCompany || '',
        'Tipo de Sala': payload.roomType || '',
        Resumen: payload.summary,
        ...(payload.estimatedTotalMXN && payload.estimatedTotalMXN > 0
          ? {
              'Monto Estimado (MXN)': `$${payload.estimatedTotalMXN.toLocaleString(
                'es-MX',
                { minimumFractionDigits: 2 }
              )} MXN`
            }
          : {}),
        ...extraSpecs
      }
    });
  }

  let result: WixLeadSyncResult | null = null;

  try {
    const res = await fetch('/api/leads', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      },
      body: JSON.stringify(fullPayload)
    });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      result = (await res.json()) as WixLeadSyncResult;
    }
  } catch {
    // Fallback to direct browser sync
  }

  if (!result) {
    try {
      result = await syncLeadWithWix(fullPayload);
    } catch {
      result = {
        ok: false,
        contactSaved: false,
        cmsSaved: false
      };
    }
  }

  if (result.contactId || result.wixItemId || result.wixCollectionId) {
    updateQuoteInCMS(localRecordId, {
      ...(result.contactId ? { wixContactId: result.contactId } : {}),
      ...(result.wixItemId ? { wixItemId: result.wixItemId } : {}),
      ...(result.wixCollectionId
        ? { wixCollectionId: result.wixCollectionId }
        : {})
    });
  }

  return result;
}
