import { DEFAULT_WIX_SITE_ID } from './wixHeadless.js';

const WIX_API_BASE = 'https://www.wixapis.com';

export interface NormalizedOrderItem {
  id: string;
  name: string;
  quantity: number;
  price: string;
  totalPrice: string;
  originalPriceNum: number;
  netPriceNum: number;
  discountAmount: number;
  isFree: boolean;
  image: string;
  options: string[];
}

export interface NormalizedOrderResponse {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string | null;
  items: NormalizedOrderItem[];
  totalQuantity: number;
  total: string;
  totalAmount: number;
  subtotal: string;
  subtotalAmount: number;
  shipping: string;
  shippingAmount: number;
  isFreeShipping: boolean;
  tax: string;
  taxAmount: number;
  discount: string | null;
  discountAmount: number;
  couponCode: string;
  currency: string;
  paymentStatus: string;
  createdDate?: string;
}

export function formatOrderCurrency(amount: unknown, currency = 'MXN'): string {
  const num = typeof amount === 'number' ? amount : Number(amount) || 0;
  try {
    return new Intl.NumberFormat(currency === 'MXN' ? 'es-MX' : 'en-US', {
      style: 'currency',
      currency: currency || 'MXN',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(num);
  } catch {
    return `$${num.toFixed(2)}`;
  }
}

function normalizeWixOrderImage(raw: unknown): string {
  let imageUrl = typeof raw === 'string' ? raw : '';
  if (!imageUrl) return '';
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    return imageUrl;
  }
  const cleanId = imageUrl.replace(/^wix:image:\/\/v1\//, '').split('/')[0];
  return cleanId ? `https://static.wixstatic.com/media/${cleanId}` : '';
}

async function wixOrderFetch(
  path: string,
  apiKey: string,
  siteId: string
): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(`${WIX_API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: apiKey,
        'wix-site-id': siteId
      },
      signal: controller.signal
    });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function normalizeRawWixOrder(
  rawOrder: Record<string, unknown>,
  orderId: string
): NormalizedOrderResponse {
  const currency =
    (typeof rawOrder.currency === 'string' && rawOrder.currency) || 'MXN';

  const billingInfo = (rawOrder.billingInfo ?? {}) as Record<string, unknown>;
  const shippingInfo = (rawOrder.shippingInfo ?? {}) as Record<string, unknown>;
  const billingAddr = (billingInfo.address ?? {}) as Record<string, unknown>;
  const logistics = (shippingInfo.logistics ?? {}) as Record<string, unknown>;
  const shippingDestWrap = (logistics.shippingDestination ??
    {}) as Record<string, unknown>;
  const shipmentDetails = (shippingInfo.shipmentDetails ??
    {}) as Record<string, unknown>;
  const shipmentAddr = (shipmentDetails.address ?? {}) as Record<string, unknown>;

  const billingContact = ((billingInfo.contactDetails ||
    billingAddr.contactDetails ||
    {}) as Record<string, string | undefined>);
  const shippingContact = ((shippingDestWrap.contactDetails ||
    shipmentAddr.contactDetails ||
    {}) as Record<string, string | undefined>);
  const buyerInfo = (rawOrder.buyerInfo ?? {}) as Record<string, string | undefined>;

  const buyerName =
    [billingContact.firstName, billingContact.lastName].filter(Boolean).join(' ') ||
    [shippingContact.firstName, shippingContact.lastName].filter(Boolean).join(' ') ||
    billingContact.fullName ||
    shippingContact.fullName ||
    buyerInfo.email ||
    '';

  const buyerEmail =
    buyerInfo.email || billingContact.email || shippingContact.email || '';
  const buyerPhone = billingContact.phone || shippingContact.phone || '';

  const shippingDest = ((shippingDestWrap.address ||
    shipmentAddr ||
    billingAddr ||
    {}) as Record<string, string | undefined>);

  const street = [
    shippingDest.addressLine1 || shippingDest.addressLine,
    shippingDest.addressLine2
  ]
    .filter(Boolean)
    .join(' ');
  const cityStateZip = [
    shippingDest.city,
    shippingDest.subdivision || shippingDest.subdivisionName,
    shippingDest.postalCode
  ]
    .filter(Boolean)
    .join(', ');
  const country = shippingDest.country || '';
  const formattedAddress = [street, cityStateZip, country]
    .filter(Boolean)
    .join(' • ');

  let totalDiscountAmount = 0;
  let couponCode = '';
  let couponName = '';

  const appliedDiscounts = Array.isArray(rawOrder.appliedDiscounts)
    ? (rawOrder.appliedDiscounts as Array<Record<string, unknown>>)
    : [];

  for (const d of appliedDiscounts) {
    const coupon = (d.coupon ?? {}) as {
      code?: string;
      name?: string;
      amount?: { amount?: string | number };
    };
    if (coupon.code) couponCode = coupon.code;
    if (coupon.name) couponName = coupon.name;

    if (coupon.amount?.amount) {
      totalDiscountAmount += Number(coupon.amount.amount) || 0;
    } else if (
      (d.merchantDiscount as { amount?: { amount?: string | number } })?.amount
        ?.amount
    ) {
      totalDiscountAmount +=
        Number(
          (d.merchantDiscount as { amount: { amount: string | number } }).amount
            .amount
        ) || 0;
    } else if (
      (d.discount as { amount?: { amount?: string | number } })?.amount?.amount
    ) {
      totalDiscountAmount +=
        Number(
          (d.discount as { amount: { amount: string | number } }).amount.amount
        ) || 0;
    } else if (Array.isArray(d.lineItemDiscounts)) {
      for (const lid of d.lineItemDiscounts as Array<{
        totalDiscount?: { amount?: string | number };
        amount?: { amount?: string | number };
      }>) {
        totalDiscountAmount +=
          Number(lid.totalDiscount?.amount ?? lid.amount?.amount ?? 0) || 0;
      }
    }
  }

  const summary = ((rawOrder.priceSummary ||
    rawOrder.totals ||
    {}) as Record<string, unknown>);
  const summaryDiscountNum =
    Number(
      (summary.discount as { amount?: string | number })?.amount ??
        summary.discount ??
        0
    ) || 0;
  if (summaryDiscountNum > totalDiscountAmount) {
    totalDiscountAmount = summaryDiscountNum;
  }

  const rawItems = Array.isArray(rawOrder.lineItems)
    ? (rawOrder.lineItems as Array<Record<string, unknown>>)
    : [];

  const items: NormalizedOrderItem[] = rawItems.map((item) => {
    const imgObj = item.image as { url?: string; src?: string } | string | undefined;
    const mediaObj = item.mediaItem as { url?: string; src?: string } | undefined;
    const rawImage =
      typeof imgObj === 'object'
        ? imgObj?.url || imgObj?.src
        : typeof imgObj === 'string'
        ? imgObj
        : mediaObj?.url || mediaObj?.src || '';

    const imageUrl = normalizeWixOrderImage(rawImage);

    const options: string[] = [];
    if (Array.isArray(item.descriptionLines)) {
      for (const line of item.descriptionLines as Array<{
        plainText?: { value?: string };
        colorInfo?: { original?: string; name?: string };
        name?: { translated?: string; original?: string };
      }>) {
        const plainVal = line.plainText?.value?.trim() || '';
        const colorVal =
          line.colorInfo?.original?.trim() || line.colorInfo?.name?.trim() || '';
        const val = plainVal || colorVal;
        const labelName = (
          line.name?.translated ||
          line.name?.original ||
          ''
        )
          .replace(/:+$/, '')
          .trim();
        if (val) {
          options.push(labelName ? `${labelName}: ${val}` : val);
        }
      }
    }
    if (options.length === 0 && Array.isArray(item.options)) {
      for (const opt of item.options as Array<{
        option?: string;
        name?: string;
        selection?: string;
        value?: string;
      }>) {
        const name = (opt.option || opt.name || '').replace(/:+$/, '').trim();
        const val = (opt.selection || opt.value || '').trim();
        if (val) options.push(name ? `${name}: ${val}` : val);
      }
    }

    let itemDiscount = 0;
    for (const d of appliedDiscounts) {
      if (Array.isArray(d.lineItemDiscounts)) {
        const match = (
          d.lineItemDiscounts as Array<{
            id?: string;
            lineItemId?: string;
            totalDiscount?: { amount?: string | number };
            amount?: { amount?: string | number };
          }>
        ).find(
          (lid) =>
            lid.id === item._id ||
            lid.id === item.id ||
            lid.lineItemId === item._id ||
            lid.lineItemId === item.id
        );
        if (match) {
          itemDiscount +=
            Number(match.totalDiscount?.amount ?? match.amount?.amount ?? 0) || 0;
        }
      }
    }

    const totalDiscountField = item.totalDiscount as { amount?: string | number } | undefined;
    const discountField = item.discount as { amount?: string | number } | undefined;
    if (!itemDiscount && totalDiscountField?.amount) {
      itemDiscount = Number(totalDiscountField.amount) || 0;
    } else if (!itemDiscount && discountField?.amount) {
      itemDiscount = Number(discountField.amount) || 0;
    } else if (!itemDiscount && totalDiscountAmount > 0 && rawItems.length === 1) {
      itemDiscount = totalDiscountAmount;
    }

    const qty = Number(item.quantity) || 1;
    const priceObj = item.price as { amount?: string | number; formattedAmount?: string } | undefined;
    const totalPriceObj = item.totalPrice as { formattedAmount?: string } | undefined;
    const unitNetPrice = Number(priceObj?.amount ?? item.price ?? 0);
    const unitDiscount = qty > 0 ? itemDiscount / qty : itemDiscount;
    const unitOriginalPrice = unitNetPrice + unitDiscount;

    const unitPriceFormatted =
      unitOriginalPrice > 0
        ? formatOrderCurrency(unitOriginalPrice, currency)
        : priceObj?.formattedAmount || formatOrderCurrency(0, currency);

    const itemTotalFormatted =
      unitOriginalPrice > 0
        ? formatOrderCurrency(unitOriginalPrice * qty, currency)
        : totalPriceObj?.formattedAmount || unitPriceFormatted;

    const productNameObj = item.productName as {
      translated?: string;
      original?: string;
    } | undefined;

    return {
      id: String(item._id || item.id || ''),
      name: String(
        productNameObj?.translated ||
          productNameObj?.original ||
          item.name ||
          item.itemName ||
          ''
      ),
      quantity: qty,
      price: unitPriceFormatted,
      totalPrice: itemTotalFormatted,
      originalPriceNum: unitOriginalPrice,
      netPriceNum: unitNetPrice,
      discountAmount: itemDiscount,
      isFree: unitNetPrice === 0 && unitOriginalPrice > 0,
      image: imageUrl,
      options
    };
  });

  const totalQuantity = items.reduce((acc, curr) => acc + (curr.quantity || 1), 0);
  const calculatedSubtotal = items.reduce(
    (acc, it) => acc + (it.originalPriceNum || 0) * (it.quantity || 1),
    0
  );

  const subtotalObj = summary.subtotal as { amount?: string | number } | undefined;
  const rawSubtotalNum = Number(subtotalObj?.amount ?? summary.subtotal ?? 0) || 0;
  const finalSubtotalNum =
    calculatedSubtotal > rawSubtotalNum ? calculatedSubtotal : rawSubtotalNum;
  const subtotalFormatted = formatOrderCurrency(finalSubtotalNum, currency);

  const shippingObj = summary.shipping as
    | { amount?: string | number; formattedAmount?: string }
    | undefined;
  const deliveryCostObj = logistics.deliveryCost as
    | { amount?: string | number }
    | undefined;
  const rawShippingNum =
    Number(shippingObj?.amount) ||
    Number(deliveryCostObj?.amount) ||
    Number(summary.shipping) ||
    0;
  const isFreeShipping = rawShippingNum === 0;
  const shippingFormatted =
    shippingObj?.formattedAmount || formatOrderCurrency(rawShippingNum, currency);

  const taxObj = summary.tax as
    | { amount?: string | number; formattedAmount?: string }
    | undefined;
  const summaryTaxObj = summary.taxSummary as
    | { taxAmount?: { amount?: string | number } }
    | undefined;
  const rawOrderTaxObj = rawOrder.taxSummary as
    | { totalTax?: { amount?: string | number } }
    | undefined;
  const rawTaxNum =
    Number(taxObj?.amount) ||
    Number(summaryTaxObj?.taxAmount?.amount) ||
    Number(rawOrderTaxObj?.totalTax?.amount) ||
    Number(summary.tax) ||
    0;
  const taxFormatted =
    taxObj?.formattedAmount || formatOrderCurrency(rawTaxNum, currency);

  const discountSummaryObj = summary.discount as
    | { formattedAmount?: string }
    | undefined;
  const discountFormatted =
    totalDiscountAmount > 0
      ? `-${formatOrderCurrency(totalDiscountAmount, currency)}`
      : discountSummaryObj?.formattedAmount &&
        discountSummaryObj.formattedAmount !== '$0.00'
      ? `-${discountSummaryObj.formattedAmount}`
      : null;

  const totalObj = summary.total as
    | { amount?: string | number; formattedAmount?: string }
    | undefined;
  const totalPriceObj = summary.totalPrice as
    | { amount?: string | number; formattedAmount?: string }
    | undefined;
  const rawTotalNum = Number(
    totalObj?.amount ?? totalPriceObj?.amount ?? summary.total ?? 0
  );
  const totalFormatted =
    totalObj?.formattedAmount ||
    totalPriceObj?.formattedAmount ||
    formatOrderCurrency(rawTotalNum, currency);

  const orderNumStr = rawOrder.number
    ? `#${String(rawOrder.number)}`
    : `#${orderId.substring(0, 8).toUpperCase()}`;

  return {
    orderId,
    orderNumber: orderNumStr,
    customerName: buyerName,
    customerEmail: buyerEmail,
    customerPhone: buyerPhone,
    shippingAddress: formattedAddress || null,
    items,
    totalQuantity,
    total: totalFormatted,
    totalAmount: rawTotalNum,
    subtotal: subtotalFormatted,
    subtotalAmount: finalSubtotalNum,
    shipping: shippingFormatted,
    shippingAmount: rawShippingNum,
    isFreeShipping,
    tax: taxFormatted,
    taxAmount: rawTaxNum,
    discount: discountFormatted,
    discountAmount: totalDiscountAmount,
    couponCode: couponCode || couponName || '',
    currency,
    paymentStatus: String(rawOrder.paymentStatus || 'PAID'),
    createdDate:
      (rawOrder.createdDate as string | undefined) ||
      (rawOrder._createdDate as string | undefined)
  };
}

export async function fetchNormalizedWixOrder(options: {
  orderId: string;
  apiKey: string;
  siteId?: string;
}): Promise<NormalizedOrderResponse | null> {
  const siteId = options.siteId?.trim() || DEFAULT_WIX_SITE_ID;
  const encodedId = encodeURIComponent(options.orderId);

  let rawOrder: Record<string, unknown> | null = null;

  const ecomRes = await wixOrderFetch(
    `/ecom/v1/orders/${encodedId}`,
    options.apiKey,
    siteId
  );
  if (ecomRes) {
    rawOrder = (ecomRes.order as Record<string, unknown>) || ecomRes;
  }

  if (!rawOrder) {
    const storesRes = await wixOrderFetch(
      `/stores/v2/orders/${encodedId}`,
      options.apiKey,
      siteId
    );
    if (storesRes) {
      rawOrder = (storesRes.order as Record<string, unknown>) || storesRes;
    }
  }

  if (!rawOrder) return null;
  return normalizeRawWixOrder(rawOrder, options.orderId);
}
