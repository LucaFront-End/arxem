import type { ActiveRoute } from '../components/Navbar.js';
import type { CatalogProduct, SectorSlug } from '../data/catalogData.js';
import { slugifyProduct } from './catalogFeed.js';
import {
  getPrimaryProductImage,
  getProductImageUrls
} from './productMedia.js';
import type { StoreCollectionId, StoreFilterState } from './storeUrl.js';
import {
  buildCityFaqItems,
  buildGlassFaqItems,
  buildLeadSheetFaqItems,
  type DynamicLandingEntry
} from './landingService.js';
import { POLICY_META_BY_ROUTE } from './wixPolicies.js';

export const BRAND_SUFFIX = 'ARXEM PROTECCIÓN CONTRA RAYOS X';
export const PRODUCT_BRAND_SUFFIX = 'ARXEM Protección contra Rayos X';
export const DEFAULT_SITE_ORIGIN = 'https://www.arxem.mx';

export interface SeoMetadataEntry {
  title: string;
  description: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  canonicalPath: string;
  robots?: string;
  ogType?: 'website' | 'product';
  ogImage?: string;
  jsonLd?: Record<string, unknown>;
}

interface RawExcelSeoSpec {
  title: string;
  description: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
}

/**
 * Exact verbatim SEO strategy from `SEO_ARXEM_Mexico.xlsx` (16 pages + Hub).
 */
export const PRINCIPAL_SEO_MAP: Record<string, RawExcelSeoSpec> = {
  home: {
    title: 'Protección Radiológica en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Equipos de protección radiológica y blindaje en México. Descubre vidrios, láminas de plomo y mandiles emplomados con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'protección radiológica',
    secondaryKeywords: [
      'Equipos de protección radiológica',
      'blindaje radiológico'
    ]
  },
  nosotros: {
    title: 'Expertos en Radiología en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Conoce a ARXEM PROTECCIÓN CONTRA RAYOS X, especialistas en distribución de equipos de protección radiológica y materiales de blindaje en México.',
    primaryKeyword: 'expertos en radiología',
    secondaryKeywords: [
      'Distribuidores de protección radiológica',
      'proveedores de radiología'
    ]
  },
  tienda: {
    title: 'Tienda de Radiología en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Compra equipos de protección radiológica, mandiles, vidrios y láminas de plomo en México. Explora la tienda de ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'tienda de radiología',
    secondaryKeywords: [
      'Venta de equipos de radiología',
      'insumos para rayos X'
    ]
  },
  'vidrio-personalizado': {
    title:
      'Blindaje con Vidrio Emplomado en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Cotiza vidrio emplomado para blindaje de salas de rayos X en México. ARXEM PROTECCIÓN CONTRA RAYOS X ofrece opciones para proyectos hospitalarios.',
    primaryKeyword: 'blindaje con vidrio emplomado',
    secondaryKeywords: [
      'Vidrio para rayos X',
      'cristal emplomado',
      'vidrio plomado'
    ]
  },
  'blindaje-personalizado': {
    title:
      'Láminas para Blindaje Radiológico en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Cotiza láminas emplomadas para proyectos de blindaje radiológico en México. Encuentra materiales para tu obra con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'láminas para blindaje radiológico',
    secondaryKeywords: [
      'Plomo para rayos X',
      'láminas emplomadas',
      'blindaje radiológico'
    ]
  },
  contacto: {
    title:
      'Cotiza Protección Radiológica en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Contacta a ARXEM PROTECCIÓN CONTRA RAYOS X en México. Solicita cotizaciones de vidrios emplomados, láminas de plomo y equipos de radiología.',
    primaryKeyword: 'cotiza protección radiológica',
    secondaryKeywords: [
      'Proveedores de protección radiológica',
      'cotización de blindaje'
    ]
  },
  industrias: {
    title:
      'Soluciones Radiológicas por Industria en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Equipamiento de protección radiológica y blindaje en México para dentistas, clínicas, veterinarias, constructoras y laboratorios con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'protección radiológica por industria',
    secondaryKeywords: [
      'Protección radiológica hospitalaria',
      'blindaje radiológico en México'
    ]
  }
};

