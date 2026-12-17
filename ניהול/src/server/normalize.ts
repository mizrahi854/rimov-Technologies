import 'server-only';
import type { NormalizedLink } from '@/lib/instagram';
import { parseLinkInput } from '@/lib/links';
import { resolveShareLink } from './resolve-share';

export type NormalizeOutcome =
  | { ok: true; link: NormalizedLink }
  | { ok: false; reason: 'no_url' | 'unsupported' | 'share_unresolved' };

/** Validate and normalise user input on the server (the client parse is only a hint). */
export async function normalizeInput(input: string): Promise<NormalizeOutcome> {
  const parsed = parseLinkInput(input);
  if (parsed.ok) return parsed;
  if (parsed.reason === 'share_link' && parsed.url) {
    const resolved = await resolveShareLink(parsed.url);
    if (resolved.ok) return resolved;
    return { ok: false, reason: 'share_unresolved' };
  }
  return { ok: false, reason: parsed.reason === 'no_url' ? 'no_url' : 'unsupported' };
}

export const NORMALIZE_MESSAGE: Record<'no_url' | 'unsupported' | 'share_unresolved', string> = {
  no_url: 'לא נמצא קישור בטקסט',
  unsupported: 'הקישור לא נתמך. אפשר לשמור Reels ופוסטים מאינסטגרם וסרטונים מטיקטוק',
  share_unresolved: 'לא הצלחנו לפתוח את קישור השיתוף. בחר ״העתק קישור״ באינסטגרם או בטיקטוק והדבק אותו כאן',
};
