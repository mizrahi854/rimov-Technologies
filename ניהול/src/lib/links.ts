/**
 * One entry point for every supported platform (Instagram, TikTok).
 * Pure, runs on server and client.
 */
import { extractUrls, parseInstagramUrl, type ParseResult } from './instagram';
import { isTikTokHost, parseTikTokUrl } from './tiktok';

export type Platform = 'instagram' | 'tiktok';

export function platformOf(raw: string): Platform | null {
  try {
    const host = new URL(raw).hostname.toLowerCase();
    if (isTikTokHost(host)) return 'tiktok';
    if (/(^|\.)(instagram\.com|instagr\.am)$/.test(host)) return 'instagram';
  } catch {
    /* not a URL */
  }
  return null;
}

export function parseLinkUrl(raw: string): ParseResult {
  return platformOf(raw) === 'tiktok' ? parseTikTokUrl(raw) : parseInstagramUrl(raw);
}

/** Parse the first supported link in a URL or a block of text (Share Sheet sends "caption + link"). */
export function parseLinkInput(input: string): ParseResult {
  const urls = extractUrls((input ?? '').slice(0, 5000));
  if (!urls.length) return { ok: false, reason: 'no_url' };
  let firstFailure: ParseResult | null = null;
  for (const u of urls) {
    const r = parseLinkUrl(u);
    if (r.ok) return r;
    if (!firstFailure || (!r.ok && r.reason === 'share_link')) firstFailure = r;
  }
  return firstFailure ?? { ok: false, reason: 'no_url' };
}
