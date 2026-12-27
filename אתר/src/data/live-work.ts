import { useEffect, useState } from 'react'
import { WORK, type WorkItem } from './home'
import { PROJECTS, WORK_SLOTS } from './projects'
import { caseOf, slugOf, type CaseStudy } from './case-studies'
import snapshot from './work-snapshot.json'
import type { AdminCopy } from './live-copy'

/**
 * Projects come from the admin (ניהול האתר → פרויקטים) through /app/api/site/work: name, description, type, year,
 * order and images. The built-in data below is only the fallback when the admin can't be reached, and the source of
 * the photos already in the site for the projects that have them.
 */
export type LiveProject = {
  id: string; featured: boolean; name: string; blurb: string; kind: string; year: string; url: string
  built: string[]; shots: string[]; images: string[]
  /** a system of RIMOV's own that anyone can open and try */
  demo?: boolean
  lead?: string; about?: string; cards?: string[]; gallery?: { src: string; caption: string }[]
}

/** RIMOV's own demo systems, kept here and not in the admin. One with the same name in the admin wins over it. */
const HOUSE: LiveProject[] = [{
  id: 'velora', featured: false, name: 'Velora Group', kind: 'מערכת CRM וניהול עסקי', year: '2026', url: '/demo/velora', demo: true,
  blurb: 'מערכת ניהול לחברת ייעוץ: לקוחות, עסקאות, יומן, הודעות והצעות מחיר במקום אחד.',
  built: ['אפיון המערכת', 'עיצוב ממשק', '16 מסכים', 'גרסה מלאה לטלפון', 'מצב כהה', 'תנועה ומעברים'],
  shots: [], images: [],
  gallery: [
    { src: '/media/projects/velora-g1.webp', caption: 'כרטיס לקוח עם כל מה שקרה איתו' },
    { src: '/media/projects/velora-g2.webp', caption: 'הודעות ושיחות במקום אחד' },
    { src: '/media/projects/velora-g3.webp', caption: 'מעקב אוטומטי אחרי הצעת מחיר' },
    { src: '/media/projects/velora-g4.webp', caption: 'הצעת מחיר ומצב האישור שלה' },
  ],
}]
export const withHouse = (l: LiveProject[]) => [...l, ...HOUSE.filter((h) => !l.some((p) => same(p.name, h.name)))]

