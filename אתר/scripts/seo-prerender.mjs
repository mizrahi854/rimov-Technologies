/**
 * Runs after the two builds (browser + server). Writes every public address as a real HTML file:
 *   - the page itself, rendered by the same React components the visitor gets (src/entry-server.tsx),
 *   - its own title, description, robots, canonical and share tags: title/description/robots come from the page's own
 *     usePageMeta call, so the file and the browser can never disagree,
 *   - JSON-LD (@graph) built from src/config/site.ts and src/data/*, never from facts written here,
 *   - sitemap.xml: exactly the pages that are indexable, with the day their content really changed.
 * "Under construction" pages are written too, with noindex, and stay out of the sitemap by themselves.
 */
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const { render, ORIGIN, CONTENT, CASE_STUDIES, PROJECTS, FAQ, SERVICES, SERVICE_LINK, STEPS, site } = await import(pathToFileURL(join(root, 'node_modules/.rimov-ssr/entry-server.js')).href)

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const abs = (p) => `${ORIGIN}${p}`

/* ───────── structured data: one organization, one website, both with a fixed @id ───────── */
const ORG = `${ORIGIN}/#organization`, SITE = `${ORIGIN}/#website`
const phone = '+972-' + site.phone.replace(/^0/, '')
const logo = { '@type': 'ImageObject', '@id': `${ORIGIN}/#logo`, url: abs('/brand/rimov-logo.png'), contentUrl: abs('/brand/rimov-logo.png'), width: 1200, height: 1200, caption: site.name }
const NAMES = ['רימוב', 'RIMOV Technologies', 'RIMOV', 'רימוב טכנולוגיה']
const israel = { '@type': 'Country', name: 'Israel' }
const organization = {
  '@type': 'Organization', '@id': ORG, name: site.nameHe, alternateName: NAMES, url: abs('/'), logo, image: { '@id': logo['@id'] },
  description: 'רימוב טכנולוגיות (RIMOV Technologies) היא סטודיו דיגיטלי ובית תוכנה ישראלי: בניית אתרים וחנויות אינטרנטיות, מערכות CRM ו-SaaS, אפליקציות, מערכות לקביעת תורים ואוטומציות בהתאמה אישית לעסקים.',
  disambiguatingDescription: 'רימוב הוא שם של חברת תוכנה ובניית אתרים בישראל, ולא תעתיק של המילה האנגלית remove. לא קשור לעסקים בשם Remove או רימון (Rimon), ל-Rimo Technologies, ל-RVM מערכות או למותג Rimowa.',
  telephone: phone,
  contactPoint: { '@type': 'ContactPoint', contactType: 'sales', telephone: phone, url: site.whatsapp, areaServed: 'IL', availableLanguage: ['he'] },
  sameAs: Object.values(site.social).filter(Boolean),
  areaServed: israel,
  knowsAbout: ['בניית אתרים', 'פיתוח אתרים', 'בניית חנויות אונליין', 'מערכות CRM', 'פיתוח אפליקציות', 'מערכות SaaS', 'אפיון חוויית משתמש UI/UX', 'מערכות קביעת תורים', 'פיתוח תוכנה', 'אוטומציות עסקיות'],
}
/** On inner pages: the same entity, only what is needed to recognise it. */
const orgShort = { '@type': 'Organization', '@id': ORG, name: site.nameHe, alternateName: NAMES, url: abs('/'), logo }
const website = { '@type': 'WebSite', '@id': SITE, url: abs('/'), name: site.nameHe, alternateName: NAMES, inLanguage: 'he-IL', publisher: { '@id': ORG } }
const faqPage = (path, items) => ({ '@type': 'FAQPage', '@id': `${abs(path)}#faq`, inLanguage: 'he-IL', mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })
const crumbs = (path, trail) => ({
  '@type': 'BreadcrumbList', '@id': `${abs(path)}#breadcrumb`,
  itemListElement: [['דף הבית', '/'], ...trail].map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(p) })),
})
const service = (path, name, description) => ({ '@type': 'Service', '@id': `${abs(path)}#service`, name, serviceType: name, description, url: abs(path), provider: { '@id': ORG }, areaServed: israel })
const graph = (path, head, { type = 'WebPage', full, trail, about, image, dates, extra = [] }) => [
  full ? organization : orgShort,
  website,
  {
    '@type': type, '@id': `${abs(path)}#webpage`, url: abs(path), name: head.title, description: head.description, inLanguage: 'he-IL', isPartOf: { '@id': SITE },
    ...(about && { [type === 'WebPage' && path !== '/' ? 'mainEntity' : 'about']: { '@id': about } }),
    ...(trail && { breadcrumb: { '@id': `${abs(path)}#breadcrumb` } }),
    primaryImageOfPage: { '@type': 'ImageObject', url: abs(image), width: 1200, height: 630 },
    ...dates,
  },
  ...(trail ? [crumbs(path, trail)] : []),
  ...extra,
]

