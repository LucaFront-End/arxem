import React, { useState, useEffect, useCallback } from 'react';
import { Navbar, ActiveRoute } from './components/Navbar';
import { Footer } from './components/Footer';
import { SeoManager } from './components/SeoManager';
import { HomeView } from './views/HomeView';
import { StoreView } from './views/StoreView';
import { ProductDetailView } from './views/ProductDetailView';
import { CustomGlassLanding } from './views/CustomGlassLanding';
import { CustomShieldingLanding } from './views/CustomShieldingLanding';
import { LeadGlassCampaignLanding } from './views/LeadGlassCampaignLanding';
import { AboutView } from './views/AboutView';
import { ContactView } from './views/ContactView';
import { ThankYouView } from './views/ThankYouView';
import { IndustriesHubView } from './views/IndustriesHubView';
import { DentistasLanding } from './views/industries/DentistasLanding';
import { ClinicasLanding } from './views/industries/ClinicasLanding';
import { VeterinariasLanding } from './views/industries/VeterinariasLanding';
import { ConstructorasLanding } from './views/industries/ConstructorasLanding';
import { LaboratoriosLanding } from './views/industries/LaboratoriosLanding';
import { CartDrawer, CartItem } from './components/Overlays';
import { WixChatWidget } from './components/chat/WixChatWidget';
import { CatalogDownloadPopup } from './components/CatalogDownloadPopup';
import {
  CATALOG_PRODUCTS,
  CatalogProduct,
  StorePillar,
  SectorSlug
} from './data/catalogData';
import { useCatalog } from './context/CatalogContext';
import { slugifyProduct } from './lib/catalogFeed';
import { isStaleBuildDetected } from './lib/versionGuard';
import {
  DEFAULT_STORE_FILTER,
  buildStoreUrl,
  parseStoreUrl,
  resolveStoreFilterFromNavOptions,
  isKnownStoreCollectionSegment,
  type StoreFilterState
} from './lib/storeUrl';
import { trackAddToCart } from './lib/metaPixel';
import { TrackingScriptsManager } from './components/TrackingScriptsManager';
import { MetaAdminView } from './views/MetaAdminView';
import { ZonasView } from './views/ZonasView';
import { DynamicHomeLandingView } from './views/DynamicHomeLandingView';
import { DynamicStoreLandingView } from './views/DynamicStoreLandingView';
import { DynamicGlassLandingView } from './views/DynamicGlassLandingView';
import { DynamicShieldingLandingView } from './views/DynamicShieldingLandingView';
import { TypographyDemoLandingView } from './views/TypographyDemoLandingView';
import { AccountView } from './views/AccountView';
import { PolicyView } from './views/PolicyView';
import { VisualAssistControl } from './components/VisualAssistControl';
import type { DynamicLandingEntry } from './lib/landingService';
import { setActivePageWhatsAppHook } from './data/taxonomyData';

const DEFAULT_PRODUCT =
  CATALOG_PRODUCTS.find((p) => p.id.includes('b2c5150a')) || CATALOG_PRODUCTS[0];

function normalizeNameSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'producto'
  );
}

const INDUSTRY_SLUG_ALIASES: Record<string, SectorSlug> = {
  dentistas: 'dentistas',
  odontologia: 'dentistas',
  clinicas: 'clinicas',
  hospitales: 'clinicas',
  'clinicas-y-hospitales': 'clinicas',
  veterinarias: 'veterinarias',
  veterinaria: 'veterinarias',
  constructoras: 'constructoras',
  arquitectura: 'constructoras',
  laboratorios: 'laboratorios',
  gabinetes: 'laboratorios'
};

