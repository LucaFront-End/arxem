import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState
} from 'react';
import { CATALOG_PRODUCTS, type CatalogProduct } from '../data/catalogData';
import {
  DEFAULT_GLASS_M2_RATES_MXN,
  DEFAULT_LEAD_M2_RATES_MXN,
  fetchLiveCatalogWithWixAndBanxico,
  normalizeLeadGlassCatalog,
  resolveGlassPricePerM2Mxn,
  resolveLeadPricePerM2Mxn,
  type ExchangeRateInfo,
  type LiveCatalogResult
} from '../lib/wixHeadless';

export type DisplayCurrency = 'MXN' | 'USD';

export interface FormatPriceOptions {
  priceUsd?: number;
  decimals?: number;
  showCode?: boolean;
}

interface CatalogContextValue {
  products: CatalogProduct[];
  exchangeRate: ExchangeRateInfo | null;
  leadM2RatesMxn: Record<string, number>;
  glassM2RatesMxn: Record<string, number>;
  getLeadPricePerM2Mxn: (thicknessMm: number) => number;
  getGlassPricePerM2Mxn: (thicknessMm: number, origin?: string) => number;
  effectiveRate: number;
  isLiveSynced: boolean;
  currency: DisplayCurrency;
  setCurrency: (c: DisplayCurrency) => void;
  toggleCurrency: () => void;
  formatPrice: (amountMxn: number, opts?: FormatPriceOptions) => string;
  refreshCatalog: () => Promise<void>;
}

const STORAGE_KEY = 'arxem_live_catalog_v2';
const CURRENCY_STORAGE_KEY = 'arxem_currency_v1';
const FALLBACK_EFFECTIVE_RATE = 20.55;

const INITIAL_CLEAN_CATALOG = normalizeLeadGlassCatalog(CATALOG_PRODUCTS);

const CatalogContext = createContext<CatalogContextValue>({
  products: INITIAL_CLEAN_CATALOG,
  exchangeRate: null,
  leadM2RatesMxn: DEFAULT_LEAD_M2_RATES_MXN,
  glassM2RatesMxn: DEFAULT_GLASS_M2_RATES_MXN,
  getLeadPricePerM2Mxn: (t) => resolveLeadPricePerM2Mxn(t, DEFAULT_LEAD_M2_RATES_MXN),
  getGlassPricePerM2Mxn: (t, o) =>
    resolveGlassPricePerM2Mxn(t, o, DEFAULT_GLASS_M2_RATES_MXN),
  effectiveRate: FALLBACK_EFFECTIVE_RATE,
  isLiveSynced: false,
  currency: 'MXN',
  setCurrency: () => { },
  toggleCurrency: () => { },
  formatPrice: (amountMxn, opts) => {
    const decimals = opts?.decimals ?? 2;
    const formatted = amountMxn.toLocaleString('es-MX', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    return opts?.showCode ? `$${formatted} MXN` : `$${formatted}`;
  },
  refreshCatalog: async () => { }
});

function readStoredCurrency(): DisplayCurrency {
  if (typeof window === 'undefined') return 'MXN';
  try {
    const val = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (val === 'USD' || val === 'MXN') return val;
  } catch {
    // Ignore storage access errors
  }
  return 'MXN';
}

function readCachedCatalog(): {
  products: CatalogProduct[];
  exchangeRate: ExchangeRateInfo | null;
  leadM2RatesMxn: Record<string, number>;
  glassM2RatesMxn: Record<string, number>;
} {
  if (typeof window === 'undefined') {
    return {
      products: INITIAL_CLEAN_CATALOG,
      exchangeRate: null,
      leadM2RatesMxn: DEFAULT_LEAD_M2_RATES_MXN,
      glassM2RatesMxn: DEFAULT_GLASS_M2_RATES_MXN
    };
  }
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        products: INITIAL_CLEAN_CATALOG,
        exchangeRate: null,
        leadM2RatesMxn: DEFAULT_LEAD_M2_RATES_MXN,
        glassM2RatesMxn: DEFAULT_GLASS_M2_RATES_MXN
      };
    }
    const parsed = JSON.parse(raw) as Partial<LiveCatalogResult>;
    if (Array.isArray(parsed.products) && parsed.products.length > 0) {
      return {
        products: normalizeLeadGlassCatalog(parsed.products),
        exchangeRate: parsed.exchangeRate ?? null,
        leadM2RatesMxn: parsed.leadM2RatesMxn ?? DEFAULT_LEAD_M2_RATES_MXN,
        glassM2RatesMxn: parsed.glassM2RatesMxn ?? DEFAULT_GLASS_M2_RATES_MXN
      };
    }
  } catch {
    // Ignore invalid cache
  }
  return {
    products: INITIAL_CLEAN_CATALOG,
    exchangeRate: null,
    leadM2RatesMxn: DEFAULT_LEAD_M2_RATES_MXN,
    glassM2RatesMxn: DEFAULT_GLASS_M2_RATES_MXN
  };
}

