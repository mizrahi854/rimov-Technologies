import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { usePageMeta } from '../lib/meta'
import { gsap, ScrollTrigger } from '../lib/gsap'
import { useGsap } from '../lib/useGsap'
import { TLink } from '../components/Transition'
import { ArrowLeft, External } from '../components/Icons'
import { Arcs, StudioBtn } from '../components/Studio'
import { photo, useProjectPages, type ProjectPage as Page } from '../data/live-work'
import type { Screen } from '../data/case-studies'
import NotFound from './NotFound'
import '../styles/project.css'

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

function Frame({ s, name }: { s: Screen; name: string }) {
  return (
    <figure className={`pj-scr${s.phone ? ' pj-scr--phone' : ''}`} data-rv="visual">
      <div className="pj-scr__box">
        {!s.phone && <i className="pj-scr__bar" aria-hidden="true"><b /><b /><b /></i>}
        <div className="pj-scr__view">
          <img src={`${s.base}.webp`} srcSet={s.phone ? undefined : `${s.base}-sm.webp 800w, ${s.base}.webp 1440w`} sizes={s.phone ? undefined : '(min-width: 1024px) 840px, 92vw'}
            width={s.phone ? 390 : 1440} height={s.phone ? 844 : 900} alt={`${name}: ${s.caption}`} loading="lazy" decoding="async" />
        </div>
      </div>
      <figcaption>{s.caption}</figcaption>
    </figure>
  )
}

/** Screens in rows that hold together: a wide screen beside a phone, two phones, or a wide one alone. */
function rows(list: Screen[]): Screen[][] {
  const wide = list.filter((s) => !s.phone), phones = list.filter((s) => s.phone)
  const out: Screen[][] = []
  while (wide.length || phones.length) {
    if (wide.length && phones.length) out.push(out.length % 2 ? [phones.shift()!, wide.shift()!] : [wide.shift()!, phones.shift()!])
    else if (wide.length) out.push(wide.splice(0, 2))
    else out.push(phones.splice(0, 3))
  }
  return out
}