function parsePathname(
  pathname: string,
  catalogList: CatalogProduct[] = CATALOG_PRODUCTS
): {
  route: ActiveRoute;
  product: CatalogProduct;
  industrySlug?: SectorSlug;
  citySlug?: string;
  tiendaSlug?: string;
  vidrioSlug?: string;
  laminaSlug?: string;
  authMode?: 'login' | 'register';
} {
  const defaultProd =
    catalogList.find((p) => p.id.includes('b2c5150a')) ||
    catalogList[0] ||
    DEFAULT_PRODUCT;
  const clean = pathname.replace(/\/+$/, '') || '/';

  if (clean === '/' || clean === '/home') {
    return { route: 'home', product: defaultProd };
  }
  if (clean === '/tiendas') {
    return { route: 'zonas', product: defaultProd };
  }
  if (clean.startsWith('/tiendas/')) {
    const tiendaSlug = decodeURIComponent(clean.replace(/^\/tiendas\/?/, ''))
      .replace(/^\/+|\/+$/g, '')
      .toLowerCase();
    if (tiendaSlug) {
      return { route: 'tienda-landing', product: defaultProd, tiendaSlug };
    }
    return { route: 'zonas', product: defaultProd };
  }
  if (clean === '/vidrios') {
    return { route: 'zonas', product: defaultProd };
  }
  if (clean.startsWith('/vidrios/') || clean.startsWith('/vidrio-personalizado/')) {
    const vidrioSlug = decodeURIComponent(
      clean.replace(/^\/(vidrios|vidrio-personalizado)\/?/, '')
    )
      .replace(/^\/+|\/+$/g, '')
      .toLowerCase();
    if (vidrioSlug) {
      return { route: 'vidrio-landing', product: defaultProd, vidrioSlug };
    }
    return { route: 'vidrio-personalizado', product: defaultProd };
  }
  if (clean === '/laminas') {
    return { route: 'zonas', product: defaultProd };
  }
  if (clean.startsWith('/laminas/') || clean.startsWith('/blindaje-personalizado/')) {
    const laminaSlug = decodeURIComponent(
      clean.replace(/^\/(laminas|blindaje-personalizado)\/?/, '')
    )
      .replace(/^\/+|\/+$/g, '')
      .toLowerCase();
    if (laminaSlug) {
      return { route: 'lamina-landing', product: defaultProd, laminaSlug };
    }
    return { route: 'blindaje-personalizado', product: defaultProd };
  }
  if (clean === '/tienda' || clean.startsWith('/tienda/')) {
    if (clean.startsWith('/tienda/')) {
      const seg = decodeURIComponent(clean.replace(/^\/tienda\/?/, ''))
        .replace(/^\/+|\/+$/g, '');
      if (seg && !isKnownStoreCollectionSegment(seg)) {
        return {
          route: 'tienda-landing',
          product: defaultProd,
          tiendaSlug: seg.toLowerCase()
        };
      }
    }
    return { route: 'tienda', product: defaultProd };
  }
  if (clean === '/industrias') {
    return { route: 'industrias', product: defaultProd };
  }
  if (clean.startsWith('/industrias/')) {
    const seg = decodeURIComponent(clean.replace(/^\/industrias\//, '')).toLowerCase();
    const resolvedIndustry = INDUSTRY_SLUG_ALIASES[seg];
    if (resolvedIndustry) {
      return {
        route: 'industria-detalle',
        product: defaultProd,
        industrySlug: resolvedIndustry
      };
    }
    return { route: 'industrias', product: defaultProd };
  }
  if (clean === '/nosotros') {
    return { route: 'nosotros', product: defaultProd };
  }
  if (clean === '/vidrio-personalizado') {
    return { route: 'vidrio-personalizado', product: defaultProd };
  }
  if (clean === '/blindaje-personalizado') {
    return { route: 'blindaje-personalizado', product: defaultProd };
  }
  if (clean === '/campana-vidrio' || clean === '/vidrio-emplomado') {
    return { route: 'campana-vidrio', product: defaultProd };
  }
  if (clean === '/contacto') {
    return { route: 'contacto', product: defaultProd };
  }
  if (clean === '/thank-you' || clean === '/gracias') {
    return { route: 'thank-you', product: defaultProd };
  }
  if (clean === '/admin-meta') {
    return { route: 'admin-meta', product: defaultProd };
  }
  if (clean === '/demo-tipografia' || clean === '/landing-tipografia') {
    return { route: 'demo-tipografia', product: defaultProd };
  }
  if (clean === '/registro') {
    return { route: 'cuenta', product: defaultProd, authMode: 'register' };
  }
  if (clean === '/cuenta' || clean === '/login' || clean === '/iniciar-sesion') {
    return { route: 'cuenta', product: defaultProd, authMode: 'login' };
  }
  if (
    clean === '/politica-de-envios' ||
    clean === '/politicas-de-envio' ||
    clean === '/politicas-de-envios' ||
    clean === '/envios'
  ) {
    return { route: 'politica-envios', product: defaultProd };
  }
  if (
    clean === '/politica-de-devoluciones' ||
    clean === '/politicas-de-devolucion' ||
    clean === '/devoluciones' ||
    clean === '/garantias'
  ) {
    return { route: 'politica-devoluciones', product: defaultProd };
  }
  if (
    clean === '/aviso-de-privacidad' ||
    clean === '/politica-de-privacidad' ||
    clean === '/privacidad'
  ) {
    return { route: 'aviso-privacidad', product: defaultProd };
  }
  if (clean === '/zonas' || clean === '/ciudades') {
    return { route: 'zonas', product: defaultProd };
  }
  if (
    clean.startsWith('/ciudades/') ||
    clean.startsWith('/zonas/') ||
    clean.startsWith('/landing/')
  ) {
    const citySlug = decodeURIComponent(
      clean.replace(/^\/(ciudades|zonas|landing)\/?/, '')
    )
      .replace(/^\/+|\/+$/g, '')
      .toLowerCase();
    if (citySlug) {
      return { route: 'ciudad-landing', product: defaultProd, citySlug };
    }
    return { route: 'zonas', product: defaultProd };
  }
  if (clean.startsWith('/producto')) {
    const slugPart = decodeURIComponent(clean.replace(/^\/producto\/?/, '')).toLowerCase();
    if (slugPart) {
      const matched = catalogList.find((p) => {
        const cleanShortId = p.id.replace(/^Product_/i, '').slice(0, 8).toLowerCase();
        return (
          slugifyProduct(p) === slugPart ||
          p.id.toLowerCase() === slugPart ||
          slugPart.endsWith(`-${cleanShortId}`) ||
          // Legacy backward-compatibility for earlier `<name>-product_` URLs
          slugPart === `${normalizeNameSlug(p.name)}-product_`
        );
      });
      if (matched) {
        return { route: 'producto', product: matched };
      }
    }
    return { route: 'producto', product: defaultProd };
  }

  return { route: 'home', product: defaultProd };
}

function buildUrlForRoute(
  route: ActiveRoute,
  product?: CatalogProduct,
  industrySlug?: SectorSlug,
  citySlug?: string,
  tiendaSlug?: string,
  vidrioSlug?: string,
  laminaSlug?: string
): string {
  switch (route) {
    case 'home':
      return '/';
    case 'tienda':
      return '/tienda';
    case 'industrias':
      return '/industrias';
    case 'industria-detalle':
      return `/industrias/${industrySlug || 'clinicas'}`;
    case 'nosotros':
      return '/nosotros';
    case 'vidrio-personalizado':
      return '/vidrio-personalizado';
    case 'blindaje-personalizado':
      return '/blindaje-personalizado';
    case 'campana-vidrio':
      return '/campana-vidrio';
    case 'contacto':
      return '/contacto';
    case 'thank-you':
      return '/thank-you';
    case 'admin-meta':
      return '/admin-meta';
    case 'demo-tipografia':
      return '/demo-tipografia';
    case 'cuenta':
      return '/cuenta';
    case 'politica-envios':
      return '/politica-de-envios';
    case 'politica-devoluciones':
      return '/politica-de-devoluciones';
    case 'aviso-privacidad':
      return '/aviso-de-privacidad';
    case 'zonas':
      return '/zonas';
    case 'ciudad-landing':
      return `/ciudades/${citySlug || ''}`;
    case 'tienda-landing':
      return `/tiendas/${tiendaSlug || ''}`;
    case 'vidrio-landing':
      return `/vidrios/${vidrioSlug || ''}`;
    case 'lamina-landing':
      return `/laminas/${laminaSlug || ''}`;
    case 'producto':
      return `/producto/${slugifyProduct(product || DEFAULT_PRODUCT)}`;
    default:
      return '/';
  }
}

export function App() {
  const { products } = useCatalog();
  const initialLocation = parsePathname(
    typeof window !== 'undefined' ? window.location.pathname : '/',
    products
  );

  const [activeRoute, setActiveRoute] = useState<ActiveRoute>(initialLocation.route);
  const [selectedIndustry, setSelectedIndustry] = useState<SectorSlug>(
    initialLocation.industrySlug || 'clinicas'
  );
  const [selectedCitySlug, setSelectedCitySlug] = useState<string>(
    initialLocation.citySlug || ''
  );
  const [resolvedCityLanding, setResolvedCityLanding] =
    useState<DynamicLandingEntry | null>(null);
  const [selectedTiendaSlug, setSelectedTiendaSlug] = useState<string>(
    initialLocation.tiendaSlug || ''
  );
  const [resolvedTiendaLanding, setResolvedTiendaLanding] =
    useState<DynamicLandingEntry | null>(null);
  const [selectedVidrioSlug, setSelectedVidrioSlug] = useState<string>(
    initialLocation.vidrioSlug || ''
  );
  const [resolvedVidrioLanding, setResolvedVidrioLanding] =
    useState<DynamicLandingEntry | null>(null);
  const [selectedLaminaSlug, setSelectedLaminaSlug] = useState<string>(
    initialLocation.laminaSlug || ''
  );
  const [resolvedLaminaLanding, setResolvedLaminaLanding] =
    useState<DynamicLandingEntry | null>(null);
  const [accountMode, setAccountMode] = useState<'login' | 'register'>(
    initialLocation.authMode || 'login'
  );
  const [storeFilter, setStoreFilter] = useState<StoreFilterState>(() =>
    typeof window !== 'undefined' &&
    (window.location.pathname === '/tienda' ||
      window.location.pathname.startsWith('/tienda/'))
      ? parseStoreUrl(window.location.pathname, window.location.search)
      : DEFAULT_STORE_FILTER
  );

  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct>(
    initialLocation.product
  );

  const [cartItems, setCartItems] = useState<CartItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem('arxem_cart_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore invalid stored cart
    }
    return [];
  });
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('arxem_cart_v1', JSON.stringify(cartItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartItems]);

  // Keep selectedProduct and cartItems synced with live Wix Headless + Banxico prices
  useEffect(() => {
    if (activeRoute === 'producto' && typeof window !== 'undefined') {
      const parsed = parsePathname(window.location.pathname, products);
      setSelectedProduct(parsed.product);
    } else {
      const updated = products.find((p) => p.id === selectedProduct.id);
      if (updated && updated !== selectedProduct) {
        setSelectedProduct(updated);
      }
    }

    setCartItems((prev) => {
      if (prev.length === 0) return prev;
      let changed = false;
      const next: CartItem[] = [];
      for (const item of prev) {
        const matchedProd = products.find((p) => p.id === item.product.id);
        if (!matchedProd) {
          changed = true;
          continue;
        }
        const matchedVar = matchedProd.variants.find(
          (v) => v.label === item.variantLabel
        );
        const livePrice = matchedVar ? matchedVar.price : matchedProd.basePrice;
        if (matchedProd !== item.product || livePrice !== item.unitPrice) {
          changed = true;
          next.push({
            ...item,
            product: matchedProd,
            unitPrice: livePrice
          });
        } else {
          next.push(item);
        }
      }
      return changed ? next : prev;
    });
  }, [products, activeRoute, selectedProduct.id]);

  const trackingRouteKey = `${activeRoute}:${selectedIndustry}:${selectedCitySlug}:${selectedTiendaSlug}:${selectedVidrioSlug}:${selectedLaminaSlug}:${selectedProduct.id}:${storeFilter.collection}:${storeFilter.subcategory || ''}:${storeFilter.sector || ''}`;

  // Mantener actualizado el Hook de página activo en todos los enlaces de WhatsApp del sitio
  useEffect(() => {
    const STATIC_HOOKS: Record<string, string> = {
      home: 'protección y blindaje radiológico',
      tienda: 'equipos e insumos del Catálogo Clínico',
      industrias: 'soluciones de blindaje radiológico por industria',
      nosotros: 'ARXEM Protección Radiológica',
      'vidrio-personalizado': 'Vidrios Emplomados a Medida',
      'blindaje-personalizado': 'Láminas y Rollos de Plomo para Blindaje',
      'campana-vidrio': 'Vidrio Emplomado Certificado NOM-229',
      contacto: 'asesoría técnica en protección radiológica',
      zonas: 'cobertura nacional de blindaje radiológico',
      'thank-you': 'mi pedido en ARXEM',
      'demo-tipografia': 'Cotización de Láminas de Plomo para Rayos X en Tepatitlán Jalisco',
      cuenta: 'mi cuenta y cotizaciones en ARXEM',
      'politica-envios': 'Política de Envíos y Cobertura Nacional ARXEM',
      'politica-devoluciones': 'Política de Devoluciones y Garantías ARXEM',
      'aviso-privacidad': 'Aviso de Privacidad y Datos Fiscales ARXEM',
    };

    const INDUSTRY_HOOKS: Record<SectorSlug, string> = {
      dentistas: 'protección radiológica para Dentistas',
      clinicas: 'blindaje radiológico para Clínicas y Hospitales',
      veterinarias: 'protección radiológica para Veterinarias',
      constructoras: 'blindaje en plomo y vidrios para Constructoras',
      laboratorios: 'protección radiológica para Laboratorios',
    };

    let hook = STATIC_HOOKS[activeRoute] || '';
    if (activeRoute === 'ciudad-landing') {
      hook = resolvedCityLanding?.hook || 'Vidrios Emplomados en México';
    } else if (activeRoute === 'tienda-landing') {
      hook = resolvedTiendaLanding?.hook || 'Tienda de Equipo para Rayos X';
    } else if (activeRoute === 'vidrio-landing') {
      hook = resolvedVidrioLanding?.hook || 'Cotización de Vidrios Emplomados';
    } else if (activeRoute === 'lamina-landing') {
      hook = resolvedLaminaLanding?.hook || 'Cotización de Láminas de Plomo';
    } else if (activeRoute === 'producto') {
      hook = selectedProduct?.name || 'Catálogo Clínico ARXEM';
    } else if (activeRoute === 'industria-detalle') {
      hook = INDUSTRY_HOOKS[selectedIndustry] || `blindaje radiológico para ${selectedIndustry}`;
    }

    setActivePageWhatsAppHook(hook);
  }, [
    activeRoute,
    selectedIndustry,
    selectedProduct,
    resolvedCityLanding,
    resolvedTiendaLanding,
    resolvedVidrioLanding,
    resolvedLaminaLanding,
  ]);

  // Sync browser Back / Forward navigation (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parsePathname(window.location.pathname, products);
      setActiveRoute(parsed.route);
      if (parsed.route === 'tienda') {
        setStoreFilter(
          parseStoreUrl(window.location.pathname, window.location.search)
        );
      }
      if (parsed.route === 'industria-detalle' && parsed.industrySlug) {
        setSelectedIndustry(parsed.industrySlug);
      }
      if (parsed.route === 'ciudad-landing') {
        setSelectedCitySlug(parsed.citySlug || '');
      } else {
        setSelectedCitySlug('');
        setResolvedCityLanding(null);
      }
      if (parsed.route === 'tienda-landing') {
        setSelectedTiendaSlug(parsed.tiendaSlug || '');
      } else {
        setSelectedTiendaSlug('');
        setResolvedTiendaLanding(null);
      }
      if (parsed.route === 'vidrio-landing') {
        setSelectedVidrioSlug(parsed.vidrioSlug || '');
      } else {
        setSelectedVidrioSlug('');
        setResolvedVidrioLanding(null);
      }
      if (parsed.route === 'lamina-landing') {
        setSelectedLaminaSlug(parsed.laminaSlug || '');
      } else {
        setSelectedLaminaSlug('');
        setResolvedLaminaLanding(null);
      }
      if (parsed.route === 'cuenta' && parsed.authMode) {
        setAccountMode(parsed.authMode);
      }
      if (parsed.route === 'producto') {
        setSelectedProduct(parsed.product);
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [products]);

  const handleStoreFilterChange = useCallback(
    (nextFilter: StoreFilterState, opts?: { replace?: boolean }) => {
      setStoreFilter(nextFilter);
      const nextUrl = buildStoreUrl(nextFilter);
      const currentFullUrl = `${window.location.pathname}${window.location.search}`;
      if (currentFullUrl !== nextUrl) {
        if (opts?.replace) {
          window.history.replaceState({ route: 'tienda' }, '', nextUrl);
        } else {
          window.history.pushState({ route: 'tienda' }, '', nextUrl);
        }
      }
    },
    []
  );

  const handleNavigate = useCallback(
    (
      route: ActiveRoute,
      options?: {
        pillar?: StorePillar;
        category?: string;
        subcategory?: string;
        sector?: SectorSlug;
        industrySlug?: SectorSlug;
        productId?: string;
        citySlug?: string;
        tiendaSlug?: string;
        vidrioSlug?: string;
        laminaSlug?: string;
        authMode?: 'login' | 'register';
      }
    ) => {
      let nextStoreFilter = storeFilter;
      if (route === 'tienda') {
        if (options) {
          nextStoreFilter = resolveStoreFilterFromNavOptions(options);
          setStoreFilter(nextStoreFilter);
        }
      }

      let targetIndustry = selectedIndustry;
      if (route === 'industria-detalle' && options?.industrySlug) {
        targetIndustry = options.industrySlug;
        setSelectedIndustry(targetIndustry);
      }

      let targetCitySlug = selectedCitySlug;
      if (route === 'ciudad-landing') {
        targetCitySlug = (options?.citySlug || selectedCitySlug).toLowerCase();
        setSelectedCitySlug(targetCitySlug);
        setResolvedCityLanding(null);
      } else {
        targetCitySlug = '';
        setSelectedCitySlug('');
        setResolvedCityLanding(null);
      }

      let targetTiendaSlug = selectedTiendaSlug;
      if (route === 'tienda-landing') {
        targetTiendaSlug = (options?.tiendaSlug || selectedTiendaSlug).toLowerCase();
        setSelectedTiendaSlug(targetTiendaSlug);
        setResolvedTiendaLanding(null);
      } else {
        targetTiendaSlug = '';
        setSelectedTiendaSlug('');
        setResolvedTiendaLanding(null);
      }

      let targetVidrioSlug = selectedVidrioSlug;
      if (route === 'vidrio-landing') {
        targetVidrioSlug = (options?.vidrioSlug || selectedVidrioSlug).toLowerCase();
        setSelectedVidrioSlug(targetVidrioSlug);
        setResolvedVidrioLanding(null);
      } else {
        targetVidrioSlug = '';
        setSelectedVidrioSlug('');
        setResolvedVidrioLanding(null);
      }

      let targetLaminaSlug = selectedLaminaSlug;
      if (route === 'lamina-landing') {
        targetLaminaSlug = (options?.laminaSlug || selectedLaminaSlug).toLowerCase();
        setSelectedLaminaSlug(targetLaminaSlug);
        setResolvedLaminaLanding(null);
      } else {
        targetLaminaSlug = '';
        setSelectedLaminaSlug('');
        setResolvedLaminaLanding(null);
      }

      if (route === 'cuenta') {
        setAccountMode(options?.authMode || 'login');
      }

      let targetProd = selectedProduct;
      if (options?.productId) {
        const found = products.find((p) => p.id === options.productId);
        if (found) {
          targetProd = found;
          setSelectedProduct(found);
        }
      }

      setActiveRoute(route);
      const nextUrl =
        route === 'tienda'
          ? buildStoreUrl(nextStoreFilter)
          : buildUrlForRoute(
              route,
              targetProd,
              targetIndustry,
              targetCitySlug,
              targetTiendaSlug,
              targetVidrioSlug,
              targetLaminaSlug
            );
      const currentFullUrl = `${window.location.pathname}${window.location.search}`;
      if (isStaleBuildDetected()) {
        window.location.assign(nextUrl);
        return;
      }
      if (currentFullUrl !== nextUrl) {
        window.history.pushState({ route }, '', nextUrl);
      }
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    },
    [
      selectedProduct,
      products,
      storeFilter,
      selectedIndustry,
      selectedCitySlug,
      selectedTiendaSlug,
      selectedVidrioSlug,
      selectedLaminaSlug
    ]
  );

  const handleSelectProduct = useCallback((product: CatalogProduct) => {
    setSelectedProduct(product);
    setActiveRoute('producto');
    const nextUrl = buildUrlForRoute('producto', product);
    const currentFullUrl = `${window.location.pathname}${window.location.search}`;
    if (currentFullUrl !== nextUrl) {
      window.history.pushState({ route: 'producto', productId: product.id }, '', nextUrl);
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, []);

  const handleAddToCart = (
    product: CatalogProduct,
    variantLabel?: string,
    price?: number,
    quantity = 1
  ) => {
    const cleanQty = Math.max(1, Math.round(quantity || 1));
    const label =
      variantLabel ||
      (product.variants.length > 0 ? product.variants[0].label : 'Estándar de Línea');
    const unitPrice =
      price !== undefined
        ? price
        : product.variants.length > 0
          ? product.variants[0].price
          : product.basePrice;

    trackAddToCart(product, label, unitPrice, cleanQty);

    const itemId = `${product.id}::${label}`;
    setCartItems((prev) => {
      const existing = prev.find((i) => i.id === itemId);
      if (existing) {
        return prev.map((i) =>
          i.id === itemId ? { ...i, quantity: i.quantity + cleanQty } : i
        );
      }
      return [
        ...prev,
        {
          id: itemId,
          product,
          variantLabel: label,
          unitPrice,
          quantity: cleanQty
        }
      ];
    });
    setCartOpen(true);
  };

  const handleUpdateCartQty = (id: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.id === id ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (id: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClearCart = useCallback(() => {
    setCartItems([]);
  }, []);

  const totalCartCount = cartItems.reduce((sum, it) => sum + it.quantity, 0);

  if (activeRoute === 'admin-meta') {
    return (
      <>
        <SeoManager
          activeRoute={activeRoute}
          storeFilter={storeFilter}
          selectedIndustry={selectedIndustry}
          selectedProduct={selectedProduct}
        />
        <TrackingScriptsManager routeKey={trackingRouteKey} />
        <MetaAdminView onNavigate={handleNavigate} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F7F4] text-[#0D1117]">
      <SeoManager
        activeRoute={activeRoute}
        storeFilter={storeFilter}
        selectedIndustry={selectedIndustry}
        selectedProduct={selectedProduct}
        citySlug={selectedCitySlug}
        cityLanding={resolvedCityLanding}
        tiendaSlug={selectedTiendaSlug}
        tiendaLanding={resolvedTiendaLanding}
        vidrioSlug={selectedVidrioSlug}
        vidrioLanding={resolvedVidrioLanding}
        laminaSlug={selectedLaminaSlug}
        laminaLanding={resolvedLaminaLanding}
      />
      <TrackingScriptsManager routeKey={trackingRouteKey} />
      <Navbar
        activeRoute={activeRoute}
        activeIndustry={selectedIndustry}
        onNavigate={handleNavigate}
        cartCount={totalCartCount}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {activeRoute === 'home' && (
          <HomeView
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeRoute === 'industrias' && (
          <IndustriesHubView
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeRoute === 'industria-detalle' && selectedIndustry === 'dentistas' && (
          <DentistasLanding
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeRoute === 'industria-detalle' && selectedIndustry === 'clinicas' && (
          <ClinicasLanding
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeRoute === 'industria-detalle' && selectedIndustry === 'veterinarias' && (
          <VeterinariasLanding
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeRoute === 'industria-detalle' && selectedIndustry === 'constructoras' && (
          <ConstructorasLanding
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeRoute === 'industria-detalle' && selectedIndustry === 'laboratorios' && (
          <LaboratoriosLanding
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeRoute === 'tienda' && (
          <StoreView
            filter={storeFilter}
            onFilterChange={handleStoreFilterChange}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'producto' && (
          <ProductDetailView
            product={selectedProduct}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'vidrio-personalizado' && (
          <CustomGlassLanding
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeRoute === 'blindaje-personalizado' && (
          <CustomShieldingLanding
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeRoute === 'campana-vidrio' && (
          <LeadGlassCampaignLanding
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'nosotros' && <AboutView onNavigate={handleNavigate} />}

        {activeRoute === 'zonas' && <ZonasView onNavigate={handleNavigate} />}

        {activeRoute === 'ciudad-landing' && (
          <DynamicHomeLandingView
            slug={selectedCitySlug}
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
            onLandingResolved={setResolvedCityLanding}
          />
        )}

        {activeRoute === 'tienda-landing' && (
          <DynamicStoreLandingView
            slug={selectedTiendaSlug}
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
            onLandingResolved={setResolvedTiendaLanding}
          />
        )}

        {activeRoute === 'vidrio-landing' && (
          <DynamicGlassLandingView
            slug={selectedVidrioSlug}
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
            onLandingResolved={setResolvedVidrioLanding}
          />
        )}

        {activeRoute === 'lamina-landing' && (
          <DynamicShieldingLandingView
            slug={selectedLaminaSlug}
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
            onLandingResolved={setResolvedLaminaLanding}
          />
        )}

        {activeRoute === 'demo-tipografia' && (
          <TypographyDemoLandingView
            onNavigate={handleNavigate}
            onSelectProduct={handleSelectProduct}
            onAddToCart={handleAddToCart}
          />
        )}

        {activeRoute === 'cuenta' && (
          <AccountView
            initialMode={accountMode}
            cartItems={cartItems}
            onOpenCart={() => setCartOpen(true)}
            onNavigate={handleNavigate}
          />
        )}

        {(activeRoute === 'politica-envios' ||
          activeRoute === 'politica-devoluciones' ||
          activeRoute === 'aviso-privacidad') && (
          <PolicyView
            policySlug={activeRoute}
            onNavigate={handleNavigate}
          />
        )}

        {activeRoute === 'contacto' && <ContactView />}

        {activeRoute === 'thank-you' && (
          <ThankYouView
            onNavigate={handleNavigate}
            onClearCart={handleClearCart}
          />
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveCartItem}
        onClear={handleClearCart}
      />

      <CatalogDownloadPopup
        activeRoute={activeRoute}
        isCartOpen={cartOpen}
      />

      <VisualAssistControl variant="floating-left" />

      <WixChatWidget />
    </div>
  );
}
export default App;
