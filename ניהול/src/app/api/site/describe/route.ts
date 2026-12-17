import { NextResponse, type NextRequest } from 'next/server';
import { assertPublicHost, parseTarget } from '@/studio/scanner/ssrf';
import { studioUser } from '@/studio/server/auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 45;

const decode = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/\s+/g, ' ').trim();

function meta(html: string, key: string): string {
  const tag = html.match(new RegExp(`<meta[^>]+(?:name|property)=["']${key}["'][^>]*>`, 'i'))?.[0];
  const c = tag?.match(/content=["']([^"']*)["']/i)?.[1];
  return c ? decode(c) : '';
}

async function getHtml(start: URL): Promise<{ html: string; url: URL } | null> {
  let url = start;
  for (let hop = 0; hop < 4; hop++) {
    await assertPublicHost(url.hostname);
    const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(9_000), headers: { 'user-agent': 'Mozilla/5.0 (RIMOV portfolio)', 'accept-language': 'he,en;q=0.8' } });
    const loc = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && loc) {
      url = parseTarget(new URL(loc, url).toString());
      continue;
    }
    if (!r.ok || !(r.headers.get('content-type') ?? '').includes('html')) return null;
    return { html: (await r.text()).slice(0, 500_000), url };
  }
  return null;
}

const bare = (h: string) => h.replace(/^www\./, '');
const PAGE_HINT = /about|אודות|service|שירות|contact|צור|shop|store|חנות|project|עבודות|portfolio|blog|מאמר|gallery|גלריה|team|צוות|pricing|מחיר|donate|תרומ|volunteer|התנדב|faq|שאלות/i;

function internalLinks(html: string, base: URL): URL[] {
  const seen = new Set<string>([base.pathname.replace(/\/$/, '') || '/']);
  const out: { u: URL; score: number }[] = [];
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,160}?)<\/a>/gi)) {
    const href = m[1]!;
    if (/^(mailto:|tel:|javascript:|sms:|whatsapp:)/i.test(href)) continue;
    let u: URL;
    try {
      u = new URL(href, base);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol) || bare(u.hostname) !== bare(base.hostname)) continue;
    if (/\.(jpe?g|png|webp|gif|svg|pdf|zip|mp4|css|js|xml|ico)$/i.test(u.pathname)) continue;
    const key = u.pathname.replace(/\/$/, '') || '/';
    if (seen.has(key)) continue;
    seen.add(key);
    const text = decode(m[2]!.replace(/<[^>]+>/g, ' '));
    out.push({ u, score: (PAGE_HINT.test(u.pathname) ? 2 : 0) + (PAGE_HINT.test(text) ? 1 : 0) - key.split('/').length * 0.1 });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 4).map((x) => x.u);
}

