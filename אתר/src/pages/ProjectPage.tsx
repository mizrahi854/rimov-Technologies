import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useParams } from 'react-router-dom'
import { usePageMeta } from '../lib/meta'
import { gsap, ScrollTrigger } from '../lib/gsap'
import { isTouch, scrub } from '../lib/film'
import { useGsap } from '../lib/useGsap'
import { TLink } from '../components/Transition'
import { ArrowLeft, External } from '../components/Icons'
import { quad, Stage } from '../sections/sys3/kit'
import { photo, useProjectPages, type ProjectPage as Page } from '../data/live-work'
import type { Screen } from '../data/case-studies'
import { site } from '../config/site'
import NotFound from './NotFound'
import '../styles/home-v2.css'
import '../styles/sys3-top.css'
import '../styles/project.css'
import '../styles/work.css'

/** An admin image, through the optimizer, and the original if that fails. */
function Photo({ src, alt, eager, sizes }: { src: string; alt: string; eager?: boolean; sizes: string }) {
  const p = photo(src)
  const [raw, setRaw] = useState(false)
  return raw
    ? <img src={src} alt={alt} />
    : <img src={p.src} srcSet={p.srcSet} sizes={sizes} alt={alt} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} decoding="async" onError={() => p.fallback && setRaw(true)}
        // the picture starts loading from the ready HTML: if it already failed by the time React arrives, onError will not fire
        ref={(im) => { if (im && p.fallback && im.complete && im.currentSrc && !im.naturalWidth) setRaw(true) }} />
}

type Quad = Parameters<typeof quad>[2]
/** RIMOV's own renders (ניהול/scripts/studio/render): a frame with a see-through screen, and the four corners of that screen. */
const FRAMES: Record<'lap' | 'tilt' | 'hand', { w: number; h: number; q: Quad }> = {
  lap: { w: 720, h: 450, q: [[102.2, 289.9], [779, 228.1], [777.2, 756], [95.1, 755]] },
  tilt: { w: 720, h: 450, q: [[371.7, 78.9], [967.3, 451.8], [722.6, 824.1], [115.7, 501.5]] },
  hand: { w: 390, h: 844, q: [[333.3, 225.6], [691.1, 229.8], [692.7, 1001.1], [331.9, 1001.8]] },
}

/** One tall card: the site itself on the screen of the device, on grey, in a dark room, or on the site's own colour. */
function Device({ kind, s, plate, name }: { kind: keyof typeof FRAMES; s: Screen; plate?: string; name: string }) {
  const f = FRAMES[kind], web = kind !== 'hand'
  return (
    <li className={`px-c px-c--${kind}`} style={plate ? ({ '--plate': plate }) as CSSProperties : undefined}>
      <div role="img" aria-label={`${name}: ${s.caption}`}>
        <Stage w={1000} h={1250} max={3} className="px-dev">
          <img className="px-dev__s" src={web ? `${s.base}-sm.webp` : `${s.base}.webp`} srcSet={web ? `${s.base}-sm.webp 800w, ${s.base}.webp 1440w` : undefined} sizes={web ? '(min-width: 900px) 330px, 68vw' : undefined} alt="" width={f.w} height={f.h} style={{ width: f.w, height: f.h, borderRadius: web ? 12 : 54, transform: quad(f.w, f.h, f.q) }} />
          <img className="px-dev__f" src={`/media/device/${kind}.webp`} srcSet={`/media/device/${kind}-sm.webp 640w, /media/device/${kind}.webp 1000w`} sizes="(min-width: 900px) 420px, 94vw" alt="" width={1000} height={1250} />
        </Stage>
      </div>
    </li>
  )
}

/** The tall (4:5) pictures made in the admin's studio, once their shape is known. They win over the frames built here. */
function useTall(photos: string[]) {
  const [tall, setTall] = useState<string[]>([])
  const key = photos.slice(0, 6).join('|')
  useEffect(() => {
    if (!key) return
    let on = true
    Promise.all(key.split('|').map((src) => new Promise<string>((ok) => {
      const im = new Image()
      im.onload = () => ok(im.naturalHeight > im.naturalWidth ? src : '')
      im.onerror = () => ok('')
      im.src = photo(src).srcSet?.split(' ')[0] ?? src
    }))).then((l) => { if (on) setTall(l.filter(Boolean)) })
    return () => { on = false }
  }, [key])
  return tall
}