export const CATEGORY_SEO_MAP: Record<StoreCollectionId, RawExcelSeoSpec> = {
  all: PRINCIPAL_SEO_MAP.tienda,
  'vidrios-emplomados': {
    title:
      'Venta de Vidrios Emplomados en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Encuentra vidrios emplomados para rayos X en México. Consulta medidas, presentaciones y precios con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'venta de vidrios emplomados',
    secondaryKeywords: [
      'Vidrio emplomado precio',
      'vidrio plomado',
      'cristal emplomado'
    ]
  },
  'lamina-de-plomo': {
    title:
      'Venta de Láminas de Plomo en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Compra láminas de plomo para blindaje radiológico en México. Consulta espesores, medidas y cotizaciones con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'venta de láminas de plomo',
    secondaryKeywords: ['Lámina de plomo precio', 'lámina emplomada']
  },
  'proteccion-radiologica': {
    title:
      'Mandiles y Protección Radiológica en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Encuentra mandiles emplomados, protectores gonadales, lentes y collarines en México. Cotiza protección personal con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'mandiles y protección radiológica',
    secondaryKeywords: [
      'Mandiles emplomados',
      'protectores gonadales',
      'collarines emplomados'
    ]
  },
  'rayos-x-y-radiologia': {
    title:
      'Películas y Químicos para Rayos X en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Encuentra películas radiográficas, reveladores y fijadores para radiología en México. Consulta el catálogo de ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'películas y químicos para rayos x',
    secondaryKeywords: [
      'Películas radiográficas',
      'reveladores',
      'fijadores'
    ]
  },
  'equipos-medicos': {
    title:
      'Equipos y Accesorios de Radiología en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Descubre equipos y accesorios para radiología y diagnóstico en México. Solicita información y cotizaciones a ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'equipos y accesorios de radiología',
    secondaryKeywords: ['Equipos de radiología', 'accesorios para rayos X']
  },
  'insumos-medicos': {
    title:
      'Insumos Médicos y de Diagnóstico en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Encuentra cánulas, catéteres y gel conductivo para diagnóstico e imagenología en México con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'insumos médicos para imagenología',
    secondaryKeywords: ['Cánulas para histerosalpingografía', 'gel ultrasonido']
  },
  'accesorios-de-proteccion': {
    title:
      'Colgadores y Accesorios de Radiología en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Descubre colgadores y soportes en acero inoxidable para mandiles emplomados en México con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'colgadores para mandiles emplomados',
    secondaryKeywords: [
      'Accesorios para rayos X',
      'soportes para protección radiológica'
    ]
  }
};

export const INDUSTRY_SEO_MAP: Record<SectorSlug, RawExcelSeoSpec> = {
  dentistas: {
    title:
      'Protección Radiológica Dental en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Equipos de protección radiológica dental en México: mandiles emplomados, collarines y materiales de blindaje con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'protección radiológica dental',
    secondaryKeywords: ['Mandil emplomado dental', 'collarín tiroideo']
  },
  clinicas: {
    title:
      'Protección Radiológica para Clínicas en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Equipa tu clínica en México con mandiles emplomados, vidrios y materiales de blindaje radiológico. Cotiza con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'protección radiológica para clínicas',
    secondaryKeywords: [
      'Protección radiológica hospitalaria',
      'equipos de rayos X'
    ]
  },
  veterinarias: {
    title:
      'Protección Radiológica Veterinaria en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Encuentra equipos de protección radiológica para clínicas veterinarias en México. Cotiza mandiles y blindaje con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'protección radiológica veterinaria',
    secondaryKeywords: [
      'Mandiles para rayos X veterinarios',
      'protección radiológica veterinaria'
    ]
  },
  constructoras: {
    title:
      'Blindaje Radiológico para Obras en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Soluciones de blindaje radiológico para constructoras en México. Cotiza vidrios emplomados y láminas de plomo con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'blindaje radiológico para obras',
    secondaryKeywords: [
      'Materiales para blindaje radiológico',
      'plomo para salas de rayos X'
    ]
  },
  laboratorios: {
    title:
      'Protección Radiológica para Laboratorios en México | ARXEM PROTECCIÓN CONTRA RAYOS X',
    description:
      'Encuentra materiales de blindaje y equipos de protección radiológica para laboratorios en México con ARXEM PROTECCIÓN CONTRA RAYOS X.',
    primaryKeyword: 'protección radiológica para laboratorios',
    secondaryKeywords: [
      'Equipos de protección radiológica',
      'blindaje para laboratorios'
    ]
  }
};

function buildOrganizationJsonLd(origin: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalBusiness',
    name: BRAND_SUFFIX,
    url: origin,
    telephone: '+52-55-1313-5860',
    email: 'ventas@arxem.mx',
    areaServed: 'MX',
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Tecámac',
      addressRegion: 'Estado de México',
      addressCountry: 'MX'
    }
  };
}

