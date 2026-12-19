import type { CatalogProduct, ProductVariant } from '../data/catalogData.js';
import { getPrimaryProductImage } from './productMedia.js';
import {
  DEFAULT_FX_MARGIN_MXN,
  DEFAULT_WIX_CLIENT_ID,
  DEFAULT_WIX_SITE_ID,
  WIX_CHECKOUT_BASE_URL,
  WIX_STORES_APP_ID,
  fetchLiveCatalogWithWixAndBanxico,
  getWixAnonymousToken,
  type ExchangeRateInfo
} from './wixHeadless.js';

export interface CheckoutLineRequest {
  productId: string;
  variantId?: string;
  variantLabel?: string;
  quantity: number;
  unitPriceClient?: number;
  customItem?: {
    name: string;
    description?: string;
    unitPriceMxn: number;
    sku?: string;
  };
}

export interface CreateArxemCheckoutOptions {
  items: CheckoutLineRequest[];
  origin: string;
  visitorAccessToken?: string;
  apiKey?: string;
  siteId?: string;
  clientId?: string;
  banxicoToken?: string;
  marginMxn?: number;
  checkoutBaseUrl?: string;
}

export interface CheckoutItemSnapshot {
  id: string;
  name: string;
  variantLabel: string;
  quantity: number;
  unitPriceMxn: number;
  totalPriceMxn: number;
  priceUsd?: number;
  sku?: string;
  image: string;
  isCustomFxPrice: boolean;
}

export interface CreateArxemCheckoutResult {
  checkoutId: string;
  checkoutUrl: string;
  mode: 'admin-custom-fx' | 'visitor-catalog';
  subtotalMxn: number;
  exchangeRate: ExchangeRateInfo;
  itemsSnapshot: CheckoutItemSnapshot[];
}

interface WixHttpResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  errorText: string;
}

async function wixJsonRequest<T = Record<string, unknown>>(
  url: string,
  method: 'GET' | 'POST',
  headers: Record<string, string>,
  body?: unknown,
  timeoutMs = 8000
): Promise<WixHttpResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...headers
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal
    });
    const text = await res.text();
    let data: T | null = null;
    try {
      data = JSON.parse(text) as T;
    } catch {
      data = null;
    }
    return {
      ok: res.ok,
      status: res.status,
      data,
      errorText: res.ok ? '' : text.slice(0, 500)
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      errorText: err instanceof Error ? err.message : 'Network error'
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Resolves the active Wix checkout host, automatically overriding legacy
 * `.wixsite.com` URLs or accidental headless storefront domains back onto
 * `https://checkout.arxem.mx`.
 */
export function resolveCheckoutBaseUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return WIX_CHECKOUT_BASE_URL;
  const withProto = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withProto);
    const host = parsed.hostname.toLowerCase();
    // Ignore legacy wixsite URL or accidental headless storefront host
    if (
      host.endsWith('.wixsite.com') ||
      host === 'arxem.mx' ||
      host === 'www.arxem.mx' ||
      host === 'arxem.vercel.app'
    ) {
      return WIX_CHECKOUT_BASE_URL;
    }
    return `https://${parsed.host}${parsed.pathname.replace(/\/+$/, '')}`;
  } catch {
    return WIX_CHECKOUT_BASE_URL;
  }
}

/**
 * Normalizes Wix redirect session URLs onto the ARXEM checkout base domain
 * (`https://checkout.arxem.mx`) while preserving native session cookies and
 * postFlow/thankYou callbacks untouched when already targeting that domain.
 */
