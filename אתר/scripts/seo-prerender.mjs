/**
 * SEO + GEO step, runs after `vite build`.
 *
 * The site is a client-rendered SPA, so the HTML a crawler (or an AI engine that does not run JavaScript) receives
 * is an empty <div id="root">. This script gives every indexable route its own HTML file with:
 *   - a unique <title>, description, canonical and og:* tags,
 *   - JSON-LD (Organization / ProfessionalService, WebSite, BreadcrumbList, FAQPage on the home page),
 *   - the page's real copy inside <noscript>, taken from the same data files the React pages use,
 *   - an up-to-date sitemap.xml.
 *
 * The home page replaces dist/index.html; every other route is written to dist/_seo/<name>.html and vercel.json
 * rewrites the route to it. Nothing here invents facts: only values that already exist in src/config/site.ts and
 * src/data/*.ts are used (no address, business number or e-mail is published because none is confirmed).
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const ORIGIN = 'https://rimov-technologies.com'

const { SERVICES, STEPS, PLANS, PROJECT_TYPES, FAQ } = await import(new URL('../src/data/home.ts', import.meta.url))
const { PROJECTS } = await import(new URL('../src/data/projects.ts', import.meta.url))
const { CASE_STUDIES } = await import(new URL('../src/data/case-studies.ts', import.meta.url))
const { site } = await import(new URL('../src/config/site.ts', import.meta.url).href).catch(() => ({ site: { phone: '050-512-0820' } }))

const PHONE_LOCAL = site.phone || '050-512-0820'
const PHONE_INTL = '+972-' + PHONE_LOCAL.replace(/^0/, '').replace(/-/, '-')

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`

/* ───────── shared structured data ───────── */
const orgId = `${ORIGIN}/#organization`
const organization = {
  '@type': ['Organization', 'ProfessionalService'],
  '@id': orgId,
  name: 'RIMOV Technologies',
  alternateName: ['רימוב', 'רימוב טכנולוגיות', 'RIMOV'],
  url: `${ORIGIN}/`,
  image: `${ORIGIN}/og-image.png`,
  description:
    'RIMOV Technologies (רימוב טכנולוגיות) היא סטודיו דיגיטלי ובית תוכנה: עיצוב ופיתוח אתרים, חנויות אונליין, מערכות CRM ואוטומציות בהתאמה אישית לעסקים.',
  telephone: PHONE_INTL,
  areaServed: { '@type': 'Country', name: 'Israel' },
  availableLanguage: ['he'],
  knowsAbout: ['עיצוב אתרים', 'פיתוח אתרים', 'חנויות אונליין', 'מערכות CRM', 'אוטומציות', 'אפליקציות ווב', 'UX/UI'],
  hasOfferCatalog: {
    '@type': 'OfferCatalog',
    name: 'שירותי RIMOV Technologies',
    itemListElement: SERVICES.map((s) => ({
      '@type': 'Offer',
      itemOffered: { '@type': 'Service', name: s.title, description: s.text, provider: { '@id': orgId } },
    })),
  },
}
const website = {
  '@type': 'WebSite',
  '@id': `${ORIGIN}/#website`,
  url: `${ORIGIN}/`,
  name: 'RIMOV Technologies',
  alternateName: ['רימוב', 'רימוב טכנולוגיות'],
  inLanguage: 'he-IL',
  publisher: { '@id': orgId },
}
const faqPage = {
  '@type': 'FAQPage',
  mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
}
const crumbs = (name, path) => ({
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'RIMOV Technologies', item: `${ORIGIN}/` },
    { '@type': 'ListItem', position: 2, name, item: `${ORIGIN}${path}` },
  ],
})

/* ───────── page copy (mirrors the React pages; honest, no invented figures) ───────── */
const contactBlock = `<h2>יצירת קשר</h2><p>אפשר להשאיר פרטים בטופס בתחתית האתר או להתקשר: <a href="tel:${PHONE_INTL.replace(/-/g, '')}">${esc(PHONE_LOCAL)}</a>.</p>`
const nav = `<nav aria-label="ראשי"><a href="/">דף הבית</a> · <a href="/websites">אתרים</a> · <a href="/ecommerce">חנויות אונליין</a> · <a href="/systems">מערכות CRM</a> · <a href="/work">עבודות</a> · <a href="/privacy">מדיניות פרטיות</a> · <a href="/accessibility">הצהרת נגישות</a></nav>`
const projectsHtml = list(
  [PROJECTS.malachim, PROJECTS.tkhelet].map(
    (p) => `<a href="${esc(p.url)}" rel="noopener">${esc(p.name)}</a> – ${esc(p.type)}. ${esc(p.summary)}`,
  ),
)

