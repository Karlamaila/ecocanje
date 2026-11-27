import { createClient } from '@supabase/supabase-js';

// Valores públicos del proyecto Supabase de EcoCanje. La clave "publishable" está pensada
// para usarse en el navegador: el acceso a los datos lo controlan las políticas RLS.
// Las variables de entorno, si existen, tienen prioridad (para usar otro proyecto).
const DEFAULT_URL = 'https://sctxjqehleiqkkagwwvd.supabase.co';
const DEFAULT_KEY = 'sb_publishable_foJC7PLSwgon6UDkelt53A_Qy2aAlBf';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || DEFAULT_URL;
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || DEFAULT_KEY;

/** true cuando hay un proyecto configurado. */
export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = createClient(url, anonKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