export function normalizeArxemCheckoutUrl(
  fullUrl: string,
  baseCheckoutUrl: string = WIX_CHECKOUT_BASE_URL
): string {
  try {
    const cleanBase = resolveCheckoutBaseUrl(baseCheckoutUrl);
    const baseObj = new URL(cleanBase);
    const basePrefix = baseObj.pathname.replace(/\/+$/, '');

    const origObj = new URL(fullUrl);
    const origNested = origObj.searchParams.get('redirectUrl');
    const nestedMatchesHost =
      !origNested ||
      !/^https?:\/\//i.test(origNested) ||
      new URL(origNested).host === baseObj.host;
    const pathMatchesPrefix =
      !basePrefix ||
      origObj.pathname === basePrefix ||
      origObj.pathname.startsWith(`${basePrefix}/`);

    if (
      origObj.protocol === 'https:' &&
      origObj.host === baseObj.host &&
      pathMatchesPrefix &&
      nestedMatchesHost
    ) {
      return fullUrl;
    }

    const rewriteTarget = (rawUrl: string): string => {
      const target = new URL(rawUrl);
      target.protocol = 'https:';
      target.host = baseObj.host;
      if (!basePrefix && target.pathname.startsWith('/arxem/')) {
        target.pathname = target.pathname.replace(/^\/arxem(?=\/)/i, '');
      }
      if (
        basePrefix &&
        target.pathname !== basePrefix &&
        !target.pathname.startsWith(`${basePrefix}/`)
      ) {
        target.pathname = `${basePrefix}${target.pathname.startsWith('/') ? '' : '/'}${target.pathname}`;
      }
      return target.toString();
    };

    const urlObj = new URL(rewriteTarget(fullUrl));
    const nestedRedirect = urlObj.searchParams.get('redirectUrl');
    if (nestedRedirect && /^https?:\/\//i.test(nestedRedirect)) {
      urlObj.searchParams.set('redirectUrl', rewriteTarget(nestedRedirect));
    }
    return urlObj.toString();
  } catch {
    return fullUrl;
  }
}

