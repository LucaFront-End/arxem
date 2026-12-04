import {
  DEFAULT_LANDINGS_TABLE,
  DEFAULT_TIENDAS_TABLE,
  DEFAULT_VIDRIOS_TABLE,
  DEFAULT_LAMINAS_TABLE,
  isSupabaseConfigured,
  supabase,
} from './supabase';

export type DynamicLandingKind = 'ciudad' | 'tienda' | 'vidrio' | 'lamina';

export interface DynamicFaqItem {
  question: string;
  answer: string;
}

export interface DynamicLandingEntry {
  id: string;
  slug: string;
  title: string;
  ciudad: string;
  estado: string;
  hook: string;
  excerpt: string;
  faqHook: string;
  faqExcerpt: string;
  parrafoSeo: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string;
  fraseBusqueda: string;
  activo: boolean;
  updatedAt?: string;
  kind?: DynamicLandingKind;
}

export interface LandingsHubQuery {
  page?: number;
  pageSize?: number;
  stateFilter?: string;
  search?: string;
  kind?: DynamicLandingKind;
}

export interface LandingsHubResult {
  items: DynamicLandingEntry[];
  totalCount: number;
  page: number;
  pageSize: number;
  isDemo: boolean;
  error?: string;
}

export const POPULAR_STATES: string[] = [
  'Ciudad de México',
  'Jalisco',
  'Nuevo León',
  'Estado de México',
  'Puebla',
  'Querétaro',
  'Guanajuato',
  'Baja California',
  'Yucatán',
  'Sonora',
  'Chihuahua',
  'Coahuila',
  'Veracruz',
  'Sinaloa',
  'Quintana Roo',
  'San Luis Potosí',
  'Aguascalientes',
  'Michoacán',
  'Tamaulipas',
];

export function slugifyLandingText(value: string): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

export function replaceCityToken(text: string, ciudad: string): string {
  if (!text) return '';
  const city = ciudad || 'México';
  return text
    .replace(/\[\s*ciudad\s*\]/gi, city)
    .replace(/\{\{\s*ciudad\s*\}\}/gi, city);
}

