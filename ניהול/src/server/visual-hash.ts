import 'server-only';

/**
 * Perceptual fingerprint of an Instagram post's cover image (64-bit dHash).
 * Reposts of the same video get a new shortcode but keep the same cover, so the
 * fingerprint catches duplicates the link alone cannot.
 *
 * Best effort: any failure (Instagram unreachable, post removed, slow) returns
 * null, and saving simply falls back to the link check.
 */
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IMG_HOST = /(^|\.)(fbcdn\.net|cdninstagram\.com)$/i;
const MAX_IMG = 5 * 1024 * 1024;

async function coverUrl(contentKey: string, signal: AbortSignal): Promise<string | 'gone' | 'retry'> {
  if (!/^[A-Za-z0-9_-]{5,64}$/.test(contentKey)) return 'gone';
  const res = await fetch(`https://www.instagram.com/p/${contentKey}/embed/captioned/`, {
    headers: { 'user-agent': UA, accept: 'text/html' },
    signal,
    cache: 'no-store',
  });
  if (res.status === 404) return 'gone';
  if (!res.ok) return 'retry';
  const html = (await res.text()).slice(0, 600_000);
  const m = /class="EmbeddedMediaImage"[^>]*?src="([^"]+)"/.exec(html);
  // No cover in the page: removed/private post, or a block page — can't tell, so retry later.
  if (!m) return 'retry';
  const url = m[1]!.replace(/&amp;/g, '&');
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && IMG_HOST.test(u.hostname) ? u.toString() : 'retry';
  } catch {
    return 'retry';
  }
}

/** dHash: 9×8 greyscale, one bit per horizontal neighbour comparison. */
export async function dHash(image: Buffer): Promise<string> {
  const sharp = (await import('sharp')).default;
  const px = await sharp(image).greyscale().resize(9, 8, { fit: 'fill' }).raw().toBuffer();
  let h = 0n;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) h = (h << 1n) | (px[y * 9 + x]! > px[y * 9 + x + 1]! ? 1n : 0n);
  return BigInt.asIntN(64, h).toString(); // signed, fits Postgres bigint
}

/**
 * `hash`: the fingerprint. `gone`: Instagram answered but there is no cover (post
 * removed or private), so there is nothing to compare. `retry`: a passing problem
 * (timeout, network, image library) — try again another time.
 */
export type Fingerprint = { hash: string } | { gone: true } | { retry: true };

export async function fingerprintDetailed(contentKey: string, timeoutMs = 4000): Promise<Fingerprint> {
  const signal = AbortSignal.timeout(timeoutMs);
  try {
    const url = await coverUrl(contentKey, signal);
    if (url === 'gone' || url === 'retry') return url === 'gone' ? { gone: true } : { retry: true };
    const res = await fetch(url, { headers: { 'user-agent': UA }, signal, cache: 'no-store' });
    if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('image/')) return { retry: true };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length === 0 || buf.length > MAX_IMG) return { gone: true };
    return { hash: await dHash(buf) };
  } catch (e) {
    console.error('[fingerprint] failed:', e instanceof Error ? e.name : 'unknown');
    return { retry: true };
  }
}

export async function instagramFingerprint(contentKey: string, timeoutMs = 4000): Promise<string | null> {
  const f = await fingerprintDetailed(contentKey, timeoutMs);
  return 'hash' in f ? f.hash : null;
}

/** Fingerprint for a normalised link, or null when the kind has no cover to compare. */
export function fingerprintFor(link: { kind: string; contentKey: string }) {
  return link.kind === 'tiktok' ? Promise.resolve(null) : instagramFingerprint(link.contentKey);
}
