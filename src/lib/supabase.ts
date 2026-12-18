import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const DEFAULT_SUPABASE_URL = 'https://bitcvzphlosgdkvzdsew.supabase.co';
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_Rus8EpxHMbTZOOnKY90eMA_QHa2EC3z';
const DEFAULT_TABLE_NAME = 'LANDING SEO';
const DEFAULT_TIENDAS_TABLE_NAME = 'Tienda Dinamicas';
const DEFAULT_VIDRIOS_TABLE_NAME = 'Vidrios Emplomados Landing';
const DEFAULT_LAMINAS_TABLE_NAME = 'Landing de Laminas de plomo';

const env =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};

const supabaseUrl = (
  env.NEXT_PUBLIC_SUPABASE_URL ||
  env.VITE_SUPABASE_URL ||
  DEFAULT_SUPABASE_URL
).trim();

const supabaseAnonKey = (
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  env.VITE_SUPABASE_ANON_KEY ||
  DEFAULT_SUPABASE_PUBLISHABLE_KEY
).trim();

export const DEFAULT_LANDINGS_TABLE = (
  env.NEXT_PUBLIC_SUPABASE_LANDINGS_TABLE ||
  env.VITE_SUPABASE_LANDINGS_TABLE ||
  DEFAULT_TABLE_NAME
)
  .replace(/^"|"$/g, '')
  .trim();

export const DEFAULT_TIENDAS_TABLE = (
  env.NEXT_PUBLIC_SUPABASE_TIENDAS_TABLE ||
  env.VITE_SUPABASE_TIENDAS_TABLE ||
  DEFAULT_TIENDAS_TABLE_NAME
)
  .replace(/^"|"$/g, '')
  .trim();

export const DEFAULT_VIDRIOS_TABLE = (
  env.NEXT_PUBLIC_SUPABASE_VIDRIOS_TABLE ||
  env.VITE_SUPABASE_VIDRIOS_TABLE ||
  DEFAULT_VIDRIOS_TABLE_NAME
)
  .replace(/^"|"$/g, '')
  .trim();

export const DEFAULT_LAMINAS_TABLE = (
  env.NEXT_PUBLIC_SUPABASE_LAMINAS_TABLE ||
  env.VITE_SUPABASE_LAMINAS_TABLE ||
  DEFAULT_LAMINAS_TABLE_NAME
)
  .replace(/^"|"$/g, '')
  .trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

const isBrowser = typeof window !== 'undefined';

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: isBrowser,
        autoRefreshToken: isBrowser,
      },
    })
  : null;