/** What is really on the pages (evidence in the HTML), as short Hebrew phrases for "מה בנינו בפועל". */
const FEATURES: [string, RegExp][] = [
  ['טופס יצירת קשר', /<form[\s\S]{0,2500}?(type=["']?(email|tel)|name=["']?(phone|email|טלפון))/i],
  ['כפתור וואטסאפ', /wa\.me\/|api\.whatsapp\.com|web\.whatsapp\.com|whatsapp:\/\//i],
  ['מפה ומיקום', /google\.[a-z.]+\/maps|maps\.google|maps\.app\.goo|waze\.com|openstreetmap|mapbox/i],
  ['חנות אונליין ועגלת קניות', /woocommerce|shopify|add[-_]to[-_]cart|\/cart\b|\/checkout\b|סל הקניות|הוסף לסל|הוספה לסל/i],
  ['בלוג ומאמרים', /href=["'][^"']*\/(blog|articles|posts|news|מאמרים)\b/i],
  ['גלריית תמונות', /gallery|גלריה|lightbox|swiper|slick-slider/i],
  ['סרטונים', /<video\b|youtube\.com\/embed|youtu\.be|player\.vimeo/i],
  ['מספר שפות', /hreflang=|lang-switch|language-switch|\bEnglish\b[\s\S]{0,200}עברית|עברית[\s\S]{0,200}\bEnglish\b/i],
  ['אזור אישי והתחברות', /href=["'][^"']*\/(login|signin|sign-in|account|התחברות)\b/i],
  ['הזמנת תורים', /calendly|booking|הזמנת תור|קביעת תור|tabit|setmore/i],
  ['חיפוש באתר', /<input[^>]+type=["']search["']|role=["']search["']/i],
  ['תשלום מקוון ותרומות', /donat|תרומה|תרום|paypal|tranzila|cardcom|stripe|payplus|meshulam|icredit/i],
  ['הצהרת נגישות', /accessibility|הצהרת נגישות|נגישות/i],
  ['מדיניות פרטיות', /privacy|מדיניות פרטיות/i],
  ['נתונים מובנים לקידום (SEO)', /application\/ld\+json/i],
];

const CATEGORIES: [RegExp, string][] = [
  [/הנדס|בדק בית|קבלן|בנייה|אדריכל|שיפוצ/i, 'אתר לחברת הנדסה ובנייה'],
  [/עורכ[ית]? דין|משרד עו"ד|משפט/i, 'אתר למשרד עורכי דין'],
  [/אינדקס|מדריך|השוואת/i, 'אתר אינדקס'],
  [/נדל"?ן|דירות למכירה|דירות להשכרה|מכירת נכס|יזמ/i, 'אתר נדל"ן'],
  [/מסעד|קפה|בית קפה|קייטרינג|שף/i, 'אתר למסעדה'],
  [/קליניק|רופא|שיניים|טיפול|פיזיותרפ|רפואי/i, 'אתר לקליניקה'],
  [/עמותה|ארגון|התנדב|תרומה|סיוע|חסד/i, 'אתר לארגון'],
  [/חנות|מוצרים|קולקציה|משלוח/i, 'חנות אונליין'],
  [/סטודיו|עיצוב|צילום|אמן/i, 'אתר לסטודיו'],
];

/** The site's own words, read from its public pages (home plus up to four inner pages). Nothing is invented. */
export async function GET(req: NextRequest) {
  if (!(await studioUser())) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  let start: URL;
  try {
    start = parseTarget(req.nextUrl.searchParams.get('url') ?? '');
  } catch {
    return NextResponse.json({ error: 'bad_url' }, { status: 400 });
  }
  try {
    const home = await getHtml(start);
    if (!home) return NextResponse.json({ error: 'fetch_failed' }, { status: 502 });
    const links = internalLinks(home.html, home.url);
    const inner = (await Promise.all(links.map((u) => getHtml(u).catch(() => null)))).filter((x): x is { html: string; url: URL } => !!x);
    const all = [home.html, ...inner.map((p) => p.html)].join('\n');

    const rawTitle = meta(home.html, 'og:site_name') || meta(home.html, 'og:title') || decode(home.html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? '');
    const title = rawTitle.split(/\s[|–—-]\s/)[0]!.trim().slice(0, 80);
    const description = (meta(home.html, 'description') || meta(home.html, 'og:description')).slice(0, 400);
    const h1 = decode(home.html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1]?.replace(/<[^>]+>/g, ' ') ?? '').slice(0, 120);

    const features = FEATURES.filter(([, re]) => re.test(all)).map(([label]) => label);
    if (/<meta[^>]+name=["']viewport["']/i.test(home.html)) features.unshift('התאמה מלאה למובייל');
    const built = ['עיצוב ממשק', 'פיתוח אתר', ...features].filter((v, i, a) => a.indexOf(v) === i).slice(0, 10);

    const text = `${title} ${description} ${h1}`;
    const field = features.includes('חנות אונליין ועגלת קניות') ? 'חנות אונליין' : CATEGORIES.find(([re]) => re.test(text))?.[1] ?? 'אתר תדמית';

    const shown = features.filter((f) => !['הצהרת נגישות', 'מדיניות פרטיות', 'נתונים מובנים לקידום (SEO)', 'התאמה מלאה למובייל'].includes(f)).slice(0, 4);
    const summary = [(description || h1).replace(/\s*\.?$/, '.'), shown.length ? `באתר: ${shown.join(', ')}.` : ''].filter((s) => s && s !== '.').join(' ').slice(0, 800);

    return NextResponse.json({
      title,
      description,
      summary,
      field,
      built,
      scanned: 1 + inner.length,
      url: home.url.toString(),
    });
  } catch {
    return NextResponse.json({ error: 'fetch_failed' }, { status: 502 });
  }
}