function normalizeLabelKey(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function findProductMatch(
  products: CatalogProduct[],
  reqItem: CheckoutLineRequest
): CatalogProduct | undefined {
  const idClean = reqItem.productId.trim();
  return (
    products.find((p) => p.id === idClean) ??
    products.find((p) => p.wixProductId && p.wixProductId === idClean) ??
    products.find(
      (p) =>
        reqItem.customItem?.sku &&
        p.sku.trim().toUpperCase() === reqItem.customItem.sku.trim().toUpperCase()
    )
  );
}

function findVariantMatch(
  product: CatalogProduct | undefined,
  reqItem: CheckoutLineRequest
): ProductVariant | undefined {
  if (!product || !product.variants || product.variants.length === 0) {
    return undefined;
  }
  if (reqItem.variantId) {
    const byId = product.variants.find(
      (v) => v.id === reqItem.variantId || v.wixVariantId === reqItem.variantId
    );
    if (byId) return byId;
  }
  if (reqItem.variantLabel) {
    const targetKey = normalizeLabelKey(reqItem.variantLabel);
    const byLabel = product.variants.find(
      (v) => normalizeLabelKey(v.label) === targetKey
    );
    if (byLabel) return byLabel;
  }
  return product.variants[0];
}

interface ResolvedCheckoutItem {
  qty: number;
  name: string;
  variantLabel: string;
  authoritativeMxnPrice: number;
  priceUsd?: number;
  sku: string;
  image: string;
  wixProductId?: string;
  wixVariantId?: string;
  requiresCustomPrice: boolean;
}

export async function createArxemWixCheckout(
  options: CreateArxemCheckoutOptions
): Promise<CreateArxemCheckoutResult> {
  if (!Array.isArray(options.items) || options.items.length === 0) {
    throw new Error('El carrito está vacío.');
  }

  const clientId = options.clientId?.trim() || DEFAULT_WIX_CLIENT_ID;
  const siteId = options.siteId?.trim() || DEFAULT_WIX_SITE_ID;
  const apiKey = options.apiKey?.trim() || '';
  const checkoutBaseUrl = resolveCheckoutBaseUrl(options.checkoutBaseUrl);
  const cleanOrigin = (options.origin || 'https://arxem.mx').replace(/\/+$/, '');
  const marginMxn =
    typeof options.marginMxn === 'number' && Number.isFinite(options.marginMxn)
      ? options.marginMxn
      : DEFAULT_FX_MARGIN_MXN;

  const liveCatalog = await fetchLiveCatalogWithWixAndBanxico({
    clientId,
    banxicoToken: options.banxicoToken,
    marginMxn
  });

  const resolved: ResolvedCheckoutItem[] = options.items.map((reqItem) => {
    const qty = Math.max(1, Math.min(999, Math.round(Number(reqItem.quantity) || 1)));

    if (reqItem.customItem) {
      const unitMxn = Number(Number(reqItem.customItem.unitPriceMxn || 0).toFixed(2));
      if (!(unitMxn > 0)) {
        throw new Error(`Precio inválido para ${reqItem.customItem.name}`);
      }
      return {
        qty,
        name: reqItem.customItem.name,
        variantLabel: reqItem.customItem.description || reqItem.variantLabel || 'A Medida',
        authoritativeMxnPrice: unitMxn,
        sku: reqItem.customItem.sku || 'ARXEM-CUSTOM',
        image: '/products/orbit-01-vidrio.png',
        requiresCustomPrice: true
      };
    }

    const product = findProductMatch(liveCatalog.products, reqItem);
    if (!product) {
      throw new Error(`Producto no encontrado en catálogo: ${reqItem.productId}`);
    }

    const variant = findVariantMatch(product, reqItem);
    const authoritativeMxnPrice = Number(
      (variant ? variant.price : product.basePrice).toFixed(2)
    );
    const priceUsd = variant?.priceUsd ?? (!variant ? product.priceUsd : undefined);
    const variantLabel = variant?.label || reqItem.variantLabel || 'Estándar de Línea';
    const fullName =
      variant && variant.label
        ? `${product.name} (${variant.label})`
        : product.name;

    const differsFromStaticStore =
      typeof product.wixStoreRawPrice === 'number' &&
      product.variants.length === 0 &&
      Math.abs(authoritativeMxnPrice - product.wixStoreRawPrice) >= 0.05;

    const requiresCustomPrice =
      Boolean(priceUsd && priceUsd > 0) ||
      differsFromStaticStore ||
      !product.wixProductId;

    return {
      qty,
      name: fullName,
      variantLabel,
      authoritativeMxnPrice,
      priceUsd,
      sku: variant?.sku || product.sku || 'ARXEM',
      image: getPrimaryProductImage(product.media),
      wixProductId: product.wixProductId,
      wixVariantId: variant?.wixVariantId,
      requiresCustomPrice
    };
  });

  const subtotalMxn = Number(
    resolved
      .reduce((acc, it) => acc + it.authoritativeMxnPrice * it.qty, 0)
      .toFixed(2)
  );

  let checkoutId = '';
  let usedAdminCustom = false;
  let redirectHeaders: Record<string, string> | null = null;

  const standardLineItems = resolved
    .filter((it) => !it.requiresCustomPrice && it.wixProductId)
    .map((it) => ({
      quantity: it.qty,
      catalogReference: {
        appId: WIX_STORES_APP_ID,
        catalogItemId: it.wixProductId as string,
        ...(it.wixVariantId ? { options: { variantId: it.wixVariantId } } : {})
      }
    }));

  const customLineItemsRich = resolved
    .filter((it) => it.requiresCustomPrice)
    .map((it) => {
      const fxNote = it.priceUsd
        ? `USD $${it.priceUsd.toFixed(2)} × TC $${liveCatalog.exchangeRate.effectiveRate.toFixed(2)} MXN`
        : it.variantLabel;
      return {
        quantity: it.qty,
        price: it.authoritativeMxnPrice.toFixed(2),
        productName: { original: it.name },
        priceDescription: { original: fxNote },
        itemType: { preset: 'PHYSICAL' },
        physicalProperties: {
          sku: it.sku || 'ARXEM-PB',
          shippable: true
        }
      };
    });

  // Path A: Server Admin API Key Checkout (supports exact Banxico +0.80 customLineItems)
  if (apiKey) {
    const adminHeaders: Record<string, string> = {
      Authorization: apiKey,
      'wix-site-id': siteId
    };

    const richBody = {
      channelType: 'WEB',
      ...(standardLineItems.length > 0 ? { lineItems: standardLineItems } : {}),
      ...(customLineItemsRich.length > 0 ? { customLineItems: customLineItemsRich } : {})
    };

    let adminRes = await wixJsonRequest<{
      checkout?: { id?: string };
      id?: string;
    }>('https://www.wixapis.com/ecom/v1/checkouts', 'POST', adminHeaders, richBody);

    // Retry with minimal verified customLineItems schema if optional fields fail validation
    if (!adminRes.ok && adminRes.status === 400 && customLineItemsRich.length > 0) {
      const minimalCustom = customLineItemsRich.map((ci) => ({
        quantity: ci.quantity,
        price: ci.price,
        productName: ci.productName,
        itemType: ci.itemType
      }));
      adminRes = await wixJsonRequest<{
        checkout?: { id?: string };
        id?: string;
      }>('https://www.wixapis.com/ecom/v1/checkouts', 'POST', adminHeaders, {
        channelType: 'WEB',
        ...(standardLineItems.length > 0 ? { lineItems: standardLineItems } : {}),
        customLineItems: minimalCustom
      });
    }

    const createdId = adminRes.data?.checkout?.id || adminRes.data?.id || '';
    if (adminRes.ok && createdId) {
      checkoutId = createdId;
      usedAdminCustom = customLineItemsRich.length > 0;
      redirectHeaders = adminHeaders;
    } else if (adminRes.errorText) {
      console.warn(
        `[wixCheckout] Admin checkout fallback (${adminRes.status}): ${adminRes.errorText}`
      );
    }
  }

  // Path B: Visitor OAuth Token Checkout (works without WIX_API_KEY for catalog items)
  let visitorToken = options.visitorAccessToken?.trim() || '';
  if (!visitorToken) {
    visitorToken = (await getWixAnonymousToken(clientId)) || '';
  }

  if (!checkoutId) {
    if (!visitorToken) {
      throw new Error('No se pudo inicializar la sesión de pago seguro.');
    }

    const catalogItemsForVisitor = resolved
      .filter((it) => Boolean(it.wixProductId))
      .map((it) => ({
        quantity: it.qty,
        catalogReference: {
          appId: WIX_STORES_APP_ID,
          catalogItemId: it.wixProductId as string,
          ...(it.wixVariantId ? { options: { variantId: it.wixVariantId } } : {})
        }
      }));

    if (catalogItemsForVisitor.length === 0) {
      throw new Error(
        'Para artículos personalizados a medida, solicita tu cotización directa por WhatsApp.'
      );
    }

    const visitorHeaders: Record<string, string> = {
      Authorization: visitorToken
    };

    const visitorRes = await wixJsonRequest<{
      checkout?: { id?: string };
      id?: string;
    }>('https://www.wixapis.com/ecom/v1/checkouts', 'POST', visitorHeaders, {
      channelType: 'WEB',
      lineItems: catalogItemsForVisitor
    });

    const createdId = visitorRes.data?.checkout?.id || visitorRes.data?.id || '';
    if (!visitorRes.ok || !createdId) {
      throw new Error(
        `Error creando checkout en Wix (${visitorRes.status}): ${visitorRes.errorText}`
      );
    }

    checkoutId = createdId;
    redirectHeaders = visitorHeaders;
  }

  // Create Wix Redirect Session (mirrors Kamibi's CartContext -> handleCheckout)
  const redirectPayload = {
    ecomCheckout: { checkoutId },
    callbacks: {
      postFlowUrl: cleanOrigin,
      thankYouPageUrl: `${cleanOrigin}/thank-you`
    }
  };

  const redirectEndpoints = [
    'https://www.wixapis.com/_api/redirects-api/v1/redirect-session',
    'https://www.wixapis.com/redirects-api/v1/redirect-session',
    'https://www.wixapis.com/redirect-session/v1/redirect-session'
  ];

  const headerCandidates: Record<string, string>[] = [];
  if (visitorToken) headerCandidates.push({ Authorization: visitorToken });
  if (redirectHeaders && (!visitorToken || redirectHeaders.Authorization !== visitorToken)) {
    headerCandidates.push(redirectHeaders);
  }

  let rawRedirectUrl = '';
  let lastRedirectErr = '';

  for (const hdrs of headerCandidates) {
    for (const endpoint of redirectEndpoints) {
      const rRes = await wixJsonRequest<{
        redirectSession?: { fullUrl?: string };
      }>(endpoint, 'POST', hdrs, redirectPayload);

      if (rRes.ok && rRes.data?.redirectSession?.fullUrl) {
        rawRedirectUrl = rRes.data.redirectSession.fullUrl;
        break;
      }
      lastRedirectErr = `${rRes.status}: ${rRes.errorText}`;
    }
    if (rawRedirectUrl) break;
  }

  if (!rawRedirectUrl) {
    throw new Error(
      `No se pudo generar la sesión de redirección de pago (${lastRedirectErr})`
    );
  }

  const checkoutUrl = normalizeArxemCheckoutUrl(rawRedirectUrl, checkoutBaseUrl);

  const itemsSnapshot: CheckoutItemSnapshot[] = resolved.map((it) => ({
    id: it.wixProductId || it.sku,
    name: it.name,
    variantLabel: it.variantLabel,
    quantity: it.qty,
    unitPriceMxn: it.authoritativeMxnPrice,
    totalPriceMxn: Number((it.authoritativeMxnPrice * it.qty).toFixed(2)),
    priceUsd: it.priceUsd,
    sku: it.sku,
    image: it.image,
    isCustomFxPrice: it.requiresCustomPrice
  }));

  return {
    checkoutId,
    checkoutUrl,
    mode: usedAdminCustom ? 'admin-custom-fx' : 'visitor-catalog',
    subtotalMxn,
    exchangeRate: liveCatalog.exchangeRate,
    itemsSnapshot
  };
}
