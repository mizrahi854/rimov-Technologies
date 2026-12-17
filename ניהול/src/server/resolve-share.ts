import 'server-only';
import { ALLOWED_HOSTS, type ParseResult } from '@/lib/instagram';
import { parseLinkUrl } from '@/lib/links';
import { TIKTOK_HOSTS } from '@/lib/tiktok';

const HOSTS = new Set([...ALLOWED_HOSTS, ...TIKTOK_HOSTS]);

const MAX_HOPS = 4;
const HOP_TIMEOUT_MS = 4000;

/**
 * Resolve a share link (instagram.com/share/…, vm.tiktok.com/…, tiktok.com/t/…) to its content URL by following
 * redirects manually. Every hop must be https on an allow-listed Instagram/TikTok host,
 * so the server never fetches an arbitrary user-supplied address.
 */
export async function resolveShareLink(raw: string): Promise<ParseResult> {
  let current: URL;
  try {
    current = new URL(raw);
  } catch {
    return { ok: false, reason: 'no_url' };
  }

  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    if (current.protocol !== 'https:' || !HOSTS.has(current.hostname.toLowerCase()) || current.port) {
      return { ok: false, reason: 'share_link', url: raw };
    }

    const parsed = parseLinkUrl(current.toString());
    if (parsed.ok) return parsed;

    // Login wall: the target path is in ?next=/reel/CODE/…
    if (current.pathname.startsWith('/accounts/login')) {
      const next = current.searchParams.get('next');
      if (next && next.startsWith('/') && !next.startsWith('//')) {
        const viaNext = parseLinkUrl(`https://www.instagram.com${next}`);
        if (viaNext.ok) return viaNext;
      }
      return { ok: false, reason: 'share_link', url: raw };
    }
    if (hop === MAX_HOPS || (!parsed.ok && parsed.reason !== 'share_link')) break;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), HOP_TIMEOUT_MS);
    try {
      const res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        signal: ctrl.signal,
        headers: { 'user-agent': 'Mozilla/5.0 (RIMOV link resolver)', accept: 'text/html' },
        cache: 'no-store',
      });
      await res.body?.cancel().catch(() => {});
      const loc = res.headers.get('location');
      if (res.status < 300 || res.status >= 400 || !loc) break;
      current = new URL(loc, current);
    } catch {
      break;
    } finally {
      clearTimeout(timer);
    }
  }
  return { ok: false, reason: 'share_link', url: raw };
}