/** The three tall cards at the top: a laptop, a laptop in the air, the phone in the hand. */
function Cards({ p, shown }: { p: Page; shown: string[] }) {
  const phone = p.screens.find((s) => s.phone), wide = p.screens.filter((s) => !s.phone)
  const alt = `${p.name}: עיצוב ופיתוח של רימוב טכנולוגיה`
  if (shown.length >= 3) return <ul className="px-cards" aria-label="תמונות מהפרויקט">{shown.slice(0, 3).map((src) => <li key={src} className="px-c"><Photo src={src} alt={alt} eager sizes="(min-width: 900px) 420px, 94vw" /></li>)}</ul>
  if (!phone || !wide[0]) return <ul className="px-cards px-cards--ph" aria-label="תמונות מהפרויקט">{p.photos.slice(0, 1).map((src) => <li key={src}><Photo src={src} alt={alt} eager sizes="(min-width: 1400px) 1320px, 94vw" /></li>)}</ul>
  return (
    <ul className="px-cards" aria-label="תמונות מהפרויקט">
      <Device kind="lap" s={wide[1] ?? wide[0]} name={p.name} />
      <Device kind="tilt" s={wide[0]} name={p.name} />
      <Device kind="hand" s={phone} plate={p.plates[0]} name={p.name} />
    </ul>
  )
}

/** Right under the three cards: a button that opens the rest of the pictures, in the size of the cards. */
function More({ p, shown }: { p: Page; shown: string[] }) {
  const [open, setOpen] = useState(false)
  const [wide, setWide] = useState<string[]>([])
  const rest = p.gallery.filter((g) => !shown.includes(g.src))
  if (!rest.length) return null
  return (
    <div className="px-more" data-open={open || undefined}>
      <button type="button" className="px-more__b" aria-expanded={open} aria-controls="px-rest" onClick={() => setOpen((o) => !o)}>
        {open ? 'פחות תמונות' : 'כל התמונות'}<i aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg></i>
      </button>
      <div className="px-more__w" id="px-rest" inert={!open} onTransitionEnd={(e) => { if (e.target === e.currentTarget) ScrollTrigger.refresh() }}>
        <ul className="px-rest" aria-label="שאר התמונות"
          // a landscape picture takes half the row in its own shape, a tall one a third, like the cards
          onLoadCapture={(e) => { const im = e.target as HTMLImageElement, src = im.closest('li')?.dataset.src; if (src && im.naturalWidth > im.naturalHeight) setWide((w) => (w.includes(src) ? w : [...w, src])) }}>
          {rest.map((g) => <li key={g.src} data-src={g.src} data-wide={wide.includes(g.src) || undefined}><figure><Photo src={g.src} alt={g.caption || `${p.name}: מסך מהפרויקט`} sizes="(min-width: 800px) 640px, 94vw" />{g.caption && <figcaption>{g.caption}</figcaption>}</figure></li>)}
        </ul>
      </div>
    </div>
  )
}