/* ───────── pages ─────────
   `updated`: the day the content of the page last changed. Change it together with the page. */
const og = (path) => {
  const f = `/og/${path === '/' ? 'home' : path.slice(1).replace(/\//g, '-')}.jpg`
  return existsSync(join(root, 'public', f)) ? f : '/og/home.jpg'
}
const P = (path, module, updated, schema = () => ({})) => ({ path, module, updated, image: og(path), schema })
const pages = [
  P('/', 'src/sections/home/HomeRest.tsx', '2026-12-23', () => ({
    full: true, about: ORG,
    extra: [faqPage('/', FAQ), {
      '@type': 'OfferCatalog', '@id': `${ORIGIN}/#services`, name: `שירותי ${site.nameHe}`,
      itemListElement: SERVICES.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.title, description: s.text, ...(SERVICE_LINK[s.key] && { url: abs(SERVICE_LINK[s.key].to) }), provider: { '@id': ORG }, areaServed: israel } })),
    }],
  })),
  P('/systems', 'src/pages/Systems.tsx', '2026-12-19', (h) => ({ trail: [['מערכות', '/systems']], about: `${abs('/systems')}#service`, extra: [service('/systems', 'פיתוח מערכות ניהול ו-CRM', h.description)] })),
  ...['/websites', '/ecommerce', '/work'].map((p) => P(p, 'src/pages/UnderConstruction.tsx', '2026-12-19')),
  ...PROJECTS.map((w) => {
    const c = CASE_STUDIES.find((x) => x.slug === w.slug), path = `/work/${w.slug}`
    return P(path, 'src/pages/ProjectPage.tsx', c?.updated ?? '2026-12-22', (h) => ({
      trail: [[w.name, path]], about: `${abs(path)}#project`,
      extra: [{ '@type': 'CreativeWork', '@id': `${abs(path)}#project`, name: w.name, genre: c?.concept ? 'פרויקט קונספט' : w.kind, description: h.description, inLanguage: 'he-IL', url: abs(path), creator: { '@id': ORG }, ...(c?.screens[0] && { image: c.screens.filter((s) => !s.phone).map((s) => abs(`${s.base}.webp`)) }) }],
    }))
  }),
  ...CONTENT.map((c) => P(c.path, 'src/pages/ContentPage.tsx', c.updated, () => {
    const faq = c.faq.length ? [faqPage(c.path, c.faq)] : []
    if (c.kind === 'about') return { type: 'AboutPage', full: true, trail: [[c.name, c.path]], about: ORG, extra: faq }
    if (c.kind === 'service') return { trail: [[c.name, c.path]], about: `${abs(c.path)}#service`, extra: [service(c.path, c.name, c.description), ...faq] }
    const dates = { datePublished: c.published, dateModified: c.updated }
    return {
      trail: [['מדריכים', '/guides'], [c.name, c.path]], about: `${abs(c.path)}#article`, dates,
      extra: [{ '@type': 'Article', '@id': `${abs(c.path)}#article`, headline: c.h1, description: c.description, inLanguage: 'he-IL', ...dates, author: { '@id': ORG }, publisher: { '@id': ORG }, image: abs(og(c.path)), mainEntityOfPage: { '@id': `${abs(c.path)}#webpage` } }, ...faq],
    }
  })),
  P('/guides', 'src/pages/Guides.tsx', '2026-12-22', () => ({ type: 'CollectionPage', trail: [['מדריכים', '/guides']] })),
  P('/privacy', 'src/pages/Legal.tsx', '2026-12-16', () => ({ trail: [['מדיניות פרטיות', '/privacy']] })),
  P('/accessibility', 'src/pages/Legal.tsx', '2026-12-16', () => ({ trail: [['הצהרת נגישות', '/accessibility']] })),
]