const pages = [
  {
    path: '/',
    file: null, // replaces dist/index.html
    name: 'דף הבית',
    title: 'RIMOV Technologies | רימוב – סטודיו דיגיטלי לאתרים ומערכות בהתאמה אישית',
    description:
      'רימוב (RIMOV Technologies) – סטודיו דיגיטלי ובית תוכנה: עיצוב ופיתוח אתרים, חנויות אונליין, מערכות CRM ואוטומציות בהתאמה אישית לעסק.',
    schema: [organization, website, faqPage],
    body: () => `
<h1>רימוב (RIMOV Technologies): טכנולוגיה שנבנית סביב העסק שלכם</h1>
<p>RIMOV Technologies, בעברית רימוב טכנולוגיות, היא סטודיו דיגיטלי ובית תוכנה ישראלי. אנחנו מעצבים ומפתחים אתרי אינטרנט, חנויות אונליין, מערכות CRM ומערכות ניהול, אפליקציות ואוטומציות בהתאמה אישית, משלב הרעיון ועד לפרטים הקטנים ביותר.</p>
<h2>שירותים</h2>
${SERVICES.map((s) => `<h3>${esc(s.title)}</h3><p>${esc(s.text)}</p>${list(s.areas.map(esc))}`).join('')}
<h2>עבודות נבחרות</h2>
${projectsHtml}
<p>בנוסף, בנינו מערכת דמו למשרד הנהלת חשבונות (לקוחות, משימות, מסמכים ויומן) עם נתוני דוגמה, כפרויקט קונספט.</p>
<h2>תהליך העבודה</h2>
<ol>${STEPS.map((s) => `<li><strong>${esc(s.title)}</strong>: ${esc(s.text)}</li>`).join('')}</ol>
<h2>מסלולי עבודה: הפרויקט שלכם. הדרך שלכם.</h2>
${PLANS.map((p) => `<h3>RIMOV ${esc(p.name)}: ${esc(p.model)}</h3><p>${esc(p.text)}</p>${PROJECT_TYPES.map((t) => `<h4>${esc(t.label)}</h4>${list(p.includes[t.key].map(esc))}`).join('')}${p.note ? `<p>${esc(p.note)}</p>` : ''}`).join('')}
<h2>שאלות נפוצות</h2>
${FAQ.map((f) => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('')}
${contactBlock}
${nav}`,
  },
  {
    path: '/websites',
    file: 'websites',
    name: 'אתרי תדמית ודפי נחיתה',
    title: 'אתרי תדמית ודפי נחיתה | רימוב – RIMOV Technologies',
    description:
      'עיצוב ופיתוח אתרי תדמית, דפי נחיתה ואתרי שירותים מותאמים לכל מסך, עם מבנה שמוביל לפנייה. רימוב – RIMOV Technologies.',
    schema: [organization, crumbs('אתרי תדמית ודפי נחיתה', '/websites')],
    body: () => `
<h1>אתר שמציג את העסק שלכם כמו שמגיע לו</h1>
<p>אתרי תדמית, דפי נחיתה ואתרי שירותים שמעוצבים סביב המותג שלכם ובנויים כדי שלקוחות יבינו מהר מה אתם מציעים ויפנו אליכם. כל אתר מותאם לנייד, לטאבלט ולמחשב.</p>
<h2>אתרים שבנינו</h2>
${projectsHtml}
${contactBlock}
${nav}`,
  },
  {
    path: '/ecommerce',
    file: 'ecommerce',
    name: 'חנויות אונליין',
    title: 'חנויות אונליין | רימוב – RIMOV Technologies',
    description:
      'עיצוב ופיתוח חנויות אונליין: קטלוג מסודר, עמודי מוצר, סל וקופה קצרים, ניהול הזמנות וחוויית קנייה מותאמת לנייד.',
    schema: [organization, crumbs('חנויות אונליין', '/ecommerce')],
    body: () => `
<h1>חנות שמחברת בין חוויית קנייה למכירה פשוטה</h1>
<p>${esc(SERVICES.find((s) => s.key === 'store').text)} עיצוב ופיתוח של קטלוג מסודר, עמודי מוצר, סל וקופה קצרים, ניהול הזמנות וחוויית קנייה מותאמת לנייד.</p>
${contactBlock}
${nav}`,
  },
  {
    path: '/systems',
    file: 'systems',
    name: 'מערכות CRM ומערכות ניהול',
    title: 'מערכות CRM ומערכות ניהול לאתרים | רימוב – RIMOV Technologies',
    description:
      'מערכות CRM, מערכות ניהול לאתרים וכלי תפעול שנבנים לפי הדרך שבה אתם עובדים. דמו חי עם נתוני דוגמה והסבר על מה נכנס למערכת.',
    schema: [organization, crumbs('מערכות CRM ומערכות ניהול', '/systems')],
    body: () => `
<h1>מערכת אחת לכל העסק</h1>
<p>${esc(SERVICES.find((s) => s.key === 'crm').text)}</p>
<p>מערכות CRM (לידים, תיקי לקוח, משימות ומעקב אחרי הצעות) ומערכות ניהול לאתרים, שבהן בעל האתר מעדכן פרויקטים, שירותים, גלריות ותוכן בעצמו. אפשר לראות דמו חי עם נתוני דוגמה ב-<a href="/demo">rimov-technologies.com/demo</a>.</p>
${contactBlock}
${nav}`,
  },
  {
    path: '/work',
    file: 'work',
    name: 'עבודות',
    title: 'עבודות | רימוב – RIMOV Technologies',
    description:
      'פרויקטים שבנינו: מלאכים בדרכים – אתר לארגון סיוע בדרכים, ותכלת הנדסה – אתר לחברת בדק בית והנדסה.',
    schema: [organization, crumbs('עבודות', '/work')],
    body: () => `
<h1>עבודות</h1>
${projectsHtml}
${contactBlock}
${nav}`,
  },
  {
    path: '/privacy',
    file: 'privacy',
    name: 'מדיניות פרטיות',
    title: 'מדיניות פרטיות | רימוב – RIMOV Technologies',
    description: 'איזה מידע אתר RIMOV Technologies אוסף, למה, היכן הוא נשמר ואיך אפשר לפנות אלינו בנושא.',
    schema: [crumbs('מדיניות פרטיות', '/privacy')],
    body: () => `<h1>מדיניות פרטיות</h1><p>איזה מידע אתר RIMOV Technologies אוסף, למה, היכן הוא נשמר ואיך אפשר לפנות אלינו בנושא.</p>${nav}`,
  },
  {
    path: '/accessibility',
    file: 'accessibility',
    name: 'הצהרת נגישות',
    title: 'הצהרת נגישות | רימוב – RIMOV Technologies',
    description: 'מה עשינו כדי שאתר RIMOV Technologies יהיה נגיש, מה עוד לא מושלם, ואיך לפנות אלינו בנושא נגישות.',
    schema: [crumbs('הצהרת נגישות', '/accessibility')],
    body: () => `<h1>הצהרת נגישות</h1><p>מה עשינו כדי שאתר RIMOV Technologies יהיה נגיש, מה עוד לא מושלם, ואיך לפנות אלינו בנושא נגישות.</p>${nav}`,
  },
]

