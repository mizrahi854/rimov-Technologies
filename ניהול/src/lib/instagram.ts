/**
 * Instagram link recognition and normalisation. Pure, runs on server and client.
 *
 * Supported (content id = shortcode):
 *   instagram.com/p/{code}            → post
 *   instagram.com/reel/{code}         → reel   (also /reels/{code})
 *   instagram.com/tv/{code}           → video  (IGTV / legacy video)
 *   instagram.com/{user}/p|reel/{code}
 *   www. / m. / instagr.am hosts
 * Query strings (igsh, utm_*, img_index…) and fragments are dropped.
 * The same shortcode under /p/ and /reel/ is the same item.
 *
 * Share links (instagram.com/share/…) hide the shortcode behind a redirect;
 * see `isShareLink` and the server-side resolver.
 */

/** Instagram kinds plus TikTok (see ./tiktok). */
export type RefKind = 'post' | 'reel' | 'video' | 'tiktok';
export type InstagramKind = Exclude<RefKind, 'tiktok'>;

export interface NormalizedLink {
  contentKey: string;
  kind: RefKind;
  url: string;
}

export type ParseResult =
  | { ok: true; link: NormalizedLink }
  | { ok: false; reason: 'no_url' | 'unsupported_host' | 'unsupported_path' | 'share_link'; url?: string };

const HOSTS = new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com', 'instagr.am', 'www.instagr.am']);
const CODE = /^[A-Za-z0-9_-]{5,64}$/;
const SEGMENT_KIND: Record<string, InstagramKind> = { p: 'post', reel: 'reel', reels: 'reel', tv: 'video' };
const KIND_SEGMENT: Record<InstagramKind, string> = { post: 'p', reel: 'reel', video: 'tv' };

export const ALLOWED_HOSTS: ReadonlySet<string> = HOSTS;

export function canonicalUrl(kind: InstagramKind, code: string) {
  return `https://www.instagram.com/${KIND_SEGMENT[kind]}/${code}/`;
}

/** Find candidate URLs inside free text (Share Sheet often sends "caption + link"). */
export function extractUrls(text: string): string[] {
  const out: string[] = [];
  const re = /(?:https?:\/\/)?(?:[a-z0-9-]+\.)*(?:instagram\.com|instagr\.am|tiktok\.com)\/[^\s<>"'`]+/gi;
  for (const m of text.matchAll(re)) {
    let u = m[0].replace(/[),.;!?\]}»”’]+$/u, '');
    if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
    out.push(u);
  }
  if (!out.length) {
    for (const m of text.matchAll(/https?:\/\/[^\s<>"'`]+/gi)) out.push(m[0]);
  }
  return out;
}

export function parseInstagramUrl(raw: string): ParseResult {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return { ok: false, reason: 'no_url' };
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, reason: 'unsupported_host', url: raw };
  if (u.username || u.password || (u.port && u.port !== '443' && u.port !== '80')) {
    return { ok: false, reason: 'unsupported_host', url: raw };
  }
  const host = u.hostname.toLowerCase();
  if (!HOSTS.has(host)) return { ok: false, reason: 'unsupported_host', url: raw };

  const segs = u.pathname.split('/').filter(Boolean);
  if (segs[0]?.toLowerCase() === 'share') return { ok: false, reason: 'share_link', url: raw };

  // /{kind}/{code} or /{username}/{kind}/{code}
  for (const offset of [0, 1]) {
    const seg = segs[offset]?.toLowerCase();
    const code = segs[offset + 1];
    if (seg && code && SEGMENT_KIND[seg] && CODE.test(code)) {
      if (offset === 1 && !/^[A-Za-z0-9._]{1,30}$/.test(segs[0]!)) break;
      const kind = SEGMENT_KIND[seg]!;
      return { ok: true, link: { contentKey: code, kind, url: canonicalUrl(kind, code) } };
    }
  }
  return { ok: false, reason: 'unsupported_path', url: raw };
}

/** Parse the first supported Instagram link in a URL or a block of text. */
export function parseInstagramInput(input: string): ParseResult {
  const text = (input ?? '').slice(0, 5000);
  const urls = extractUrls(text);
  if (!urls.length) return { ok: false, reason: 'no_url' };
  let firstFailure: ParseResult | null = null;
  for (const u of urls) {
    const r = parseInstagramUrl(u);
    if (r.ok) return r;
    // Prefer a share-link failure (actionable) over generic ones.
    if (!firstFailure || r.reason === 'share_link') firstFailure = r;
  }
  return firstFailure ?? { ok: false, reason: 'no_url' };
}

export function isShareLink(raw: string) {
  const r = parseInstagramUrl(raw);
  return !r.ok && r.reason === 'share_link';
}

/** Title text sent along with the link by the Share Sheet (caption etc.), trimmed. */
export function extractTitle(input: string): string | null {
  const t = input
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) return null;
  return t.length > 300 ? `${t.slice(0, 297)}…` : t;
}

export const KIND_LABEL: Record<RefKind, string> = { post: 'פוסט', reel: 'Reel', video: 'סרטון', tiktok: 'TikTok' };

export function embedUrl(link: { kind: InstagramKind; contentKey: string }) {
  return `https://www.instagram.com/${KIND_SEGMENT[link.kind]}/${link.contentKey}/embed/`;
}