/* ───────── files ───────── */
const template = await readFile(join(dist, 'index.html'), 'utf8')
const manifest = JSON.parse(await readFile(join(dist, '.vite/manifest.json'), 'utf8'))

/** The style sheets and scripts of a code-split page, so its HTML is styled before any script runs. */
function assets(module) {
  const css = new Set(), js = new Set(), seen = new Set()
  const walk = (k) => {
    const e = manifest[k]
    if (!e || seen.has(k)) return
    seen.add(k)
    e.imports?.forEach(walk)
    e.css?.forEach((f) => css.add(f))
    js.add(e.file)
  }
  if (module) { if (!manifest[module]) throw new Error(`seo-prerender: ${module} is not in the build`); walk(module) }
  const fresh = (f) => !template.includes(f)
  const styles = [...css].filter(fresh).map((f) => `<link rel="stylesheet" crossorigin href="/${f}">`)
  return { styles, scripts: [...js].filter(fresh).map((f) => `<link rel="modulepreload" crossorigin href="/${f}">`) }
}

function file({ path, title, description, noindex, robots = true, canonical = true, image = '/og/home.jpg', html = '', module, ld }) {
  let out = template
  const swap = (re, to, label) => {
    if (!re.test(out)) throw new Error(`seo-prerender: template has no ${label}`)
    out = out.replace(re, () => to)
  }
  const meta = (attr, key, value) => swap(new RegExp(`<meta ${attr}="${key}"[^>]*>`), `<meta ${attr}="${key}" content="${esc(value)}" />`, key)
  swap(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`, '<title>')
  meta('name', 'description', description)
  if (robots) meta('name', 'robots', noindex ? 'noindex' : 'index, follow, max-image-preview:large')
  else swap(/\s*<meta name="robots"[^>]*>/, '', 'robots')
  meta('property', 'og:title', title)
  meta('property', 'og:description', description)
  meta('property', 'og:image', abs(image))
  meta('property', 'og:image:alt', title)
  meta('name', 'twitter:title', title)
  meta('name', 'twitter:description', description)
  meta('name', 'twitter:image', abs(image))
  if (path?.startsWith('/guides/')) meta('property', 'og:type', 'article')
  if (canonical) { meta('property', 'og:url', abs(path)); swap(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${abs(path)}" />`, 'canonical') }
  else { swap(/\s*<meta property="og:url"[^>]*>/, '', 'og:url'); swap(/\s*<link rel="canonical"[^>]*>/, '', 'canonical') }
  // only the home page shows the sculpture: elsewhere the preload would be a wasted download
  if (path !== '/') swap(/\s*<link rel="preload" as="image"[^>]*>/, '', 'sculpture preload')
  // on the home page this is what is below the first screen: the app loads its code and styles by itself,
  // so they do not hold back the opening. The link is for visitors without JavaScript
  const own = assets(module), home = path === '/'
  const add = [...(home ? [] : [...own.styles, ...own.scripts]), ld && `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': ld }).replace(/</g, '\\u003c')}</script>`].filter(Boolean).join('\n    ')
  if (add) swap(/<\/head>/, `  ${add}\n  </head>`, '</head>')
  // data-raw marks this ready HTML (React's own has no such mark): index.html keeps what is below the opening out of the
  // layout while the opening is covered, so its fonts do not compete with the first screen
  const ready = home ? html.replace('<main ', '<main data-raw ') : html
  if (home && ready === html) throw new Error('seo-prerender: the home page has no <main>')
  swap(/<div id="root"><\/div>/, `<div id="root">${ready}</div>${home ? `\n    <noscript>${own.styles.join('')}</noscript>` : ''}`, 'root')
  return out
}
async function save(name, text) {
  const f = join(dist, name)
  await mkdir(dirname(f), { recursive: true })
  await writeFile(f, text)
}