/* one file per project page; projects added later in the admin are served by the app itself (vercel.json: /work/:slug) */
const projectPages = CASE_STUDIES.filter((c) => ['yoska-klain', 'eshkar'].includes(c.slug)).map((c) => ({
  path: `/work/${c.slug}`,
  file: `work-${c.slug}`,
  name: c.name,
  title: `${c.name}: ${c.kind} | RIMOV Technologies`,
  description: c.lead,
  schema: [organization, crumbs(c.name, `/work/${c.slug}`)],
  body: () => `<h1>${esc(c.name)}</h1><p>${esc(c.lead)}</p><h2>על הפרויקט</h2>${c.about.map((t) => `<p>${esc(t)}</p>`).join('')}<h2>מה בנינו</h2>${c.made.map((t) => `<p>${esc(t)}</p>`).join('')}${contactBlock}${nav}`,
}))
pages.push(...projectPages)

/* ───────── apply to the built template ───────── */
const template = await readFile(join(dist, 'index.html'), 'utf8')

function render(p) {
  const url = `${ORIGIN}${p.path}`
  let html = template
  const swap = (re, to, label) => {
    if (!re.test(html)) throw new Error(`seo-prerender: template has no ${label}`)
    html = html.replace(re, to)
  }
  swap(/<title>[\s\S]*?<\/title>/, `<title>${esc(p.title)}</title>`, '<title>')
  swap(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(p.description)}" />`, 'meta description')
  swap(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(p.title)}" />`, 'og:title')
  swap(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(p.description)}" />`, 'og:description')
  swap(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`, 'og:url')
  swap(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`, 'canonical')
  const ld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': p.schema }).replace(/</g, '\\u003c')}</script>`
  swap(/<\/head>/, `${ld}\n  </head>`, '</head>')
  swap(/<noscript>[\s\S]*?<\/noscript>/, `<noscript><main dir="rtl" lang="he" style="max-width:760px;margin:0 auto;padding:24px;font-family:sans-serif;line-height:1.6">${p.body()}</main></noscript>`, '<noscript>')
  return html
}

for (const p of pages) {
  const out = p.file ? join(dist, '_seo', `${p.file}.html`) : join(dist, 'index.html')
  await mkdir(dirname(out), { recursive: true })
  await writeFile(out, render(p))
}

/* sitemap.xml with the build date */
const day = new Date().toISOString().slice(0, 10)
await writeFile(
  join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages
    .filter((p) => !['/websites', '/ecommerce', '/work'].includes(p.path)) // under construction: not offered to search engines
    .map((p) => `  <url><loc>${ORIGIN}${p.path}</loc><lastmod>${day}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`,
)

console.log(`seo-prerender: ${pages.length} pages, sitemap ${day}`)