export const CatalogProvider: React.FC<{ children: React.ReactNode }> = ({
  children
}) => {
  const initialCache = readCachedCatalog();
  const [products, setProducts] = useState<CatalogProduct[]>(
    initialCache.products
  );
  const [exchangeRate, setExchangeRate] = useState<ExchangeRateInfo | null>(
    initialCache.exchangeRate
  );
  const [leadM2RatesMxn, setLeadM2RatesMxn] = useState<Record<string, number>>(
    initialCache.leadM2RatesMxn
  );
  const [glassM2RatesMxn, setGlassM2RatesMxn] = useState<
    Record<string, number>
  >(initialCache.glassM2RatesMxn);
  const [isLiveSynced, setIsLiveSynced] = useState<boolean>(false);
  const [currency, setCurrencyState] = useState<DisplayCurrency>(() =>
    readStoredCurrency()
  );
  const lastFetchedAtRef = useRef<number>(0);

  const effectiveRate =
    exchangeRate?.effectiveRate && exchangeRate.effectiveRate > 0
      ? exchangeRate.effectiveRate
      : FALLBACK_EFFECTIVE_RATE;

  const setCurrency = useCallback((next: DisplayCurrency) => {
    setCurrencyState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CURRENCY_STORAGE_KEY, next);
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const toggleCurrency = useCallback(() => {
    setCurrencyState((prev) => {
      const next: DisplayCurrency = prev === 'MXN' ? 'USD' : 'MXN';
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(CURRENCY_STORAGE_KEY, next);
        } catch {
          // Ignore storage quota errors
        }
      }
      return next;
    });
  }, []);

  const formatPrice = useCallback(
    (amountMxn: number, opts?: FormatPriceOptions): string => {
      const decimals = opts?.decimals ?? 2;
      if (currency === 'USD') {
        const usdVal =
          opts?.priceUsd && opts.priceUsd > 0
            ? opts.priceUsd
            : amountMxn / effectiveRate;
        const formatted = usdVal.toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals
        });
        return `$${formatted} USD`;
      }
      const formatted = amountMxn.toLocaleString('es-MX', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
      return opts?.showCode ? `$${formatted} MXN` : `$${formatted}`;
    },
    [currency, effectiveRate]
  );

  const getLeadPricePerM2Mxn = useCallback(
    (thicknessMm: number) =>
      resolveLeadPricePerM2Mxn(thicknessMm, leadM2RatesMxn),
    [leadM2RatesMxn]
  );

  const getGlassPricePerM2Mxn = useCallback(
    (thicknessMm: number, origin?: string) =>
      resolveGlassPricePerM2Mxn(thicknessMm, origin, glassM2RatesMxn),
    [glassM2RatesMxn]
  );

  const refreshCatalog = useCallback(async () => {
    lastFetchedAtRef.current = Date.now();
    let result: LiveCatalogResult | null = null;

    try {
      const res = await fetch('/api/catalog', {
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const json = (await res.json()) as LiveCatalogResult;
        if (Array.isArray(json.products) && json.products.length > 0) {
          result = json;
        }
      }
    } catch {
      // Fallback directly to browser-side Wix Headless + Banxico sync
    }

    if (!result) {
      try {
        result = await fetchLiveCatalogWithWixAndBanxico();
      } catch {
        // Keep static catalog if offline
      }
    }

    if (result && Array.isArray(result.products) && result.products.length > 0) {
      setProducts(result.products);
      setExchangeRate(result.exchangeRate);
      if (result.leadM2RatesMxn) {
        setLeadM2RatesMxn(result.leadM2RatesMxn);
      }
      if (result.glassM2RatesMxn) {
        setGlassM2RatesMxn(result.glassM2RatesMxn);
      }
      setIsLiveSynced(result.source === 'wix-headless');
      try {
        window.sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            products: result.products,
            exchangeRate: result.exchangeRate,
            leadM2RatesMxn: result.leadM2RatesMxn,
            glassM2RatesMxn: result.glassM2RatesMxn,
            syncedAt: result.syncedAt
          })
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    const REVALIDATE_MS = 45_000;
    const maybeRevalidate = () => {
      if (Date.now() - lastFetchedAtRef.current > REVALIDATE_MS) {
        void refreshCatalog();
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        maybeRevalidate();
      }
    };

    window.addEventListener('focus', maybeRevalidate);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', maybeRevalidate);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refreshCatalog]);

  return (
    <CatalogContext.Provider
      value={{
        products,
        exchangeRate,
        leadM2RatesMxn,
        glassM2RatesMxn,
        getLeadPricePerM2Mxn,
        getGlassPricePerM2Mxn,
        effectiveRate,
        isLiveSynced,
        currency,
        setCurrency,
        toggleCurrency,
        formatPrice,
        refreshCatalog
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
};

export function useCatalog(): CatalogContextValue {
  return useContext(CatalogContext);
}
