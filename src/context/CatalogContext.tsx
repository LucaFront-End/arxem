import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState
} from 'react';
import { CATALOG_PRODUCTS, type CatalogProduct } from '../data/catalogData';
import {
  fetchLiveCatalogWithWixAndBanxico,
  type ExchangeRateInfo,
  type LiveCatalogResult
} from '../lib/wixHeadless';

interface CatalogContextValue {
  products: CatalogProduct[];
  exchangeRate: ExchangeRateInfo | null;
  isLiveSynced: boolean;
  refreshCatalog: () => Promise<void>;
}

const STORAGE_KEY = 'arxem_live_catalog_v1';

const CatalogContext = createContext<CatalogContextValue>({
  products: CATALOG_PRODUCTS,
  exchangeRate: null,
  isLiveSynced: false,
  refreshCatalog: async () => {}
});

function readCachedCatalog(): {
  products: CatalogProduct[];
  exchangeRate: ExchangeRateInfo | null;
} {
  if (typeof window === 'undefined') {
    return { products: CATALOG_PRODUCTS, exchangeRate: null };
  }
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return { products: CATALOG_PRODUCTS, exchangeRate: null };
    const parsed = JSON.parse(raw) as Partial<LiveCatalogResult>;
    if (Array.isArray(parsed.products) && parsed.products.length > 0) {
      return {
        products: parsed.products,
        exchangeRate: parsed.exchangeRate ?? null
      };
    }
  } catch {
    // Ignore invalid cache
  }
  return { products: CATALOG_PRODUCTS, exchangeRate: null };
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
  const [isLiveSynced, setIsLiveSynced] = useState<boolean>(false);

  const refreshCatalog = useCallback(async () => {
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
      setIsLiveSynced(result.source === 'wix-headless');
      try {
        window.sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            products: result.products,
            exchangeRate: result.exchangeRate,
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

  return (
    <CatalogContext.Provider
      value={{
        products,
        exchangeRate,
        isLiveSynced,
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
