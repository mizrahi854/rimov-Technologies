import { useEffect, useSyncExternalStore } from 'react'
import { FAQ, SERVICES, STEPS } from './home'
import { CARE, MODELS, MODELS_HEAD, PACKAGES_FINE, PACKAGES_HEAD, PROJECT_TYPES, TIERS, type ProjectType, type Tier, type TierText } from './packages'
import { applyContact } from '../config/site'
import { loadAdmin } from './live-work'
import snapshot from './work-snapshot.json'

/**
 * Texts edited in ניהול האתר → עמודים / טפסים (home page, plans, FAQ, contact form). They arrive with the projects from
 * /app/api/site/work and are saved into the build like them. Every empty or missing field keeps the text written here,
 * so the site never depends on the admin being reachable.
 */
type Rec = Record<string, unknown>
export type AdminCopy = { home?: Rec; plans?: Rec; faq?: Rec; form?: Rec; contact?: Rec; reviews?: Rec; work?: Rec }

const rec = (v: unknown): Rec => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Rec) : {})
const str = (v: unknown, d: string) => (typeof v === 'string' && v.trim() ? v.trim() : d)
const list = (v: unknown, d: string[]) => {
  const l = Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string').map((x) => x.trim()).filter(Boolean))] : []
  return l.length ? l : d
}

/** where a review was written, as shown on its card */
const SOURCE: Record<string, string> = { google: 'Google', b144: 'בזק B144', direct: 'נכתב באתר שלנו' }

function build(raw: AdminCopy) {
  const home = rec(raw.home), hero = rec(home.hero), sv = rec(home.services), st = rec(home.steps)
  const plans = rec(raw.plans), ph = rec(plans.tiersHead), mh = rec(plans.modelsHead), care = rec(plans.care)
  const faq = rec(raw.faq), fh = rec(faq.head)
  const form = rec(raw.form), h = rec(form.head), f = rec(form.fields)
  const qa = (Array.isArray(faq.items) ? faq.items : []).map(rec).map((x) => ({ q: str(x.q, ''), a: str(x.a, '') })).filter((x) => x.q && x.a)
  const rv = rec(raw.reviews)
  const listOf = (v: unknown) => (Array.isArray(v) ? v : []).map(rec).flatMap((r) => {
    const name = str(r.name, ''), text = str(r.text, '')
    return name && text ? [{ name, text, url: '', stars: Number(r.stars) || 0, when: str(r.when, ''), google: r.from === 'google', source: SOURCE[str(r.source, r.from === 'google' ? 'google' : '')] ?? str(r.sourceLabel, '') }] : []
  })
  const work = rec(raw.work)
  return {
    /** the pictures picked for the header of /work; '' = taken from the projects */
    workPile: [str(work.image1, ''), str(work.image2, ''), str(work.image3, '')],
    /** kept here so a change of contact details redraws the site */
    contact: JSON.stringify(rec(raw.contact)),
    /** the reviews the owner picked; empty = the site falls back to what Google itself returns */
    reviews: { list: listOf(rv.list), rating: Number(rv.rating) || null, total: Number(rv.total) || 0 },
    hero: {
      line1: str(hero.line1, 'טכנולוגיה שנבנית'), line2: str(hero.line2, 'סביב העסק שלכם.'),
      sub: str(hero.sub, 'אתרי אינטרנט, מערכות ניהול ופתרונות דיגיטליים בהתאמה אישית. משלב הרעיון ועד לפרטים הקטנים ביותר.'),
      cta: str(hero.cta, 'בואו נבנה משהו גדול'),
    },
    services: SERVICES.map((s) => { const x = rec(sv[s.key]); return { ...s, title: str(x.title, s.title), text: str(x.text, s.text), areas: list(x.areas, s.areas) } }),
    steps: STEPS.map((s) => { const x = rec(st[s.key]); return { ...s, title: str(x.title, s.title), text: str(x.text, s.text) } }),
    packagesHead: { title: str(ph.title, PACKAGES_HEAD.title), strong: str(ph.strong, PACKAGES_HEAD.strong), text: str(ph.text, PACKAGES_HEAD.text) },
    packagesFine: str(plans.fine, PACKAGES_FINE),
    tiers: TIERS.map((tier): Tier => {
      const x = rec(plans[tier.key]), name = str(x.name, tier.name)
      const of = (type: ProjectType): TierText => {
        const d = tier[type], at = (f: string) => x[`${type}${f}`]
        return {
          title: str(at('Title'), d.title), text: str(at('Text'), d.text), cta: str(at('Cta'), d.cta), items: list(x[type], d.items),
          // a note may be emptied on purpose
          note: typeof at('Note') === 'string' ? (at('Note') as string).trim() : d.note,
        }
      }
      return { key: tier.key, name, ...(Object.fromEntries(PROJECT_TYPES.map((t) => [t.key, of(t.key)])) as Record<ProjectType, TierText>) }
    }),
    modelsHead: { title: str(mh.title, MODELS_HEAD.title), strong: str(mh.strong, MODELS_HEAD.strong), text: str(mh.text, MODELS_HEAD.text) },
    models: MODELS.map((m, i) => { const x = rec(plans[`model${i + 1}`]); return { title: str(x.title, m.title), text: str(x.text, m.text) } }),
    care: {
      title: str(care.title, CARE.title), strong: str(care.strong, CARE.strong), text: str(care.text, CARE.text),
      note: str(care.note, CARE.note), cta: str(care.cta, CARE.cta), keep: list(care.keep, CARE.keep), grow: list(care.grow, CARE.grow),
    },
    faqLead: str(fh.lead, 'לא מצאתם כאן תשובה? כתבו לנו בטופס שבתחתית העמוד ונחזור אליכם.'),
    faq: qa.length ? qa : FAQ,
    form: {
      line1: str(h.line1, 'הפרויקט הבא שלכם'), line2: str(h.line2, 'מתחיל כאן.'),
      title: str(h.title, 'יש לכם רעיון או אתגר?'),
      text: str(h.text, 'ספרו לנו על העסק, הרעיון או האתגר שאתם רוצים לפתור. נבין יחד איך אפשר להפוך אותו לפתרון דיגיטלי שמתאים לכם.'),
      name: str(f.name, 'שם'), phone: str(f.phone, 'טלפון'), what: str(f.what, 'על מה תרצו לדבר? (לא חובה)'),
      askEmail: f.askEmail === true, email: str(f.email, 'מייל (לא חובה)'),
      success: str(f.success, 'הפנייה התקבלה. נחזור אליכם בהקדם.'),
    },
  }
}

export type Copy = ReturnType<typeof build>
const SNAP = ((snapshot as { copy?: AdminCopy }).copy ?? {}) as AdminCopy
/** What the pages are written with at build time. */
export const COPY = build(SNAP)

let now: Copy = COPY
const subs = new Set<() => void>()
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
let asked = false
function refresh() {
  if (asked) return
  asked = true
  void loadAdmin().then((d) => {
    const next = d?.copy ? build(d.copy) : null
    if (!next || JSON.stringify(next) === JSON.stringify(now)) return
    applyContact(d!.copy!.contact)
    now = next
    subs.forEach((f) => f())
  })
}

/** The texts: the build's at once, then the admin's if something was published since. */
export function useCopy(): Copy {
  useEffect(refresh, [])
  return useSyncExternalStore(subscribe, () => now, () => COPY)
}
