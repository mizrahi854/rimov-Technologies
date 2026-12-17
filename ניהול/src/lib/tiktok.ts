/**
 * TikTok link recognition and normalisation. Pure, runs on server and client.
 *
 * Supported (content id = numeric video id, stored as `tt_{id}`):
 *   tiktok.com/@{user}/video/{id}      → video
 *   tiktok.com/@{user}/photo/{id}      → photo post
 *   m.tiktok.com/v/{id}.html           → video (no username)
 *   www. / m. hosts; query strings are dropped.
 * Short share links (vm.tiktok.com/…, vt.tiktok.com/…, tiktok.com/t/…) hide the
 * id behind a redirect; the server resolves them (see resolve-share).
 */
import type { NormalizedLink, ParseResult } from './instagram';

const HOSTS = new Set(['tiktok.com', 'www.tiktok.com', 'm.tiktok.com']);
const SHORT_HOSTS = new Set(['vm.tiktok.com', 'vt.tiktok.com']);
export const TIKTOK_HOSTS: ReadonlySet<string> = new Set([...HOSTS, ...SHORT_HOSTS]);

const ID = /^[0-9]{8,25}$/;
const USER = /^[A-Za-z0-9._]{0,64}$/;

export function tiktokKey(id: string) {
  return `tt_${id}`;
}

/** The numeric id from a stored content key (`tt_123…`), or null. */
export function tiktokId(contentKey: string | null | undefined) {
  const m = /^tt_([0-9]{8,25})$/.exec(contentKey ?? '');
  return m ? m[1]! : null;
}

export function tiktokCanonical(user: string, id: string, type: 'video' | 'photo' = 'video') {
  return `https://www.tiktok.com/@${user}/${type}/${id}`;
}

export function isTikTokHost(host: string) {
  return TIKTOK_HOSTS.has(host.toLowerCase());
}

export function parseTikTokUrl(raw: string): ParseResult {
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
  if (SHORT_HOSTS.has(host)) return { ok: false, reason: 'share_link', url: raw };
  if (!HOSTS.has(host)) return { ok: false, reason: 'unsupported_host', url: raw };

  const segs = u.pathname.split('/').filter(Boolean);
  if (segs[0]?.toLowerCase() === 't' && segs[1]) return { ok: false, reason: 'share_link', url: raw };

  // /@user/video/{id}  or  /@user/photo/{id}   (the user part may be empty: "/@/video/{id}")
  const at = segs[0]?.startsWith('@') ? segs[0].slice(1) : null;
  const type = segs[1]?.toLowerCase();
  if (at !== null && (type === 'video' || type === 'photo') && ID.test(segs[2] ?? '') && USER.test(at)) {
    return ok(segs[2]!, tiktokCanonical(at, segs[2]!, type));
  }
  // m.tiktok.com/v/{id}.html
  if (segs[0] === 'v' && segs[1]) {
    const id = segs[1].replace(/\.html$/i, '');
    if (ID.test(id)) return ok(id, tiktokCanonical('', id));
  }
  return { ok: false, reason: 'unsupported_path', url: raw };
}

function ok(id: string, url: string): { ok: true; link: NormalizedLink } {
  return { ok: true, link: { contentKey: tiktokKey(id), kind: 'tiktok', url } };
}

const PLAYER_BASE = 'https://www.tiktok.com/player/v1/';

/** Clean, controls-free player used as a still cover. */
export function tiktokCoverSrc(id: string) {
  const q = 'controls=0&progress_bar=0&play_button=0&volume_control=0&fullscreen_button=0&timestamp=0&music_info=0&description=0&rel=0&native_context_menu=0&closed_caption=0&autoplay=0';
  return `${PLAYER_BASE}${id}?${q}`;
}

/** Full player that plays inside RIMOV (no TikTok login needed). */
export function tiktokPlayerSrc(id: string) {
  return `${PLAYER_BASE}${id}?autoplay=1&loop=1&music_info=1&description=1&rel=0`;
}
