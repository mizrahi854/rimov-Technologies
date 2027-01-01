import { anonRpc } from '@/server/session';
import { LIVE_KEYS } from '@/lib/site/live';
import { reviewsForSite, type PublicReviews } from '@/lib/site/reviews';
import { json } from '@/server/site-public';
import { siteMediaUrl } from '@/server/site-media';

export const dynamic = 'force-dynamic';

type Item = { id: string; type: string; data: Record<string, unknown> | null; sort: number; featured: boolean };

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const srcs = (v: unknown) => (Array.isArray(v) ? (v as { src?: string }[]).map((s) => str(s?.src)).filter(Boolean) : []);

/**
 * Published projects for the public site, in the admin's order: what the admin shows is what the site shows.
 * `shots` = the home-page card images; `images` = cover + gallery (used when a project has no card images).
 */
export async function GET() {
  try {
    const [c, published] = await Promise.all([anonRpc<{ items: Item[]; docs?: Record<string, unknown> }>('site_public_content'), anonRpc<PublicReviews>('crm_reviews_public').catch(() => null)]);
    const projects = (c.items ?? [])
      .filter((i) => i.type === 'project' && i.data && str(i.data.title))
      .sort((a, b) => a.sort - b.sort)
      .map((i) => {
        const d = i.data!;
        const images = [str(d.cover), ...srcs(d.gallery)].filter((p) => p && !/\.(mp4|webm|mov)$/i.test(p));
        return {
          id: i.id,
          featured: i.featured,
          name: str(d.title),
          blurb: str(d.summary),
          kind: str(d.field),
          year: str(d.year),
          url: str(d.url),
          built: Array.isArray(d.built) ? (d.built as unknown[]).map(str).filter(Boolean) : [],
          shots: srcs(d.shots).map(siteMediaUrl),
          images: images.map(siteMediaUrl),
          // what the project's own page shows, when filled in the admin
          lead: str(d.lead),
          about: str(d.about),
          cards: srcs(d.cards).map(siteMediaUrl),
          gallery: (Array.isArray(d.gallery) ? (d.gallery as { src?: string; caption?: string }[]) : [])
            .filter((g) => str(g?.src) && !/\.(mp4|webm|mov)$/i.test(str(g.src)))
            .map((g) => ({ src: siteMediaUrl(str(g.src)), caption: str(g.caption) })),
        };
      });
    // `work` keeps the earlier shape (featured with card images) for site builds that still read it
    const work = projects.filter((p) => p.featured && p.shots.length).slice(0, 3);
    // the texts edited in ניהול האתר (lib/site/live.ts), read by the site's data/live-copy.ts
    const copy = Object.fromEntries(LIVE_KEYS.filter((k) => c.docs?.[`live:${k}`]).map((k) => [k, c.docs![`live:${k}`]]));
    // the pictures picked for the header of /work are stored as library paths
    const picked = copy.work as Record<string, unknown> | undefined;
    if (picked) copy.work = Object.fromEntries(Object.entries(picked).map(([k, v]) => [k, str(v) && siteMediaUrl(str(v))]));
    const reviews = reviewsForSite(published);
    return json({ ok: true, projects, work, copy: { ...copy, reviews } }, 200, 'public, s-maxage=30, stale-while-revalidate=300');
  } catch {
    return json({ ok: false, projects: [], work: [] }, 503);
  }
}