export function resolveSeoMetadata(params: {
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
  origin?: string;
}): SeoMetadataEntry {
  const origin = (params.origin || DEFAULT_SITE_ORIGIN).replace(/\/+$/, '');
  const {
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
  } = params;

  if (activeRoute === 'tienda') {
    const colId = storeFilter.collection || 'all';
    const spec = CATEGORY_SEO_MAP[colId] || PRINCIPAL_SEO_MAP.tienda;
    const canonicalPath =
      colId === 'all' ? '/tienda' : `/tienda/${colId}`;
    return {
      ...spec,
      canonicalPath,
      robots: 'index, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: spec.title,
        description: spec.description,
        url: `${origin}${canonicalPath}`,
        isPartOf: {
          '@type': 'WebSite',
          name: BRAND_SUFFIX,
          url: origin
        }
      }
    };
  }

  if (activeRoute === 'industria-detalle') {
    const spec =
      INDUSTRY_SEO_MAP[selectedIndustry] || INDUSTRY_SEO_MAP.clinicas;
    const canonicalPath = `/industrias/${selectedIndustry}`;
    return {
      ...spec,
      canonicalPath,
      robots: 'index, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: spec.title,
        description: spec.description,
        url: `${origin}${canonicalPath}`
      }
    };
  }

  if (activeRoute === 'producto' && selectedProduct) {
    const slug = slugifyProduct(selectedProduct);
    const canonicalPath = `/producto/${slug}`;
    const cleanText = (selectedProduct.plainText || selectedProduct.subcategory)
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 95);
    const description = `${selectedProduct.name} (${cleanText}). Cotiza o compra en México con ${PRODUCT_BRAND_SUFFIX}.`;
    const inStock = selectedProduct.inventory !== 'OUT_OF_STOCK';

    return {
      title: `${selectedProduct.name} | ${PRODUCT_BRAND_SUFFIX}`,
      description,
      primaryKeyword: selectedProduct.name.toLowerCase(),
      secondaryKeywords: [
        selectedProduct.subcategory,
        selectedProduct.masterCategory,
        'protección radiológica México'
      ],
      canonicalPath,
      robots: 'index, follow',
      ogType: 'product',
      ogImage: getPrimaryProductImage(selectedProduct.media),
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: selectedProduct.name,
        description,
        sku: selectedProduct.sku || selectedProduct.id,
        image: getProductImageUrls(selectedProduct.media),
        brand: {
          '@type': 'Brand',
          name: selectedProduct.brand || 'ARXEM'
        },
        offers: {
          '@type': 'Offer',
          url: `${origin}${canonicalPath}`,
          priceCurrency: 'MXN',
          price: selectedProduct.basePrice.toFixed(2),
          availability: inStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          itemCondition: 'https://schema.org/NewCondition'
        }
      }
    };
  }

  if (activeRoute === 'zonas') {
    const title = `Zonas de Cobertura y Envíos en México | ${BRAND_SUFFIX}`;
    const description =
      'Directorio nacional de cobertura ARXEM: venta y envío asegurado en caja de madera de vidrio emplomado y blindaje contra rayos X en los 32 estados de México.';
    return {
      title,
      description,
      primaryKeyword: 'vidrios emplomados cobertura mexico',
      secondaryKeywords: [
        'envios vidrio emplomado mexico',
        'distribuidor blindaje rayos x estados',
        'arxem cobertura nacional'
      ],
      canonicalPath: '/zonas',
      robots: 'index, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        url: `${origin}/zonas`,
        isPartOf: {
          '@type': 'WebSite',
          name: BRAND_SUFFIX,
          url: origin
        }
      }
    };
  }

  if (activeRoute === 'ciudad-landing') {
    const cleanSlug = cityLanding?.slug || citySlug || 'mexico';
    const canonicalPath = `/ciudades/${cleanSlug}`;
    const cityName = cityLanding?.ciudad || 'México';
    const stateName = cityLanding?.estado || 'México';
    const title =
      cityLanding?.metaTitle ||
      `Vidrios Emplomados para Rayos X en ${cityName} | ${PRODUCT_BRAND_SUFFIX}`;
    const description =
      cityLanding?.metaDescription ||
      `Venta de vidrios emplomados certificados NOM-229-SSA1-2002 y blindaje contra rayos X en ${cityName}, ${stateName}. Envío asegurado en caja de madera.`;
    const faqItems = buildCityFaqItems(cityName);

    return {
      title,
      description,
      primaryKeyword: `vidrios emplomados en ${cityName.toLowerCase()}`,
      secondaryKeywords: cityLanding?.keywords
        ? cityLanding.keywords
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean)
        : [
            `vidrio emplomado ${cityName}`,
            `blindaje radiologico ${stateName}`,
            'proteccion contra rayos x arxem'
          ],
      canonicalPath,
      robots: cityLanding ? 'index, follow' : 'noindex, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            name: title,
            description,
            url: `${origin}${canonicalPath}`
          },
          {
            '@type': 'FAQPage',
            mainEntity: faqItems.map((item) => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: item.answer
              }
            }))
          }
        ]
      }
    };
  }

  if (activeRoute === 'tienda-landing') {
    const cleanSlug = tiendaLanding?.slug || tiendaSlug || 'mexico';
    const canonicalPath = `/tiendas/${cleanSlug}`;
    const cityName = tiendaLanding?.ciudad || 'México';
    const stateName = tiendaLanding?.estado || 'México';
    const title =
      tiendaLanding?.metaTitle ||
      `Tienda de Equipo para Rayos X en ${cityName} | ${PRODUCT_BRAND_SUFFIX}`;
    const description =
      tiendaLanding?.metaDescription ||
      `Catálogo clínico de equipos de protección radiológica, vidrios emplomados y lámina de plomo en ${cityName}, ${stateName} con envío asegurado.`;

    return {
      title,
      description,
      primaryKeyword: `tienda equipo rayos x ${cityName.toLowerCase()}`,
      secondaryKeywords: tiendaLanding?.keywords
        ? tiendaLanding.keywords
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean)
        : [
            `equipo para rayos x ${cityName}`,
            `tienda proteccion radiologica ${stateName}`,
            'insumos radiologia arxem mexico'
          ],
      canonicalPath,
      robots: tiendaLanding ? 'index, follow' : 'noindex, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: title,
        description,
        url: `${origin}${canonicalPath}`,
        isPartOf: {
          '@type': 'WebSite',
          name: BRAND_SUFFIX,
          url: origin
        }
      }
    };
  }

  if (activeRoute === 'vidrio-landing') {
    const cleanSlug = vidrioLanding?.slug || vidrioSlug || 'mexico';
    const canonicalPath = `/vidrios/${cleanSlug}`;
    const cityName = vidrioLanding?.ciudad || 'México';
    const stateName = vidrioLanding?.estado || 'México';
    const title =
      vidrioLanding?.metaTitle ||
      `Cotización de Vidrios Emplomados en ${cityName} | ${PRODUCT_BRAND_SUFFIX}`;
    const description =
      vidrioLanding?.metaDescription ||
      `Cotiza vidrios emplomados certificados para rayos X en ${cityName}, ${stateName} con entrega asegurada en caja de madera.`;
    const faqItems = buildGlassFaqItems({
      ciudad: cityName,
      estado: stateName,
      fraseBusqueda:
        vidrioLanding?.fraseBusqueda || 'vidrios emplomados para rayos X'
    });

    return {
      title,
      description,
      primaryKeyword: `cotizacion vidrios emplomados ${cityName.toLowerCase()}`,
      secondaryKeywords: vidrioLanding?.keywords
        ? vidrioLanding.keywords
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean)
        : [
            `vidrio emplomado a medida ${cityName}`,
            `cristal emplomado rayos x ${stateName}`,
            'proteccion contra rayos x arxem'
          ],
      canonicalPath,
      robots: vidrioLanding ? 'index, follow' : 'noindex, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            name: title,
            description,
            url: `${origin}${canonicalPath}`
          },
          {
            '@type': 'FAQPage',
            mainEntity: faqItems.map((item) => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: item.answer
              }
            }))
          }
        ]
      }
    };
  }

  if (activeRoute === 'lamina-landing') {
    const cleanSlug = laminaLanding?.slug || laminaSlug || 'mexico';
    const canonicalPath = `/laminas/${cleanSlug}`;
    const cityName = laminaLanding?.ciudad || 'México';
    const stateName = laminaLanding?.estado || 'México';
    const title =
      laminaLanding?.metaTitle ||
      `Cotización de Láminas de Plomo en ${cityName} | ${PRODUCT_BRAND_SUFFIX}`;
    const description =
      laminaLanding?.metaDescription ||
      `Calcula y cotiza láminas y rollos de plomo al 99.9% de pureza para blindaje radiológico en ${cityName}, ${stateName}.`;
    const faqItems = buildLeadSheetFaqItems({
      ciudad: cityName,
      estado: stateName,
      fraseBusqueda:
        laminaLanding?.fraseBusqueda || 'láminas de plomo para rayos X'
    });

    return {
      title,
      description,
      primaryKeyword: `cotizacion laminas de plomo ${cityName.toLowerCase()}`,
      secondaryKeywords: laminaLanding?.keywords
        ? laminaLanding.keywords
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean)
        : [
            `lamina de plomo rayos x ${cityName}`,
            `rollo de plomo blindaje ${stateName}`,
            'proteccion contra rayos x arxem'
          ],
      canonicalPath,
      robots: laminaLanding ? 'index, follow' : 'noindex, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            name: title,
            description,
            url: `${origin}${canonicalPath}`
          },
          {
            '@type': 'FAQPage',
            mainEntity: faqItems.map((item) => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: item.answer
              }
            }))
          }
        ]
      }
    };
  }

  if (activeRoute === 'cuenta') {
    return {
      title: `Portal de Usuario y Registro | ${PRODUCT_BRAND_SUFFIX}`,
      description:
        'Inicia sesión o regístrate en ARXEM para gestionar tus cotizaciones de vidrios emplomados, láminas de plomo y datos de facturación CFDI 4.0.',
      primaryKeyword: 'portal clientes arxem',
      secondaryKeywords: [],
      canonicalPath: '/cuenta',
      robots: 'noindex, nofollow',
      ogType: 'website'
    };
  }

  if (
    activeRoute === 'politica-envios' ||
    activeRoute === 'politica-devoluciones' ||
    activeRoute === 'aviso-privacidad'
  ) {
    const pMeta = POLICY_META_BY_ROUTE[activeRoute];
    return {
      title: pMeta.seoTitle,
      description: pMeta.seoDescription,
      primaryKeyword: pMeta.primaryKeyword,
      secondaryKeywords: pMeta.secondaryKeywords,
      canonicalPath: pMeta.canonicalPath,
      robots: 'index, follow',
      ogType: 'website',
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: pMeta.seoTitle,
        description: pMeta.seoDescription,
        url: `${origin}${pMeta.canonicalPath}`,
        isPartOf: {
          '@type': 'WebSite',
          name: BRAND_SUFFIX,
          url: origin
        }
      }
    };
  }

  if (activeRoute === 'demo-tipografia') {
    return {
      title: `Muestra Tipográfica · Tepatitlán, Jalisco | ${PRODUCT_BRAND_SUFFIX}`,
      description:
        'Landing de muestra visual para comparar grosores y tonos oscuros tipográficos en ARXEM.',
      primaryKeyword: 'muestra tipográfica arxem',
      secondaryKeywords: [],
      canonicalPath: '/demo-tipografia',
      robots: 'noindex, nofollow',
      ogType: 'website'
    };
  }

  if (activeRoute === 'admin-meta') {
    return {
      title: `Administrador Meta Pixel y Código Global | ${PRODUCT_BRAND_SUFFIX}`,
      description: 'Consola privada de seguimiento, scripts globales y feeds de catálogo.',
      primaryKeyword: 'admin meta arxem',
      secondaryKeywords: [],
      canonicalPath: '/admin-meta',
      robots: 'noindex, nofollow',
      ogType: 'website'
    };
  }

  if (activeRoute === 'campana-vidrio') {
    const spec = PRINCIPAL_SEO_MAP['vidrio-personalizado'];
    return {
      ...spec,
      canonicalPath: '/vidrio-personalizado',
      robots: 'noindex, nofollow',
      ogType: 'website'
    };
  }

  if (activeRoute === 'thank-you') {
    return {
      title: `Confirmación de Orden | ${BRAND_SUFFIX}`,
      description: `Resumen de compra en línea con ${BRAND_SUFFIX}.`,
      primaryKeyword: 'orden arxem',
      secondaryKeywords: [],
      canonicalPath: '/thank-you',
      robots: 'noindex, nofollow',
      ogType: 'website'
    };
  }

  const routePathMap: Record<string, string> = {
    home: '/',
    nosotros: '/nosotros',
    industrias: '/industrias',
    'vidrio-personalizado': '/vidrio-personalizado',
    'blindaje-personalizado': '/blindaje-personalizado',
    contacto: '/contacto'
  };

  const spec = PRINCIPAL_SEO_MAP[activeRoute] || PRINCIPAL_SEO_MAP.home;
  const canonicalPath = routePathMap[activeRoute] || '/';

  return {
    ...spec,
    canonicalPath,
    robots: 'index, follow',
    ogType: 'website',
    jsonLd:
      activeRoute === 'home'
        ? buildOrganizationJsonLd(origin)
        : {
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: spec.title,
            description: spec.description,
            url: `${origin}${canonicalPath}`
          }
  };
}
