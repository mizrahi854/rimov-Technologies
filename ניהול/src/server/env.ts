import 'server-only';

export type BackendMode = 'supabase' | 'local' | 'unconfigured';

export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
  return url && key ? { url, key } : null;
}

/**
 * - supabase: NEXT_PUBLIC_SUPABASE_URL + publishable/anon key are set.
 * - local:    RIMOV_LOCAL_DB=1 in development only (PGlite on disk, dev login).
 *             Never available in a production build.
 */
export function backendMode(): BackendMode {
  if (supabaseConfig()) return 'supabase';
  if (process.env.RIMOV_LOCAL_DB === '1' && process.env.NODE_ENV !== 'production') return 'local';
  return 'unconfigured';
}

/** Optional allow-list on top of "signups disabled" in Supabase. Empty = any invited user. */
export function allowedEmails(): string[] {
  return (process.env.RIMOV_ALLOWED_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isEmailAllowed(email: string | null | undefined) {
  const list = allowedEmails();
  if (!list.length) return true;
  return !!email && list.includes(email.toLowerCase());
}
