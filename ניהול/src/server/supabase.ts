import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { supabaseConfig } from './env';

/** Server client bound to the signed-in user's session cookies (RLS applies). */
export async function supabaseServer() {
  const cfg = supabaseConfig();
  if (!cfg) throw new Error('Supabase is not configured');
  const store = await cookies();
  return createServerClient(cfg.url, cfg.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

/** Session-less client with the publishable key. Used only by the ingest endpoint. */
export function supabaseAnon() {
  const cfg = supabaseConfig();
  if (!cfg) throw new Error('Supabase is not configured');
  return createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false } });
}