function Project({ p, next }: { p: Page; next?: Page }) {
  const root = useRef<HTMLDivElement>(null)
  usePageMeta(`${p.name}: ${p.concept ? `קונספט, ${p.kind}` : p.kind} | רימוב טכנולוגיות`, p.lead)
  useEffect(() => { requestAnimationFrame(() => ScrollTrigger.refresh()) }, [])
  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const q = gsap.utils.selector(root)
      gsap.timeline({ defaults: { ease: 'power4.out' } })
        .from(q('.pj-name > span'), { yPercent: 105, duration: 1.1 }, 0.1)
        .from(q('.pj-crumb, .pj-lead, .pj-hero .st-row, .pj-facts'), { y: 20, opacity: 0, duration: 0.8, stagger: 0.07 }, 0.35)
        .from(q('.pj-stage'), { y: 90, opacity: 0, duration: 1.2 }, 0.35)
      // the scene opens to full width while it is scrolled in, and the picture inside moves a little slower than its frame
      gsap.fromTo(q('.pj-stage__in'), { scale: 0.94 }, { scale: 1, ease: 'none', transformOrigin: '50% 0%', scrollTrigger: { trigger: q('.pj-stage')[0], start: 'top 85%', end: 'top 20%', scrub: 0.5 } })
      q('.pj-wide').forEach((el: Element) => {
        gsap.fromTo(el.querySelector('img'), { yPercent: -2.5, scale: 1.06 }, { yPercent: 2.5, scale: 1.06, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } })
      })
    })
  }, [p.slug])

  const [hero, ...more] = p.photos
  const sets = rows(hero ? p.screens : p.screens.slice(1))
  const first = !hero ? p.screens[0] : undefined
  return (
    <div className="st pj" ref={root}>
      <section className="pj-hero" aria-labelledby="pj-name" data-noflow>
        <Arcs />
        <div className="wrap">
          <nav className="pj-crumb" aria-label="מיקום באתר"><TLink to="/#work">פרויקטים</TLink><i aria-hidden="true">/</i>{/אתר/.test(p.kind) ? <TLink to="/services/brand-websites">{p.kind}</TLink> : <span>{p.kind}</span>}</nav>
          <div className="pj-top">
            <div>
              <h1 className="pj-name" id="pj-name"><span>{p.name}</span></h1>
              <p className="pj-lead">{p.lead}</p>
            </div>
            <div className="st-row">
              {p.url && <StudioBtn href={p.url} icon={<External />}>{p.concept ? 'לצפייה באתר' : 'לאתר החי'}</StudioBtn>}
              <StudioBtn to={`/work/${p.slug}#contact`} tone="light">רוצים אתר כזה?</StudioBtn>
            </div>
          </div>
          <div className="pj-stage">
            <div className="pj-stage__in">
              <p className="pj-tab"><span>{p.concept ? 'פרויקט קונספט' : p.kind}</span>{p.year && <span className="en">{p.year}</span>}</p>
              <div className={`pj-stage__pic${hero ? '' : ' pj-stage__pic--screen'}`}>
                {hero ? <Photo src={hero} alt={`${p.name}: עיצוב ופיתוח אתר של רימוב טכנולוגיות, על מחשב ועל טלפון`} eager sizes="(min-width: 1400px) 1320px, 94vw" />
                  : first ? <img src={`${first.base}.webp`} alt={`${p.name}: ${first.caption}`} /> : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="pj-body" aria-labelledby="pj-about" data-noflow>
        <div className="wrap pj-body__g">
          <div>
            <h2 className="pj-h" id="pj-about" data-rv="title">על הפרויקט</h2>
            {p.about.map((t) => <p key={t} className="pj-text" data-rv="text">{t}</p>)}
          </div>
          {p.made.length > 0 && (
            <div>
              <h2 className="pj-h" data-rv="title">מה בנינו</h2>
              {p.made.map((t) => <p key={t} className="pj-text" data-rv="text">{t}</p>)}
            </div>
          )}
          {p.built.length > 0 && (
            <ul className="pj-built" aria-label="מה כלול בפרויקט" data-rv-group>
              {p.built.map((b) => <li key={b} data-rv="item">{b}</li>)}
            </ul>
          )}
        </div>
      </section>

      <section className="pj-gal" aria-label="גלריית הפרויקט" data-noflow>
        {sets.map((set, i) => (
          <div key={set[0].base}>
            <div className={`wrap pj-set pj-set--${set.map((s) => (s.phone ? 'p' : 'w')).join('')}`}>{set.map((s) => <Frame key={s.base} s={s} name={p.name} />)}</div>
            {more[i] && <div className="wrap"><figure className="pj-wide" data-rv="visual"><Photo src={more[i]} alt={`${p.name}, הדמיה על מכשירים`} sizes="(min-width: 1400px) 1320px, 94vw" /></figure></div>}
          </div>
        ))}
        {more.slice(sets.length).map((src) => <div className="wrap" key={src}><figure className="pj-wide" data-rv="visual"><Photo src={src} alt={`${p.name}, תמונה מהפרויקט`} sizes="(min-width: 1400px) 1320px, 94vw" /></figure></div>)}
      </section>

      {next && (
        <section className="pj-next" aria-labelledby="pj-next" data-noflow>
          <div className="wrap">
            <TLink to={`/work/${next.slug}`} className="pj-next__a">
              <span className="pj-next__t"><small>הפרויקט הבא</small><strong id="pj-next">{next.name}</strong><span>{next.kind}</span></span>
              <span className="pj-next__pic">{next.photos[0] ? <Photo src={next.photos[0]} alt="" sizes="(min-width: 900px) 700px, 92vw" /> : next.screens[0] && <img src={`${next.screens[0].base}-sm.webp`} alt="" loading="lazy" />}</span>
              <i className="pj-next__go" aria-hidden="true"><ArrowLeft /></i>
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
