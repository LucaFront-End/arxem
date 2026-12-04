import React, { useEffect } from 'react';
import type { ActiveRoute } from './Navbar';
import type { CatalogProduct, SectorSlug } from '../data/catalogData';
import type { StoreFilterState } from '../lib/storeUrl';
import type { DynamicLandingEntry } from '../lib/landingService';
import {
  BRAND_SUFFIX,
  DEFAULT_SITE_ORIGIN,
  resolveSeoMetadata
} from '../lib/seoConfig';

interface SeoManagerProps {
  activeRoute: ActiveRoute;
  storeFilter: StoreFilterState;
  selectedIndustry: SectorSlug;
  selectedProduct: CatalogProduct;
  citySlug?: string;
  cityLanding?: DynamicLandingEntry | null;
  tiendaSlug?: string;
  tiendaLanding?: DynamicLandingEntry | null;
  vidrioSlug?: string;
  vidrioLanding?: DynamicLandingEntry | null;
  laminaSlug?: string;
  laminaLanding?: DynamicLandingEntry | null;
}

function upsertMetaTag(
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
) {
  if (typeof document === 'undefined') return;
  let el = document.head.querySelector(
    `meta[${attrName}="${attrValue}"]`
  ) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector(
    'link[rel="canonical"]'
  ) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function upsertJsonLd(payload?: Record<string, unknown>) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById('arxem-seo-jsonld');
  if (!payload) {
    existing?.remove();
    return;
  }
  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'arxem-seo-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(payload);
}

export const SeoManager: React.FC<SeoManagerProps> = ({
  activeRoute,
  storeFilter,
  selectedIndustry,
  selectedProduct,
  citySlug,
  cityLanding,
  tiendaSlug,
  tiendaLanding,
  vidrioSlug,
  vidrioLanding,
  laminaSlug,
  laminaLanding
}) => {
  useEffect(() => {
    const origin =
      typeof window !== 'undefined' &&
      !window.location.origin.includes('localhost')
        ? window.location.origin
        : DEFAULT_SITE_ORIGIN;

    const seo = resolveSeoMetadata({
      activeRoute,
      storeFilter,
      selectedIndustry,
      selectedProduct,
      citySlug,
      cityLanding,
      tiendaSlug,
      tiendaLanding,
      vidrioSlug,
      vidrioLanding,
      laminaSlug,
      laminaLanding,
      origin
    });

    const canonicalUrl = `${origin}${seo.canonicalPath}`;
    const keywords = [seo.primaryKeyword, ...seo.secondaryKeywords]
      .filter(Boolean)
      .join(', ');
    const ogImage =
      seo.ogImage || `${origin}/products/orbit-01-vidrio.png`;

    document.title = seo.title;

    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('name', 'keywords', keywords);
    upsertMetaTag('name', 'robots', seo.robots || 'index, follow');

    upsertMetaTag('property', 'og:title', seo.title);
    upsertMetaTag('property', 'og:description', seo.description);
    upsertMetaTag('property', 'og:url', canonicalUrl);
    upsertMetaTag('property', 'og:type', seo.ogType || 'website');
    upsertMetaTag('property', 'og:site_name', BRAND_SUFFIX);
    upsertMetaTag('property', 'og:locale', 'es_MX');
    upsertMetaTag('property', 'og:image', ogImage);

    upsertMetaTag('name', 'twitter:card', 'summary_large_image');
    upsertMetaTag('name', 'twitter:title', seo.title);
    upsertMetaTag('name', 'twitter:description', seo.description);
    upsertMetaTag('name', 'twitter:image', ogImage);

    upsertCanonical(canonicalUrl);
    upsertJsonLd(seo.jsonLd);
  }, [
    activeRoute,
    storeFilter,
    selectedIndustry,
    selectedProduct,
    citySlug,
    cityLanding,
    tiendaSlug,
    tiendaLanding,
    vidrioSlug,
    vidrioLanding,
    laminaSlug,
    laminaLanding
  ]);

  return null;
};
