import { anonRpc } from '@/server/session';
import { json } from '@/server/site-public';
import { siteMediaUrl } from '@/server/site-media';

export const dynamic = 'force-dynamic';

/** Published site content for the public site: docs, items and media (with public URLs). Cached briefly. */
export async function GET() {
  try {
    const c = await anonRpc<{ docs: Record<string, unknown>; items: unknown[]; media: Record<string, { alt: string; type: string }> }>('site_public_content');
    const media = Object.fromEntries(Object.entries(c.media ?? {}).map(([p, m]) => [p, { ...m, url: siteMediaUrl(p) }]));
    return json({ ok: true, ...c, media }, 200, 'public, s-maxage=60, stale-while-revalidate=600');
  } catch {
    return json({ ok: false, error: 'unavailable' }, 503);
  }
}