const listed = []
const titles = new Map()
for (const p of pages) {
  const { html, head } = await render(p.path)
  const h1 = html.match(/<h1[\s>]/g)?.length ?? 0
  if (h1 !== 1) throw new Error(`${p.path}: ${h1} h1 elements in the HTML`)
  if (/data-pending/.test(html)) throw new Error(`${p.path}: a part of the page is missing from the HTML`)
  if (!head.noindex) {
    for (const t of [head.title, head.description]) {
      if (titles.has(t)) throw new Error(`${p.path} and ${titles.get(t)} share a title or description`)
      titles.set(t, p.path)
    }
    listed.push(p)
  }
  await save(p.path === '/' ? 'index.html' : `${p.path.slice(1)}/index.html`, file({ ...head, path: p.path, image: p.image, html, module: p.module, ld: head.noindex ? undefined : graph(p.path, head, { image: p.image, ...p.schema(head) }) }))
}

// unknown addresses: a real 404 with its own words, not a copy of the home page
const missing = await render('/404')
await save('404.html', file({ ...missing.head, noindex: true, canonical: false, html: missing.html, module: 'src/pages/NotFound.tsx' }))
// empty shells: the interactive demo (kept out of search) and projects published after this build (filled in the browser)
await save('_shell/demo.html', file({ title: 'מערכת דמו | RIMOV Technologies', description: 'מערכת דמו עם נתוני דוגמה.', noindex: true, canonical: false }))
await save('_shell/project.html', file({ title: 'פרויקט | רימוב טכנולוגיות', description: 'פרויקט של RIMOV Technologies.', robots: false, canonical: false }))

// changefreq and priority: Google ignores both, other engines may read them
const weight = (p) => (p === '/' ? '1.0' : /^\/(about|systems|services\/)/.test(p) ? '0.9' : /^\/(privacy|accessibility)/.test(p) ? '0.2' : '0.7')
await save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.map((p) => `  <url><loc>${abs(p.path)}</loc><lastmod>${p.updated}</lastmod><changefreq>${p.path === '/' ? 'weekly' : 'monthly'}</changefreq><priority>${weight(p.path)}</priority></url>`).join('\n')}\n</urlset>\n`)

/* ───────── llms-full.txt: the words of the site as plain text, from the same data as the pages ───────── */
const md = (b) => [
  `### ${b.h}`,
  ...(b.table ? [`| ${b.table.head.map((h) => h || ' ').join(' | ')} |\n|${b.table.head.map(() => '---').join('|')}|\n${b.table.rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}`] : []),
  ...(b.list ? [b.list.map((t) => `- ${t}`).join('\n')] : []),
  ...(b.steps ? [b.steps.map((s, i) => `${i + 1}. ${s.t}: ${s.d}`).join('\n')] : []),
  ...(b.p ?? []),
]
const qa = (items) => items.flatMap((f) => [`**${f.q}**`, f.a])
await save('llms-full.txt', [
  (await readFile(join(root, 'public/llms.txt'), 'utf8')).trim(),
  '# התוכן המלא של האתר',
  '## השירותים', ...SERVICES.map((s) => `- ${s.title}: ${s.text}`),
  '## תהליך העבודה', STEPS.map((s, i) => `${i + 1}. ${s.title}: ${s.text}`).join('\n'),
  '## שאלות נפוצות', ...qa(FAQ),
  ...CONTENT.flatMap((c) => [`## ${c.h1}`, `כתובת: ${abs(c.path)} · עודכן: ${c.updated}`, c.lead, ...c.sections.flatMap(md), ...(c.faq.length ? ['### שאלות נפוצות', ...qa(c.faq)] : [])]),
  '## פרויקטים',
  ...PROJECTS.flatMap((w) => { const c = CASE_STUDIES.find((x) => x.slug === w.slug); return [`### ${w.name} (${c?.concept ? 'פרויקט קונספט, לא לקוח' : w.kind})`, `כתובת: ${abs(`/work/${w.slug}`)}`, ...(c ? [c.lead, ...c.about, ...c.made] : [w.blurb])] }),
].join('\n\n') + '\n')
// a page that is published but missing from the short list would stay unknown to whoever reads only that file
const short = await readFile(join(root, 'public/llms.txt'), 'utf8')
for (const c of CONTENT) if (!short.includes(abs(c.path))) throw new Error(`public/llms.txt does not list ${c.path}`)

await rm(join(dist, '.vite'), { recursive: true, force: true })
console.log(`seo-prerender: ${pages.length} pages, ${listed.length} in the sitemap`)