function Project({ p, next }: { p: Page; next?: Page }) {
  const root = useRef<HTMLDivElement>(null)
  const tall = useTall(p.photos)
  const top = p.cards.length >= 3 ? p.cards : tall
  usePageMeta(`${p.name}: ${p.concept ? `קונספט, ${p.kind}` : p.kind} | רימוב טכנולוגיה`, p.lead)
  useEffect(() => { requestAnimationFrame(() => ScrollTrigger.refresh()) }, [])
  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const q = gsap.utils.selector(root)
      // the line on top of the page fills with the reading, the cards and pictures drift with the scroll
      gsap.fromTo(q('.px-bar i'), { scaleX: 0 }, { scaleX: 1, ease: 'none', scrollTrigger: { trigger: root.current!, start: 'top top', end: 'bottom bottom', scrub: true } })
      // the cards come up one after the other, and the device in each one keeps travelling through its frame
      const wide = innerWidth > 800
      const cards = q('.px-cards > li') as HTMLElement[]
      if (wide) gsap.fromTo(cards, { y: (i) => [40, 110, 180][i] ?? 0 }, { y: 0, ease: 'none', scrollTrigger: { trigger: q('.px-cards')[0], start: 'top bottom', end: 'top 34%', scrub: scrub() } })
      if (!isTouch()) cards.forEach((el, i) => {
        const dev = el.querySelector('.px-c > div')
        if (!dev) return
        const [a, b] = [[{ yPercent: 8, xPercent: -1, scale: 1.05 }, { yPercent: -5, xPercent: -1, scale: 1.05 }], [{ yPercent: 12, rotate: -9, scale: .9 }, { yPercent: -6, rotate: 5, scale: 1.04 }], [{ yPercent: 13, rotate: 3 }, { yPercent: 0, rotate: -2 }]][i]
        gsap.fromTo(dev, a, { ...b, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: scrub() } })
      })
    })
  }, [p.slug])

  return (
    <div className="home2 wx px" ref={root}>
      <div className="px-bar" aria-hidden="true"><i /></div>
      <section className="px-hero" aria-labelledby="pj-name" data-noflow>
        <div className="wrap">
          <TLink to="/work" className="px-back"><ArrowLeft />כל העבודות</TLink>
          <p className="wx-eyebrow px-eyebrow">{p.kind}</p>
          <h1 className="px-name" id="pj-name">{p.name}</h1>
          <p className="px-lead">{p.lead}</p>
          <div className="px-top">
            <p className="px-pill">{p.demo ? 'דמו חי' : p.concept ? 'פרויקט קונספט' : 'פרויקט לקוח'}</p>
            {p.url && <a className="px-live" href={p.url} target="_blank" rel="noopener noreferrer">{p.demo ? 'כניסה לדמו' : p.concept ? 'לצפייה באתר' : 'לאתר החי'}<i aria-hidden="true"><External /></i><span className="sr-only"> (נפתח בכרטיסייה חדשה)</span></a>}
            {p.demo && site.social.instagram && <a className="px-live px-live--2" href={site.social.instagram} target="_blank" rel="noopener noreferrer">לאינסטגרם<i aria-hidden="true"><External /></i><span className="sr-only"> (נפתח בכרטיסייה חדשה)</span></a>}
          </div>
          <dl className="px-facts">
            {p.demo ? <div><dt>עיצוב ופיתוח</dt><dd>{site.nameHe}</dd></div> : <div><dt>לקוח</dt><dd>{p.concept ? 'קונספט של רימוב' : p.name}</dd></div>}
            {p.year && <div><dt>שנה</dt><dd>{p.year}</dd></div>}
            <div><dt>סוג</dt><dd>{p.kind}</dd></div>
            <div><dt>מה כלול</dt><dd>{p.built.length ? p.built.slice(0, 2).join(' · ') : 'עיצוב ופיתוח'}</dd></div>
          </dl>
          <Cards p={p} shown={top} />
          <More p={p} shown={top.length >= 3 ? top.slice(0, 3) : []} />
        </div>
      </section>

      <section className="px-about" aria-labelledby="pj-about" data-noflow>
        <div className="wrap px-about__g">
          <div>
            <h2 className="wx-h2" id="pj-about" data-rv="title">על הפרויקט</h2>
            {[...p.about, ...p.made].map((t) => <p key={t} className="px-text" data-rv="text">{t}</p>)}
          </div>
          <div>
            {p.built.length > 0 && <><h3 className="px-h3">מה עשינו</h3><ul className="px-built">{p.built.map((b) => <li key={b}>{b}</li>)}</ul></>}
            {p.demo && <div className="px-note"><h3>אפשר לנסות</h3><p>הדמו פתוח במחשב ובטלפון, בלי הרשמה. החברה והנתונים בו הם לדוגמה.</p></div>}
            {p.concept && <div className="px-note"><h3>פרויקט קונספט</h3><p>נבנה על ידי רימוב לתיק העבודות. לא נעשה עבור לקוח.</p></div>}
          </div>
        </div>
      </section>

      {next && (
        <section className="px-next" aria-label="הפרויקט הבא" data-noflow>
          <div className="wrap">
            <TLink to={`/work/${next.slug}`} className="px-next__a">
              <span><small>הפרויקט הבא</small><strong>{next.name}</strong><em>{next.concept ? `קונספט · ${next.kind}` : next.kind}</em></span>
              <i aria-hidden="true"><ArrowLeft /></i>
            </TLink>
          </div>
        </section>
      )}
    </div>
  )
}

/** /work/<slug>: every project published in the admin has one. */
export default function ProjectPage() {
  const { slug } = useParams()
  const { list, sure } = useProjectPages()
  const i = list.findIndex((p) => p.slug === slug)
  if (i < 0) return sure ? <NotFound /> : <div className="pj-wait" data-pending role="status"><span className="sr-only">הפרויקט נטען</span></div>
  return <Project key={slug} p={list[i]} next={list.length > 1 ? list[(i + 1) % list.length] : undefined} />
}
