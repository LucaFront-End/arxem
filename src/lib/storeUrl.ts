import type { CatalogProduct, SectorSlug, StorePillar } from '../data/catalogData.js';

export type StoreCollectionId =
  | 'all'
  | 'vidrios-emplomados'
  | 'lamina-de-plomo'
  | 'proteccion-radiologica'
  | 'rayos-x-y-radiologia'
  | 'equipos-medicos'
  | 'insumos-medicos'
  | 'accesorios-de-proteccion';

export type StoreSortBy = 'featured' | 'price-asc' | 'price-desc';

export interface StoreFilterState {
  collection: StoreCollectionId;
  subcategory: string | null;
  sector: SectorSlug | null;
  q: string;
  sort: StoreSortBy;
}

export const DEFAULT_STORE_FILTER: StoreFilterState = {
  collection: 'all',
  subcategory: null,
  sector: null,
  q: '',
  sort: 'featured'
};

export interface StoreCollectionConfig {
  id: StoreCollectionId;
  number: string;
  label: string;
  aliases: string[];
  match: (p: CatalogProduct) => boolean;
}

const VALID_SECTORS: ReadonlySet<SectorSlug> = new Set<SectorSlug>([
  'dentistas',
  'clinicas',
  'veterinarias',
  'constructoras',
  'laboratorios'
]);

export function slugifyStoreSegment(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export const STORE_COLLECTIONS: StoreCollectionConfig[] = [
  {
    id: 'all',
    number: '00',
    label: 'Archivo Completo',
    aliases: ['catalogo', 'todos', 'todo', 'catalogo-general'],
    match: () => true
  },
  {
    id: 'vidrios-emplomados',
    number: '01',
    label: 'Vidrios Emplomados',
    aliases: ['vidrios', 'vidrio-emplomado', 'blindaje-radiologico'],
    match: (p) => p.storePillar === 'vidrios-emplomados'
  },
  {
    id: 'lamina-de-plomo',
    number: '02',
    label: 'Lámina de Plomo',
    aliases: ['blindaje', 'laminas-de-plomo', 'plomo'],
    match: (p) => p.storePillar === 'blindaje'
  },
  {
    id: 'proteccion-radiologica',
    number: '03',
    label: 'Protección Radiológica',
    aliases: ['proteccion', 'proteccion-personal'],
    match: (p) => p.masterCategory === 'Protección Radiológica'
  },
  {
    id: 'rayos-x-y-radiologia',
    number: '04',
    label: 'Rayos X & Películas',
    aliases: ['peliculas', 'rayos-x', 'radiologia', 'cuarto-oscuro-y-revelado'],
    match: (p) =>
      p.masterCategory === 'Rayos X y Radiología' ||
      p.masterCategory === 'Cuarto Oscuro y Revelado'
  },
  {
    id: 'equipos-medicos',
    number: '05',
    label: 'Equipos Médicos',
    aliases: ['equipos', 'equipos-y-accesorios'],
    match: (p) => p.masterCategory === 'Equipos Médicos'
  },
  {
    id: 'insumos-medicos',
    number: '06',
    label: 'Insumos Clínicos',
    aliases: ['insumos', 'consumibles'],
    match: (p) => p.masterCategory === 'Insumos Médicos'
  },
  {
    id: 'accesorios-de-proteccion',
    number: '07',
    label: 'Soportes & Accesorios',
    aliases: ['accesorios', 'soportes', 'accesorios-y-mobiliario-clinico'],
    match: (p) =>
      p.masterCategory === 'Accesorios de Protección' ||
      p.masterCategory === 'Accesorios y Mobiliario Clínico'
  }
];

export function findCollectionBySegment(segment: string): StoreCollectionId {
  const clean = slugifyStoreSegment(segment);
  if (!clean) return 'all';
  const hit = STORE_COLLECTIONS.find(
    (c) => c.id === clean || c.aliases.includes(clean)
  );
  return hit ? hit.id : 'all';
}

export function isKnownStoreCollectionSegment(segment: string): boolean {
  const clean = slugifyStoreSegment(segment);
  if (!clean) return true;
  return STORE_COLLECTIONS.some(
    (c) => c.id === clean || c.aliases.includes(clean)
  );
}

export function resolveStoreFilterFromNavOptions(options?: {
  pillar?: StorePillar;
  category?: string;
  subcategory?: string;
  sector?: SectorSlug;
}): StoreFilterState {
  if (!options) {
    return { ...DEFAULT_STORE_FILTER };
  }

  let collection: StoreCollectionId = 'all';

  if (options.category) {
    const catSlug = slugifyStoreSegment(options.category);
    if (catSlug === 'blindaje-radiologico') {
      collection =
        options.pillar === 'blindaje' ? 'lamina-de-plomo' : 'vidrios-emplomados';
    } else {
      collection = findCollectionBySegment(catSlug);
    }
  } else if (options.pillar === 'vidrios-emplomados') {
    collection = 'vidrios-emplomados';
  } else if (options.pillar === 'blindaje') {
    collection = 'lamina-de-plomo';
  }

  return {
    collection,
    subcategory: options.subcategory
      ? slugifyStoreSegment(options.subcategory)
      : null,
    sector:
      options.sector && VALID_SECTORS.has(options.sector)
        ? options.sector
        : null,
    q: '',
    sort: 'featured'
  };
}

export function parseStoreUrl(pathname: string, search = ''): StoreFilterState {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const match = cleanPath.match(/^\/tienda(?:\/([^/?#]+))?$/i);
  const collection: StoreCollectionId =
    match && match[1]
      ? findCollectionBySegment(decodeURIComponent(match[1]))
      : 'all';

  const params = new URLSearchParams(
    search.startsWith('?') ? search.slice(1) : search
  );

  const rawSector = (
    params.get('sector') ||
    params.get('especialidad') ||
    ''
  ).toLowerCase() as SectorSlug;
  const sector = VALID_SECTORS.has(rawSector) ? rawSector : null;

  const rawSub = params.get('subcategoria') || params.get('subcategory') || '';
  const subcategory = rawSub.trim() ? slugifyStoreSegment(rawSub) : null;

  const q = (params.get('q') || params.get('buscar') || '').trim();

  const rawSort = (params.get('orden') || params.get('sort') || '').toLowerCase();
  const sort: StoreSortBy =
    rawSort === 'price-asc' || rawSort === 'precio-asc'
      ? 'price-asc'
      : rawSort === 'price-desc' || rawSort === 'precio-desc'
      ? 'price-desc'
      : 'featured';

  return { collection, subcategory, sector, q, sort };
}

export function buildStoreUrl(filter: StoreFilterState): string {
  const basePath =
    filter.collection && filter.collection !== 'all'
      ? `/tienda/${filter.collection}`
      : '/tienda';

  const params = new URLSearchParams();
  if (filter.subcategory) {
    params.set('subcategoria', slugifyStoreSegment(filter.subcategory));
  }
  if (filter.sector) {
    params.set('sector', filter.sector);
  }
  if (filter.q && filter.q.trim()) {
    params.set('q', filter.q.trim());
  }
  if (filter.sort === 'price-asc') {
    params.set('orden', 'precio-asc');
  } else if (filter.sort === 'price-desc') {
    params.set('orden', 'precio-desc');
  }

  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