function pickField(
  raw: Record<string, unknown>,
  keys: string[],
  fallback = ''
): string {
  for (const key of keys) {
    const val = raw[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    if (typeof val === 'number') {
      return String(val);
    }
  }
  return fallback;
}

function parseBooleanField(raw: Record<string, unknown>): boolean {
  const status = pickField(raw, ['status', 'estado_publicacion', 'Status']).toLowerCase();
  if (status === 'draft' || status === 'borrador' || status === 'inactive' || status === 'inactivo' || status === 'archived') {
    return false;
  }

  for (const key of ['activo', 'Activo', 'is_active', 'published', 'publicado']) {
    const val = raw[key];
    if (typeof val === 'boolean') return val;
    if (typeof val === 'string') {
      const lower = val.trim().toLowerCase();
      if (lower === 'false' || lower === '0' || lower === 'no' || lower === 'inactivo') {
        return false;
      }
      if (lower === 'true' || lower === '1' || lower === 'si' || lower === 'sí' || lower === 'activo') {
        return true;
      }
    }
  }

  return true;
}

function inferCityFromTitleOrSlug(rawTitle: string, rawSlug: string): string {
  const titleMatch = rawTitle.match(/\ben\s+([^|–—-]+?)(?:\s*[|–—-]|$)/i);
  if (titleMatch?.[1]) {
    return titleMatch[1].trim();
  }
  const slugParts = rawSlug.split('-en-');
  if (slugParts.length > 1) {
    return slugParts[slugParts.length - 1]
      .split('-')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ')
      .trim();
  }
  return 'México';
}

export function normalizeLandingData(
  raw: Record<string, unknown>,
  kind: DynamicLandingKind = 'ciudad'
): DynamicLandingEntry | null {
  if (!raw || typeof raw !== 'object') return null;

  const activo = parseBooleanField(raw);
  if (!activo) return null;

  const rawTitle = pickField(raw, [
    'Titulo',
    'Título',
    'title',
    'Title',
    'Título de página',
    'Titulo de pagina',
    'nombre',
    'Nombre',
    'h1',
    'H1',
  ]);
  const rawSlug = pickField(raw, ['Slug', 'slug', 'url', 'URL', 'ruta', 'Ruta']);
  const rawCiudad = pickField(raw, [
    'Ciudad o Zona',
    'ciudad_o_zona',
    'ciudad',
    'Ciudad',
    'city',
    'City',
    'municipio',
    'Municipio',
  ]);
  const rawEstado = pickField(raw, ['Estado', 'estado', 'state', 'State', 'entidad', 'Entidad']);

  const ciudad =
    rawCiudad || inferCityFromTitleOrSlug(rawTitle, rawSlug);

  const isTienda = kind === 'tienda';
  const isVidrio = kind === 'vidrio';
  const isLamina = kind === 'lamina';
  const defaultSlugPrefix = isTienda
    ? 'tienda-de-equipo-para-rayos-x-en'
    : isVidrio
      ? 'cotizacion-de-vidrios-emplomados-en'
      : isLamina
        ? 'cotizacion-de-laminas-de-plomo-en'
        : 'vidrios-emplomados-en';
  const rawComputedSlug =
    rawSlug ||
    (rawTitle
      ? slugifyLandingText(rawTitle)
      : `${defaultSlugPrefix}-${slugifyLandingText(ciudad)}`);
  const cleanSlug = rawComputedSlug
    .replace(/^https?:\/\/[^/]+/i, '')
    .replace(
      /^\/?(ciudades|tiendas|tienda|vidrios|vidrio-personalizado|laminas|blindaje-personalizado|zonas|landing)\//i,
      ''
    )
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();

  if (!cleanSlug) return null;

  const estado = rawEstado || 'México';
  const defaultTitle = isTienda
    ? `Tienda de Equipo para Rayos X en ${ciudad}`
    : isVidrio
      ? `Cotización de Vidrios Emplomados en ${ciudad}`
      : isLamina
        ? `Cotización de Láminas de Plomo en ${ciudad}`
        : `Vidrios Emplomados en ${ciudad}`;
  const title = replaceCityToken(rawTitle || defaultTitle, ciudad);

  const defaultHook = isTienda
    ? `Tienda de Equipo para Rayos X en ${ciudad}.`
    : isVidrio
      ? `Cotización de Vidrios Emplomados para Rayos X en ${ciudad}.`
      : isLamina
        ? `Cotización de Láminas de Plomo para Rayos X en ${ciudad}.`
        : `Vidrio emplomado certificado para rayos X en ${ciudad}.`;
  const rawHook = pickField(raw, [
    'hook',
    'Hook',
    'Título de página',
    'Titulo de pagina',
    'titulo_de_pagina',
    'titulo_pagina',
    'hero_hook',
    'hero_h1',
    'Hero H1',
    'Titulo',
    'Título',
  ]);
  const hook = replaceCityToken(rawHook || defaultHook, ciudad);

  const defaultExcerpt = isTienda
    ? `Catálogo clínico y equipamiento de protección radiológica certificado NOM-229-SSA1 con envío asegurado a ${ciudad}, ${estado}.`
    : isVidrio
      ? `Cotiza vidrios emplomados de 0.5 mm, 0.8 mm, 8 mm, 10 mm y 12 mm a medida o estándar con entrega en caja de madera en ${ciudad}, ${estado}.`
      : isLamina
        ? `Calcula e integra láminas y rollos de plomo al 99.9% de pureza para blindaje radiológico bajo norma NOM-229-SSA1 en ${ciudad}, ${estado}.`
        : `Protección radiológica certificada NOM-229-SSA1-2002 con entrega asegurada en caja de madera para hospitales, clínicas y consultorios en ${ciudad}, ${estado}.`;
  const rawExcerpt = pickField(raw, [
    'Excerpt',
    'excerpt',
    'Excerpt de página',
    'Excerpt de pagina',
    'hero_excerpt',
    'extracto',
    'Extracto',
    'resumen',
    'Resumen',
  ]);
  const excerpt = replaceCityToken(rawExcerpt || defaultExcerpt, ciudad);

  const defaultFaqHook = `Preguntas frecuentes sobre vidrios emplomados en ${ciudad}`;
  const rawFaqHook = pickField(raw, [
    'faq_hook',
    'FAQ Hook',
    'faqHook',
    'hook_faq',
    'Hook FAQ',
  ]);
  const faqHook = replaceCityToken(rawFaqHook || defaultFaqHook, ciudad);

  const defaultFaqExcerpt = `Información clave sobre equivalencias en plomo (mm Pb), medidas a la orden, certificación sanitaria y logística asegurada para salas de diagnóstico en ${ciudad}, ${estado}.`;
  const rawFaqExcerpt = pickField(raw, [
    'faq_excerpt',
    'FAQ Excerpt',
    'faqExcerpt',
    'Metadescripción',
    'Metadescripcion',
    'metadescripcion',
  ]);
  const faqExcerpt = replaceCityToken(rawFaqExcerpt || defaultFaqExcerpt, ciudad);

  const rawParrafoSeo = pickField(raw, [
    'Párrafo SEO amplio',
    'Parrafo SEO amplio',
    'parrafo_seo_amplio',
    'parrafo_seo',
    'Parrafo SEO',
    'Párrafo SEO',
    'parrafoSeo',
    'contenido_seo',
  ]);
  const parrafoSeo = replaceCityToken(rawParrafoSeo, ciudad);

  const rawMetaTitle = pickField(raw, [
    'Titulo de SEO',
    'Título de SEO',
    'titulo_de_seo',
    'titulo_seo',
    'meta_title',
    'Meta Title',
    'seo_title',
  ]);
  const metaTitle = replaceCityToken(
    rawMetaTitle || `${title} | ARXEM Protección contra Rayos X`,
    ciudad
  );

  const rawMetaDescription = pickField(raw, [
    'Metadescripción',
    'Metadescripcion',
    'metadescripcion',
    'meta_description',
    'Meta Description',
    'seo_description',
  ]);
  const metaDescription = replaceCityToken(
    rawMetaDescription || excerpt,
    ciudad
  );

  const rawKeywords = pickField(raw, [
    'Frase de búsqueda',
    'Frase de busqueda',
    'frase_de_busqueda',
    'frase_busqueda',
    'keywords',
    'Keywords',
    'palabras_clave',
  ]);
  const defaultFrase = isLamina
    ? 'láminas de plomo para rayos X'
    : isVidrio
      ? 'vidrios emplomados para rayos X'
      : isTienda
        ? 'equipo de protección radiológica'
        : 'vidrios emplomados';
  const fraseBusqueda = replaceCityToken(rawKeywords || defaultFrase, ciudad);

  const keywords = replaceCityToken(
    rawKeywords ||
      `vidrio emplomado ${ciudad}, blindaje rayos x ${ciudad}, mirilla emplomada ${estado}, arxem ${ciudad}, proteccion radiologica ${ciudad}`,
    ciudad
  );

  const id = pickField(raw, ['id', 'ID', 'uuid'], cleanSlug);
  const updatedAt = pickField(raw, ['updated_at', 'Updated At', 'created_at', 'Created At'], undefined);

  return {
    id,
    slug: cleanSlug,
    title,
    ciudad,
    estado,
    hook,
    excerpt,
    faqHook,
    faqExcerpt,
    parrafoSeo,
    metaTitle,
    metaDescription,
    keywords,
    fraseBusqueda,
    activo: true,
    updatedAt: updatedAt || undefined,
    kind,
  };
}

export function formatLandingUbicacion(ciudad: string, estado: string): string {
  const c = (ciudad || '').trim();
  const e = (estado || '').trim();
  if (!c) return e || 'México';
  if (!e || c.toLowerCase().includes(e.toLowerCase())) return c;
  return `${c}, ${e}`;
}

export function buildGlassFaqItems(
  entry: Pick<DynamicLandingEntry, 'ciudad' | 'estado' | 'fraseBusqueda'>
): DynamicFaqItem[] {
  const c = (entry.ciudad || 'México').trim();
  const ubicacion = formatLandingUbicacion(c, entry.estado);
  const frase = (entry.fraseBusqueda || 'vidrios emplomados para rayos X').trim();

  return [
    {
      question: `¿Dónde comprar vidrios emplomados para rayos X en ${ubicacion}?`,
      answer: `Si buscas ${frase} en ${ubicacion}, en ARXEM Protección Contra Rayos X contamos con diferentes formatos y dimensiones de cristales emplomados para hospitales, clínicas, consultorios dentales y proyectos de blindaje radiológico.`,
    },
    {
      question: `¿Cuánto cuesta un vidrio emplomado en ${c}?`,
      answer: `El precio de los vidrios emplomados depende de sus dimensiones, espesor y equivalencia en plomo. En ARXEM puedes consultar nuestros precios en línea y solicitar una cotización personalizada con entrega en ${ubicacion}.`,
    },
    {
      question: `¿Puedo solicitar vidrios emplomados a medida en ${c}?`,
      answer: `Sí, contamos con opciones de medidas personalizadas de vidrios emplomados para ventanas de observación, salas de rayos X y cabinas de control. Atendemos proyectos de protección radiológica en ${ubicacion} y todo México.`,
    },
    {
      question: `¿Cómo se realiza el envío de vidrios emplomados a ${ubicacion}?`,
      answer: `En ARXEM realizamos envíos de cristales emplomados a ${c} mediante embalajes especializados en cajas de madera y con seguro de transporte, sujeto a las condiciones de cobertura, para proteger tu producto durante el traslado.`,
    },
    {
      question: `¿ARXEM suministra vidrios emplomados para empresas y hospitales en ${c}?`,
      answer: `Sí, somos especialistas en el suministro de vidrios emplomados para constructoras, arquitectos, distribuidores, hospitales, clínicas y centros de diagnóstico en ${ubicacion}. Ofrecemos atención especializada y cotizaciones para proyectos individuales y compras por volumen.`,
    },
  ];
}

export function buildLeadSheetFaqItems(
  entry: Pick<DynamicLandingEntry, 'ciudad' | 'estado' | 'fraseBusqueda'>
): DynamicFaqItem[] {
  const c = (entry.ciudad || 'México').trim();
  const e = (entry.estado || '').trim();
  const ubicacion = formatLandingUbicacion(c, e);
  const cityAndState = e && !c.toLowerCase().includes(e.toLowerCase()) ? `${c}, ${e}` : ubicacion;
  const frase = (entry.fraseBusqueda || 'láminas de plomo para rayos X').trim();

  return [
    {
      question: `¿Dónde comprar láminas de plomo para rayos X en ${ubicacion}?`,
      answer: `Si buscas ${frase} en ${ubicacion}, en ARXEM Protección Contra Rayos X contamos con diferentes formatos y espesores de láminas de plomo para el blindaje radiológico de hospitales, clínicas, consultorios y salas de diagnóstico.`,
    },
    {
      question: `¿Cuál es el precio de las láminas de plomo en ${c}?`,
      answer: `El precio de las placas de plomo depende de sus dimensiones, espesor, peso y cantidad requerida. Consulta nuestros precios en línea o solicita una cotización personalizada para tu proyecto de protección radiológica en ${ubicacion}.`,
    },
    {
      question: `¿Qué espesores y medidas de láminas de plomo están disponibles en ${c}?`,
      answer: `En ARXEM manejamos diferentes dimensiones y espesores de láminas de plomo para proyectos de blindaje radiológico en ${ubicacion}. La selección del material debe realizarse conforme a las especificaciones técnicas y al cálculo de blindaje de cada instalación.`,
    },
    {
      question: `¿Cómo calcular cuántas láminas de plomo necesito para mi proyecto en ${c}?`,
      answer: `Utiliza nuestra calculadora de láminas de plomo para estimar la cantidad de placas y la inversión necesaria para tu proyecto en ${ubicacion}, considerando las dimensiones del espacio, altura, formato de las placas y porcentaje de traslape. La cantidad definitiva deberá validarse conforme al diseño de blindaje radiológico.`,
    },
    {
      question: `¿Realizan ventas por volumen y envíos de láminas de plomo a ${ubicacion}?`,
      answer: `Sí, en ARXEM suministramos láminas de plomo a constructoras, distribuidores, hospitales, clínicas y empresas especializadas en protección radiológica. Contamos con envíos a ${cityAndState}, y a toda la República Mexicana.`,
    },
  ];
}

export function buildLandingFaqItems(
  entry: Pick<DynamicLandingEntry, 'ciudad' | 'estado' | 'fraseBusqueda' | 'kind'>
): DynamicFaqItem[] {
  if (entry.kind === 'vidrio') {
    return buildGlassFaqItems(entry);
  }
  if (entry.kind === 'lamina') {
    return buildLeadSheetFaqItems(entry);
  }
  return buildCityFaqItems(entry.ciudad);
}

export function buildCityFaqItems(ciudad: string): DynamicFaqItem[] {
  const c = (ciudad || 'México').trim();
  return [
    {
      question: `¿Dónde comprar vidrios emplomados para rayos X en ${c}?`,
      answer: `En ARXEM Protección Contra Rayos X somos especialistas en la distribución de vidrios emplomados para protección radiológica en ${c}. Contamos con diferentes dimensiones, espesores y equivalencias de plomo para hospitales, clínicas, consultorios dentales y centros de diagnóstico por imagen.`,
    },
    {
      question: `¿Cuál es el precio de un vidrio emplomado en ${c}?`,
      answer: `El precio de los vidrios emplomados en ${c} depende de sus dimensiones, espesor y equivalencia de protección en plomo. En ARXEM puedes consultar nuestros precios directamente en nuestra tienda en línea o solicitar una cotización personalizada para tu proyecto de blindaje radiológico.`,
    },
    {
      question: `¿Realizan envíos de vidrios emplomados a ${c}?`,
      answer: `Sí, en ARXEM realizamos envíos de vidrios emplomados a ${c} y a toda la República Mexicana. Nuestros productos se empacan en cajas de madera especializadas y cuentan con seguro de envío, sujeto a las condiciones de cobertura, para brindar mayor protección durante su traslado.`,
    },
    {
      question: `¿Puedo comprar vidrios emplomados con medidas personalizadas en ${c}?`,
      answer: `Sí, ofrecemos opciones de vidrios emplomados con medidas personalizadas para proyectos de protección radiológica en ${c}. Atendemos las necesidades de constructoras, arquitectos, hospitales, clínicas, veterinarias y consultorios dentales.`,
    },
    {
      question: `¿Qué tipo de vidrio emplomado necesito para una sala de rayos X en ${c}?`,
      answer: `La elección del vidrio emplomado depende del equipo radiológico, las características de la instalación y la equivalencia de plomo requerida por el cálculo de blindaje. En ARXEM ofrecemos asesoría comercial especializada para ayudarte a seleccionar el producto adecuado para tu proyecto en ${c}, conforme a las especificaciones de tu responsable de protección radiológica.`,
    },
  ];
}

// ============================================================================
// DETECCIÓN AUTOMÁTICA DE COLUMNAS SUPABASE (snake_case vs CSV importado)
// ============================================================================

interface SchemaColumnMap {
  slugCol: string;
  estadoCol: string;
  titleCol: string;
  ciudadCol: string;
  pageTitleCol: string;
}

const CANDIDATE_SCHEMAS: SchemaColumnMap[] = [
  {
    slugCol: 'Slug',
    estadoCol: 'Estado',
    titleCol: 'Titulo',
    ciudadCol: 'Ciudad o Zona',
    pageTitleCol: 'Título de página',
  },
  {
    slugCol: 'slug',
    estadoCol: 'estado',
    titleCol: 'title',
    ciudadCol: 'ciudad',
    pageTitleCol: 'hook',
  },
  {
    slugCol: 'Slug',
    estadoCol: 'Estado',
    titleCol: 'Título',
    ciudadCol: 'Ciudad',
    pageTitleCol: 'Hook',
  },
];

const resolvedSchemaCache = new Map<string, SchemaColumnMap>();

function resolveTableForKind(kind: DynamicLandingKind = 'ciudad'): string {
  switch (kind) {
    case 'tienda':
      return DEFAULT_TIENDAS_TABLE;
    case 'vidrio':
      return DEFAULT_VIDRIOS_TABLE;
    case 'lamina':
      return DEFAULT_LAMINAS_TABLE;
    case 'ciudad':
    default:
      return DEFAULT_LANDINGS_TABLE;
  }
}

function formatSupabaseError(
  err: { code?: string; message?: string } | null | undefined,
  tableName: string = DEFAULT_LANDINGS_TABLE
): string {
  if (!err) return 'Error al consultar Supabase';
  if (err.code === '42501') {
    return `Permiso denegado en Supabase (código 42501): ejecuta GRANT SELECT y política RLS de lectura pública para el rol anon sobre la tabla "${tableName}".`;
  }
  return err.message || 'Error al consultar Supabase';
}

async function detectSchemaColumns(
  tableName: string = DEFAULT_LANDINGS_TABLE
): Promise<SchemaColumnMap> {
  const cached = resolvedSchemaCache.get(tableName);
  if (cached || !supabase) {
    return cached ?? CANDIDATE_SCHEMAS[0];
  }

  for (const candidate of CANDIDATE_SCHEMAS) {
    const { error } = await supabase
      .from(tableName)
      .select(candidate.slugCol)
      .limit(1);

    if (!error) {
      resolvedSchemaCache.set(tableName, candidate);
      return candidate;
    }

    if (error.code === '42501') {
      return CANDIDATE_SCHEMAS[0];
    }
  }

  return CANDIDATE_SCHEMAS[0];
}

// ============================================================================
// PREVIEW FALLBACK (SOLO CUANDO SUPABASE NO ESTÁ CONFIGURADO TODAVÍA)
// ============================================================================

const PREVIEW_CITIES: Array<{ ciudad: string; estado: string }> = [
  { ciudad: 'Guadalajara', estado: 'Jalisco' },
  { ciudad: 'Monterrey', estado: 'Nuevo León' },
  { ciudad: 'Ciudad de México', estado: 'CDMX' },
  { ciudad: 'Puebla', estado: 'Puebla' },
  { ciudad: 'Querétaro', estado: 'Querétaro' },
  { ciudad: 'Tijuana', estado: 'Baja California' },
  { ciudad: 'Mérida', estado: 'Yucatán' },
  { ciudad: 'León', estado: 'Guanajuato' },
  { ciudad: 'Hermosillo', estado: 'Sonora' },
  { ciudad: 'Cancún', estado: 'Quintana Roo' },
];

function getPreviewFallbackEntries(): DynamicLandingEntry[] {
  return PREVIEW_CITIES.map(({ ciudad, estado }) => {
    const slug = `vidrios-emplomados-en-${slugifyLandingText(ciudad)}`;
    return normalizeLandingData({
      id: `preview-${slug}`,
      slug,
      title: `Vidrios Emplomados en ${ciudad}`,
      ciudad,
      estado,
      hook: `Claridad óptica que detiene la radiación en ${ciudad}.`,
      excerpt: `Suministro certificado NOM-229-SSA1-2002 de vidrio emplomado (1.6 – 3.2 mm Pb) y blindaje con envío asegurado en caja de madera hasta ${ciudad}, ${estado}.`,
      faq_hook: `Preguntas frecuentes sobre blindaje y envíos en ${ciudad}`,
      faq_excerpt: `Todo lo que hospitales, arquitectos y responsables de protección radiológica en ${ciudad} necesitan saber sobre costos, equivalencias en plomo, cortes a medida y envíos asegurados.`,
      activo: true,
    })!;
  });
}

function getPreviewTiendaFallbackEntries(): DynamicLandingEntry[] {
  return PREVIEW_CITIES.map(({ ciudad, estado }) => {
    const slug = `tienda-de-equipo-para-rayos-x-en-${slugifyLandingText(ciudad)}`;
    return normalizeLandingData(
      {
        id: `preview-tienda-${slug}`,
        slug,
        title: `Tienda de Equipo para Rayos X en ${ciudad}`,
        ciudad,
        estado,
        hook: `Tienda de Equipo para Rayos X en ${ciudad}`,
        excerpt: `Catálogo clínico y equipamiento de protección radiológica certificado NOM-229-SSA1 con envío asegurado a ${ciudad}, ${estado}.`,
        activo: true,
      },
      'tienda'
    )!;
  });
}

function getPreviewVidrioFallbackEntries(): DynamicLandingEntry[] {
  return PREVIEW_CITIES.map(({ ciudad, estado }) => {
    const slug = `cotizacion-de-vidrios-emplomados-en-${slugifyLandingText(ciudad)}`;
    return normalizeLandingData(
      {
        id: `preview-vidrio-${slug}`,
        slug,
        title: `Cotización de Vidrios Emplomados en ${ciudad}`,
        ciudad,
        estado,
        hook: `Cotización de Vidrios Emplomados para Rayos X en ${ciudad}`,
        excerpt: `Solicita tu cotización de cristales emplomados en 0.5 mm, 0.8 mm, 8 mm, 10 mm y 12 mm con envío en caja de madera a ${ciudad}, ${estado}.`,
        activo: true,
      },
      'vidrio'
    )!;
  });
}

function getPreviewLaminaFallbackEntries(): DynamicLandingEntry[] {
  return PREVIEW_CITIES.map(({ ciudad, estado }) => {
    const slug = `cotizacion-de-laminas-de-plomo-en-${slugifyLandingText(ciudad)}`;
    return normalizeLandingData(
      {
        id: `preview-lamina-${slug}`,
        slug,
        title: `Cotización de Láminas de Plomo en ${ciudad}`,
        ciudad,
        estado,
        hook: `Cotización de Láminas de Plomo para Rayos X en ${ciudad}`,
        excerpt: `Calcula e integra láminas y rollos de plomo al 99.9% de pureza para muros y salas de rayos X en ${ciudad}, ${estado}.`,
        activo: true,
      },
      'lamina'
    )!;
  });
}

function getPreviewSourceForKind(kind: DynamicLandingKind): DynamicLandingEntry[] {
  switch (kind) {
    case 'tienda':
      return getPreviewTiendaFallbackEntries();
    case 'vidrio':
      return getPreviewVidrioFallbackEntries();
    case 'lamina':
      return getPreviewLaminaFallbackEntries();
    case 'ciudad':
    default:
      return getPreviewFallbackEntries();
  }
}

// ============================================================================
// LECTURA EN TIEMPO REAL DESDE SUPABASE
// ============================================================================

export async function getLandingBySlug(
  slug: string,
  kind: DynamicLandingKind = 'ciudad'
): Promise<{ entry: DynamicLandingEntry | null; isDemo: boolean; error?: string }> {
  const cleanSlug = decodeURIComponent(slug || '')
    .replace(
      /^\/?(ciudades|tiendas|tienda|vidrios|vidrio-personalizado|laminas|blindaje-personalizado|zonas|landing)\//i,
      ''
    )
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();

  if (!cleanSlug) {
    return { entry: null, isDemo: false };
  }

  if (!isSupabaseConfigured || !supabase) {
    const source = getPreviewSourceForKind(kind);
    const match = source.find((item) => item.slug.toLowerCase() === cleanSlug);
    return { entry: match ?? null, isDemo: true };
  }

  const tableName = resolveTableForKind(kind);

  try {
    const schema = await detectSchemaColumns(tableName);
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .eq(schema.slugCol, cleanSlug)
      .limit(1);

    if (error && error.code === '42501') {
      return { entry: null, isDemo: false, error: formatSupabaseError(error, tableName) };
    }

    if (!error && Array.isArray(data) && data.length > 0) {
      const normalized = normalizeLandingData(data[0] as Record<string, unknown>, kind);
      return { entry: normalized, isDemo: false };
    }

    // Fallback por si el slug tiene variaciones de mayúsculas o acentos en la columna
    const { data: ilikeData, error: ilikeError } = await supabase
      .from(tableName)
      .select('*')
      .ilike(schema.slugCol, `%${cleanSlug}%`)
      .limit(5);

    if (ilikeError) {
      return { entry: null, isDemo: false, error: formatSupabaseError(ilikeError, tableName) };
    }

    if (Array.isArray(ilikeData)) {
      const exact = ilikeData
        .map((row) => normalizeLandingData(row as Record<string, unknown>, kind))
        .find((item) => item && item.slug.toLowerCase() === cleanSlug);
      return { entry: exact ?? null, isDemo: false };
    }

    return { entry: null, isDemo: false };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al consultar Supabase';
    return { entry: null, isDemo: false, error: message };
  }
}

export function getTiendaBySlug(slug: string) {
  return getLandingBySlug(slug, 'tienda');
}

export function getVidrioBySlug(slug: string) {
  return getLandingBySlug(slug, 'vidrio');
}

export function getLaminaBySlug(slug: string) {
  return getLandingBySlug(slug, 'lamina');
}

export async function getLandingsHub({
  page = 1,
  pageSize = 24,
  stateFilter = '',
  search = '',
  kind = 'ciudad',
}: LandingsHubQuery = {}): Promise<LandingsHubResult> {
  if (!isSupabaseConfigured || !supabase) {
    const all = getPreviewSourceForKind(kind);
    const normalizedSearch = search.trim().toLowerCase();
    const filtered = all.filter((item) => {
      if (stateFilter && !item.estado.toLowerCase().includes(stateFilter.toLowerCase())) {
        return false;
      }
      if (normalizedSearch) {
        const hay = `${item.title} ${item.ciudad} ${item.estado} ${item.hook}`.toLowerCase();
        if (!hay.includes(normalizedSearch)) return false;
      }
      return true;
    });
    const from = (page - 1) * pageSize;
    return {
      items: filtered.slice(from, from + pageSize),
      totalCount: filtered.length,
      page,
      pageSize,
      isDemo: true,
    };
  }

  const tableName = resolveTableForKind(kind);

  try {
    const schema = await detectSchemaColumns(tableName);
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let query = supabase
      .from(tableName)
      .select('*', { count: 'exact' });

    if (stateFilter.trim()) {
      query = query.ilike(schema.estadoCol, `%${stateFilter.trim()}%`);
    }

    const q = search.trim();
    if (q) {
      const words = q.split(/[\s\-_/]+/).filter(Boolean);
      const wildcard = words.length > 1 ? words.join('%') : q;
      const slugPattern = words.length > 1 ? words.join('-') : q;
      query = query.or(
        `"${schema.ciudadCol}".ilike.%${q}%,"${schema.estadoCol}".ilike.%${q}%,"${schema.pageTitleCol}".ilike.%${wildcard}%,"${schema.titleCol}".ilike.%${wildcard}%,"${schema.slugCol}".ilike.%${slugPattern}%`
      );
    }

    query = query
      .order(schema.estadoCol, { ascending: true })
      .order(schema.titleCol, { ascending: true })
      .range(from, to);

    const { data, count, error } = await query;

    if (error) {
      return {
        items: [],
        totalCount: 0,
        page,
        pageSize,
        isDemo: false,
        error: formatSupabaseError(error, tableName),
      };
    }

    const items = (data ?? [])
      .map((row) => normalizeLandingData(row as Record<string, unknown>, kind))
      .filter((entry): entry is DynamicLandingEntry => Boolean(entry));

    return {
      items,
      totalCount: typeof count === 'number' ? count : items.length,
      page,
      pageSize,
      isDemo: false,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error al consultar Supabase';
    return {
      items: [],
      totalCount: 0,
      page,
      pageSize,
      isDemo: false,
      error: message,
    };
  }
}

export async function getAllLandingsForSitemap(
  kind: DynamicLandingKind = 'ciudad'
): Promise<DynamicLandingEntry[]> {
  if (!isSupabaseConfigured || !supabase) {
    return getPreviewSourceForKind(kind);
  }

  const tableName = resolveTableForKind(kind);

  try {
    const schema = await detectSchemaColumns(tableName);
    const { data, error } = await supabase
      .from(tableName)
      .select('*')
      .order(schema.titleCol, { ascending: true })
      .limit(2000);

    if (error || !Array.isArray(data)) return [];

    return data
      .map((row) => normalizeLandingData(row as Record<string, unknown>, kind))
      .filter((entry): entry is DynamicLandingEntry => Boolean(entry));
  } catch {
    return [];
  }
}
