import React, { useEffect, useRef, useState } from 'react';
import {
  DEFAULT_TRACKING_CONFIG,
  TRACKING_CONFIG_EVENT,
  fetchPublicTrackingConfig,
  getCachedTrackingConfig,
  normalizeTrackingConfig,
  type TrackingConfig
} from '../lib/trackingService';
import { flushPendingMetaPixelEvents, type FbqFn } from '../lib/metaPixel';

const SLOT_ATTR = 'data-arxem-tracking-slot';

function extractPixelIdFallback(code = ''): string {
  const text = String(code || '');
  const initMatch = text.match(/fbq\(\s*['"]init['"]\s*,\s*['"](\d{8,24})['"]/i);
  if (initMatch?.[1]) return initMatch[1];
  const imgMatch = text.match(/facebook\.com\/tr\?id=(\d{8,24})/i);
  if (imgMatch?.[1]) return imgMatch[1];
  return '';
}

function clearInjectedSlot(slotName: string): void {
  if (typeof document === 'undefined') return;
  const existing = document.querySelectorAll(`[${SLOT_ATTR}="${slotName}"]`);
  existing.forEach((el) => el.remove());
}

function injectHtmlSlot(
  slotName: string,
  rawCode: string,
  container: HTMLElement | null
): void {
  clearInjectedSlot(slotName);
  if (!container || typeof document === 'undefined') return;

  const trimmed = String(rawCode || '').trim();
  if (!trimmed) return;

  const hasHtmlTags = /<\s*[a-zA-Z!/]/.test(trimmed);
  if (!hasHtmlTags) {
    const scriptEl = document.createElement('script');
    scriptEl.setAttribute(SLOT_ATTR, slotName);
    scriptEl.textContent = trimmed;
    container.appendChild(scriptEl);
    return;
  }

  const template = document.createElement('template');
  template.innerHTML = trimmed;
  const nodes = Array.from(template.content.childNodes);

  for (const node of nodes) {
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const elem = node as Element;

    if (elem.tagName === 'SCRIPT') {
      const scriptEl = document.createElement('script');
      for (const attr of Array.from(elem.attributes)) {
        scriptEl.setAttribute(attr.name, attr.value);
      }
      scriptEl.setAttribute(SLOT_ATTR, slotName);
      if (elem.textContent) {
        scriptEl.textContent = elem.textContent;
      }
      container.appendChild(scriptEl);
    } else {
      const cloned = elem.cloneNode(true) as Element;
      if (typeof cloned.setAttribute === 'function') {
        cloned.setAttribute(SLOT_ATTR, slotName);
      }
      const nestedScripts =
        typeof cloned.querySelectorAll === 'function'
          ? Array.from(cloned.querySelectorAll('script'))
          : [];
      for (const oldScript of nestedScripts) {
        const freshScript = document.createElement('script');
        for (const attr of Array.from(oldScript.attributes)) {
          freshScript.setAttribute(attr.name, attr.value);
        }
        freshScript.textContent = oldScript.textContent || '';
        oldScript.replaceWith(freshScript);
      }
      container.appendChild(cloned);
    }
  }
}

function ensureMetaPixelRuntime(pixelId: string): void {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    !pixelId
  ) {
    return;
  }

  if (typeof window.fbq !== 'function') {
    const fbqFn: FbqFn = function (...args: unknown[]) {
      if (fbqFn.callMethod) {
        fbqFn.callMethod(...args);
      } else {
        fbqFn.queue?.push(args);
      }
    };
    fbqFn.queue = [];
    fbqFn.loaded = true;
    fbqFn.version = '2.0';
    fbqFn.push = (...args: unknown[]) => fbqFn(...args);

    window.fbq = fbqFn;
    if (!window._fbq) window._fbq = fbqFn;

    const scriptEl = document.createElement('script');
    scriptEl.async = true;
    scriptEl.src = 'https://connect.facebook.net/en_US/fbevents.js';
    scriptEl.setAttribute(SLOT_ATTR, 'meta-fbevents');
    const firstScript = document.getElementsByTagName('script')[0];
    if (firstScript?.parentNode) {
      firstScript.parentNode.insertBefore(scriptEl, firstScript);
    } else {
      document.head.appendChild(scriptEl);
    }
  }

  if (!window._arxemMetaInitializedIds) {
    window._arxemMetaInitializedIds = new Set<string>();
  }

  if (!window._arxemMetaInitializedIds.has(pixelId)) {
    window.fbq('init', pixelId);
    window._arxemMetaInitializedIds.add(pixelId);
  }

  clearInjectedSlot('meta-noscript');
  const noscript = document.createElement('noscript');
  noscript.setAttribute(SLOT_ATTR, 'meta-noscript');
  const img = document.createElement('img');
  img.height = 1;
  img.width = 1;
  img.style.display = 'none';
  img.alt = '';
  img.src = `https://www.facebook.com/tr?id=${encodeURIComponent(
    pixelId
  )}&ev=PageView&noscript=1`;
  noscript.appendChild(img);
  document.body.appendChild(noscript);
}

interface TrackingScriptsManagerProps {
  routeKey: string;
}

export const TrackingScriptsManager: React.FC<TrackingScriptsManagerProps> = ({
  routeKey
}) => {
  const [config, setConfig] = useState<TrackingConfig>(() => {
    const cached = getCachedTrackingConfig();
    return cached || { ...DEFAULT_TRACKING_CONFIG };
  });
  const lastTrackedRouteRef = useRef('');
  const lastAppliedSlotsRef = useRef<{
    metaCustom: string | null;
    customHead: string | null;
    customBody: string | null;
  }>({
    metaCustom: null,
    customHead: null,
    customBody: null
  });

  useEffect(() => {
    let active = true;
    void fetchPublicTrackingConfig().then((res) => {
      if (typeof window !== 'undefined') {
        window._arxemTrackingResolved = true;
      }
      if (!active || !res?.config) return;
      const next = normalizeTrackingConfig(res.config);
      const effectivePixel =
        next.metaPixelId || extractPixelIdFallback(next.metaCustomCode);
      if (!next.metaEnabled || !effectivePixel) {
        if (typeof window !== 'undefined') {
          window._arxemPendingMetaEvents = [];
        }
      }
      setConfig((prev) =>
        JSON.stringify(prev) === JSON.stringify(next) ? prev : next
      );
    });

    const handleUpdated = (event: Event) => {
      const customEv = event as CustomEvent<TrackingConfig>;
      if (customEv?.detail) {
        if (typeof window !== 'undefined') {
          window._arxemTrackingResolved = true;
        }
        const next = normalizeTrackingConfig(customEv.detail);
        setConfig(next);
        lastTrackedRouteRef.current = '';
      }
    };

    window.addEventListener(TRACKING_CONFIG_EVENT, handleUpdated);
    return () => {
      active = false;
      window.removeEventListener(TRACKING_CONFIG_EVENT, handleUpdated);
    };
  }, []);

  const effectivePixelId =
    config.metaPixelId || extractPixelIdFallback(config.metaCustomCode);

  useEffect(() => {
    if (typeof document === 'undefined') return;

    if (config.metaEnabled && effectivePixelId) {
      ensureMetaPixelRuntime(effectivePixelId);
      const currentKey = `${effectivePixelId}::${routeKey}`;
      if (
        lastTrackedRouteRef.current !== currentKey &&
        typeof window.fbq === 'function'
      ) {
        lastTrackedRouteRef.current = currentKey;
        window.fbq('track', 'PageView');
      }
      flushPendingMetaPixelEvents();
    } else {
      clearInjectedSlot('meta-noscript');
    }

    const desiredMetaCustom =
      config.metaEnabled && config.metaCustomCode
        ? config.metaCustomCode.trim()
        : '';
    if (lastAppliedSlotsRef.current.metaCustom !== desiredMetaCustom) {
      lastAppliedSlotsRef.current.metaCustom = desiredMetaCustom;
      if (desiredMetaCustom) {
        injectHtmlSlot('meta-custom', desiredMetaCustom, document.head);
      } else {
        clearInjectedSlot('meta-custom');
      }
    }

    const desiredCustomHead =
      config.customEnabled && config.customHeadCode
        ? config.customHeadCode.trim()
        : '';
    if (lastAppliedSlotsRef.current.customHead !== desiredCustomHead) {
      lastAppliedSlotsRef.current.customHead = desiredCustomHead;
      if (desiredCustomHead) {
        injectHtmlSlot('custom-head', desiredCustomHead, document.head);
      } else {
        clearInjectedSlot('custom-head');
      }
    }

    const desiredCustomBody =
      config.customEnabled && config.customBodyCode
        ? config.customBodyCode.trim()
        : '';
    if (lastAppliedSlotsRef.current.customBody !== desiredCustomBody) {
      lastAppliedSlotsRef.current.customBody = desiredCustomBody;
      if (desiredCustomBody) {
        injectHtmlSlot('custom-body', desiredCustomBody, document.body);
      } else {
        clearInjectedSlot('custom-body');
      }
    }
  }, [
    config.metaEnabled,
    effectivePixelId,
    config.metaCustomCode,
    config.customEnabled,
    config.customHeadCode,
    config.customBodyCode,
    routeKey
  ]);

  useEffect(() => {
    if (!config.metaEnabled || !effectivePixelId) return;
    if (typeof window === 'undefined' || typeof window.fbq !== 'function') {
      return;
    }

    const currentKey = `${effectivePixelId}::${routeKey}`;
    if (lastTrackedRouteRef.current === currentKey) return;

    lastTrackedRouteRef.current = currentKey;
    window.fbq('track', 'PageView');
  }, [config.metaEnabled, effectivePixelId, routeKey]);

  return null;
};