const TINTS = ['rgba(255, 196, 120, .5)', 'rgba(120, 190, 255, .5)', 'rgba(255, 140, 70, .42)']
const same = (a: string, b: string) => a.replace(/\s+/g, '').toLowerCase() === b.replace(/\s+/g, '').toLowerCase()
const firstSentence = (s: string) => (s.match(/^.*?[.!?](\s|$)/)?.[0] ?? s).trim()
const abs = (u: string) => (!u ? '' : /^(https?:\/)?\//.test(u) ? u : `https://${u}`)
/** Back to front (left, right, centre) from up to three images; '' = an empty sheet. */
const three = (s: string[]): [string, string, string] => [s[1] ?? s[0] ?? '', s[2] ?? s[0] ?? '', s[0] ?? '']

/**
 * The published projects as they were when the site was built (scripts/work-snapshot.mjs). Pages are written into the
 * HTML from it and start from it in the browser, so a project page never depends on the admin's API to exist: a search
 * engine that could not reach the API used to get "page not found" + noindex here.
 */
const SNAPSHOT = snapshot.projects as LiveProject[]
/** False while the live answer says the same as what is already on the screen. */
const changed = (l: LiveProject[] | null): l is LiveProject[] => !!l && JSON.stringify(l) !== JSON.stringify(SNAPSHOT)

type Admin = { projects?: LiveProject[]; copy?: AdminCopy }
let cache: Promise<Admin | null> | null = null
/** One request for everything the admin publishes: projects here, texts in live-copy.ts. */
export function loadAdmin() {
  cache ??= fetch('/app/api/site/work').then((r) => (r.ok ? (r.json() as Promise<Admin>) : null)).catch(() => null)
  return cache
}
const load = () => loadAdmin().then((d) => (Array.isArray(d?.projects) ? d.projects : null))

/** The admin's published projects, or null while loading / when unreachable. */
export function useLiveProjects(): LiveProject[] | null {
  const [list, setList] = useState<LiveProject[] | null>(null)
  useEffect(() => {
    let on = true
    load().then((l) => on && setList(l))
    return () => { on = false }
  }, [])
  return list
}

/**
 * The admin uploads full-size PNGs (over 1 MB each). On Vercel they go through its image optimizer (see "images" in
 * the root vercel.json), which serves AVIF/WebP at the size the folder needs. Locally vite.config.ts passes the same
 * addresses to the live site, so what is seen here weighs what it will weigh there.
 */
const OPTIMIZE = !!import.meta.env
const REMOTE = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/site-media\//
export function photo(src: string): { src: string; srcSet?: string; fallback?: string } {
  if (!OPTIMIZE || !REMOTE.test(src)) return { src }
  const at = (w: number) => `/_vercel/image?url=${encodeURIComponent(src)}&w=${w}&q=78`
  return { src: at(960), srcSet: [480, 640, 960, 1280].map((w) => `${at(w)} ${w}w`).join(', '), fallback: src }
}

/** Home page projects: from the build's snapshot at once, then the admin's if something changed since. */
export function useHomeWork(): WorkItem[] | undefined {
  const [work, setWork] = useState<WorkItem[]>(() => homeWork(SNAPSHOT))
  useEffect(() => {
    let on = true
    load().then((l) => { if (on && changed(l)) setWork(homeWork(l)) })
    return () => { on = false }
  }, [])
  return work
}

/**
 * Home page: what the admin has, in the admin's order: the projects marked "בדף הבית" first, then the other published
 * projects that have images, three at most. The built-in work only shows when the admin is unreachable or has nothing.
 */
export function homeWork(live: LiveProject[] | null): WorkItem[] {
  if (!live?.length) return WORK
  // the starred ones, filled up to three by the admin's order. A new project joins at the end of that order,
  // so it shows only on /work until the owner stars it.
  const picked = [...live.filter((p) => p.featured), ...live.filter((p) => !p.featured)].slice(0, 3)
  return picked.map((w, i) => {
    const known = WORK.find((k) => same(k.name, w.name))
    // every project opens its own page on this site, never the client's domain
    const href = known?.href.startsWith('/demo') ? known.href : `/work/${slugOf(w)}`
    return {
      id: known?.id ?? w.id,
      name: w.name,
      blurb: firstSentence(w.blurb),
      kind: w.kind,
      year: w.year || undefined,
      shots: w.shots.length ? three(w.shots) : w.images.length ? three(w.images) : known ? known.shots : three([]),
      shotsAlt: `מסכים מתוך ${w.name}`,
      href,
      wide: w.shots.length > 0,
      tint: known?.tint ?? TINTS[i % TINTS.length],
    }
  })
}

/** The /work page entry for one project: admin text, and the site's own photos when it has them. */
export type WorkPageProject = {
  id: string; name: string; type: string; url: string; summary: string; scope: string[]
  local?: { main: { image: string; viewLabel: string }; alt?: { image: string; viewLabel: string }; mobile: string }
  images: string[]
}

export function workPage(live: LiveProject[] | null): WorkPageProject[] {
  const builtIn = Object.values(PROJECTS)
  const localOf = (id: string) => {
    const p = PROJECTS[id]
    const s = WORK_SLOTS.filter((x) => x.projectId === id)
    return p && s[0] ? { main: s[0], alt: s[1], mobile: p.mobile } : undefined
  }
  if (!live?.length) return builtIn.map((p) => ({ id: p.id, name: p.name, type: p.type, url: p.url, summary: p.summary, scope: p.scope, local: localOf(p.id), images: [] }))
  return live.map((w) => {
    const known = builtIn.find((k) => same(k.name, w.name))
    return {
      id: known?.id ?? w.id,
      name: w.name,
      type: w.kind,
      url: abs(w.url),
      summary: w.blurb,
      scope: w.built.length ? w.built : known?.scope ?? [],
      local: known ? localOf(known.id) : undefined,
      images: [...w.shots, ...w.images],
    }
  })
}

/** One project page: the admin's text and images, with the longer explanation and site screens when there are any. */
export type ProjectPage = {
  slug: string; name: string; kind: string; year: string; url: string; lead: string; concept: boolean; demo: boolean
  built: string[]; about: string[]; made: string[]; photos: string[]; cards: string[]; gallery: { src: string; caption: string }[]; screens: CaseStudy['screens']; plates: [string, string, string]
}

function projectPages(live: LiveProject[] | null): ProjectPage[] {
  const list: LiveProject[] = live?.length ? live : Object.values(PROJECTS).map((p) => (
    { id: p.id, featured: false, name: p.name, blurb: p.summary, kind: p.type, year: '', url: p.url, built: p.scope, shots: [], images: [] }))
  return withHouse(list).map((p) => {
    const c = caseOf(p.name)
    return {
      slug: slugOf(p), name: p.name, kind: p.kind || c?.kind || '', year: p.year, url: abs(p.url),
      lead: p.lead || (c?.lead ?? firstSentence(p.blurb)), concept: c?.concept ?? /קונספט/.test(p.blurb), demo: !!p.demo,
      built: p.built,
      // text written in the admin replaces the whole explanation
      about: p.about ? p.about.split('\n').map((t) => t.trim()).filter(Boolean) : c?.about ?? (p.blurb ? [p.blurb] : []), made: p.about ? [] : c?.made ?? [],
      cards: p.cards ?? [], gallery: p.gallery ?? [],
      photos: [...new Set([...p.shots, ...p.images])], screens: c?.screens ?? [], plates: c?.plates ?? ['#ff7a35', '#dcdde3', '#1b1b1f'],
    }
  })
}

/**
 * The project pages: the build's snapshot at once, then the admin's list if it changed. `sure` = the admin has answered,
 * so an address that is still missing really does not exist (it may have been published after the last build).
 */
export function useProjectPages(): { list: ProjectPage[]; sure: boolean } {
  const [state, setState] = useState(() => ({ list: projectPages(SNAPSHOT), sure: false }))
  useEffect(() => {
    let on = true
    load().then((l) => { if (on) setState((s) => ({ list: changed(l) ? projectPages(l) : s.list, sure: true })) })
    return () => { on = false }
  }, [])
  return state
}

/** The same project as a folder (home page and /work). Without mockups it shows the captured screens. */
export function folderOf(p: ProjectPage, i: number): WorkItem {
  const wide = p.photos.length > 0
  const shots = wide ? p.photos : p.screens.filter((s) => !s.phone).map((s) => `${s.base}-sm.webp`)
  return { id: p.slug, name: p.name, blurb: p.lead, kind: p.kind, year: p.year || undefined, concept: p.concept, shots: three(shots), shotsAlt: `מסכים מתוך ${p.name}`, href: `/work/${p.slug}`, wide, tint: TINTS[i % TINTS.length] }
}
