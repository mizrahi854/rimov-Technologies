import 'server-only';
import { assertPublicHost, parseTarget, UnsafeUrlError } from '@/studio/scanner/ssrf';
import type { SitePeek } from '@/lib/crm/outreach';

const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#39;|&apos;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff))).replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const meta = (html: string, key: string) => decode(html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]*>`, 'i'))?.[0].match(/content=(["'])([\s\S]*?)\1/i)?.[2] ?? '');

/** Opens a business's own site once: does it work, and what does it call itself. Only what is written there, nothing is guessed. */
export async function peekSite(raw: string): Promise<SitePeek> {
  let url: URL;
  try { url = parseTarget(raw); } catch { return { url: raw, works: null, title: '', description: '', problem: '' }; }
  const dead = (problem: string): SitePeek => ({ url: url.toString(), works: false, title: '', description: '', problem });
  try {
    for (let hop = 0; hop < 5; hop++) {
      await assertPublicHost(url.hostname);
      const r = await fetch(url, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(9_000), headers: { 'user-agent': 'Mozilla/5.0 (RIMOV)', 'accept-language': 'he,en;q=0.8' } });
      const to = r.headers.get('location');
      if (r.status >= 300 && r.status < 400 && to) { url = parseTarget(new URL(to, url).toString()); continue; }
      if (r.status === 401 || r.status === 403 || r.status === 429) return { ...dead(''), works: null };
      if (!r.ok) return dead(r.status === 404 ? 'העמוד לא נמצא' : 'האתר מציג שגיאה');
      const html = (await r.text()).slice(0, 400_000);
      const title = (meta(html, 'og:site_name') || decode(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '')).slice(0, 120);
      if (/account (has been )?suspended|החשבון מושעה/i.test(html.slice(0, 20_000))) return { ...dead('חשבון האתר מושעה'), title };
      if (/coming soon|under construction|האתר בבנייה|יעלה בקרוב/i.test(title)) return { ...dead('האתר עוד לא עלה'), title };
      return { url: url.toString(), works: true, title, description: (meta(html, 'description') || meta(html, 'og:description')).slice(0, 300), problem: '' };
    }
    return dead('האתר לא נפתח');
  } catch (e) {
    return dead(e instanceof UnsafeUrlError && e.message === 'unresolvable' ? 'האתר לא קיים יותר' : 'האתר לא נפתח');
  }
}
