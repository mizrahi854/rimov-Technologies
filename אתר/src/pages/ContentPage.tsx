import { useEffect, useRef, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { usePageMeta } from '../lib/meta'
import { gsap } from '../lib/gsap'
import { isTouch, scrub } from '../lib/film'
import { useGsap } from '../lib/useGsap'
import { TLink } from '../components/Transition'
import { StudioBtn } from '../components/Studio'
import { Crumbs, minutes, Pic } from '../components/ContentBits'
import { ArrowLeft, ArrowUpLeft, Chat, Check, Plus } from '../components/Icons'
import { contentOf, CONTENT, type Art, type Block, type ContentPage as Page } from '../data/content'
import { SERVICE_PAGES } from '../data/content-links'
import { CASE_STUDIES } from '../data/case-studies'
import { site } from '../config/site'
import NotFound from './NotFound'
import '../styles/content.css'

const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
/** The headline of the site: a light phrase that ends in a heavy one. */
const Title = ({ p }: { p: Page }) => <h1 className="pg-h1">{p.h1.slice(0, -p.strong.length).trim()} <strong>{p.strong}</strong></h1>

/** Names for related links: another content page, a project, or the systems page. */
function nameOf(path: string): { name: string; kind: string } | null {
  const c = CONTENT.find((x) => x.path === path)
  if (c) return { name: c.name, kind: c.kind === 'guide' ? 'מדריך' : c.kind === 'service' ? 'שירות' : 'אודות' }
  const w = CASE_STUDIES.find((x) => `/work/${x.slug}` === path)
  if (w) return { name: w.name, kind: w.concept ? 'פרויקט קונספט' : 'פרויקט' }
  return path === '/systems' ? { name: 'מערכות ניהול ו-CRM', kind: 'שירות' } : null
}

function Stage({ art }: { art: Art }) {
  return (
    <div className={`pg-stage pg-stage--${art.kind}`}>
      <span className="pg-stage__bg" aria-hidden="true" />
      {art.kind === 'work' ? (
        <div className="pg-work" role="img" aria-label={art.alt}>
          <span className="pg-work__wide"><i /><i /><i /><img src={art.wide} width={1440} height={900} alt="" decoding="async" /></span>
          <span className="pg-work__phone"><img src={art.phone} width={390} height={844} alt="" decoding="async" /></span>
        </div>
      ) : <img className="pg-stage__img" src={art.src} width={art.w} height={art.h} alt={art.alt} fetchPriority="high" decoding="async" />}
    </div>
  )
}

function Table({ b }: { b: Block }) {
  const { head, rows } = b.table!
  // roles are written out: on phones every row becomes a small card, and display:block would drop the table's meaning
  return (
    <table className="pg-table" role="table" aria-labelledby={`${b.id}-h`} data-cols={head.length}>
      <thead role="rowgroup"><tr role="row">{head.map((h, i) => (h ? <th key={i} role="columnheader" scope="col">{h}</th> : <td key={i} role="cell" />))}</tr></thead>
      <tbody role="rowgroup">{rows.map((r) => (
        <tr key={r[0]} role="row">{r.map((c, i) => (i ? <td key={i} role="cell"><small aria-hidden="true">{head[i]}</small>{c}</td> : <th key={i} role="rowheader" scope="row">{c}</th>))}</tr>
      ))}</tbody>
    </table>
  )
}

function Fact({ b, p }: { b: Block; p: Page }) {
  const s = b.fact && p.sources?.[b.fact.src]
  if (!b.fact || !s) return null
  return (
    <aside className="pg-fact" data-rv="text">
      <p>{b.fact.t}</p>
        <a href={s.url} target="_blank" rel="noopener noreferrer">מקור: {s.by}<ArrowUpLeft /><span className="sr-only"> (נפתח בלשונית חדשה)</span></a>
    </aside>
  )
}

function Section({ b, p }: { b: Block; p: Page }) {
  return (
    <section className={`pg-sec${b.steps ? ' pg-sec--steps' : ''}`} id={b.id} aria-labelledby={`${b.id}-h`}>
      <header className="pg-sec__h">
        <h2 id={`${b.id}-h`} data-rv="title">{b.h}</h2>
      </header>
      <div className="pg-sec__b">
        {b.table && <Table b={b} />}
        {b.list && <ul className="pg-list">{b.list.map((t) => <li key={t} data-rv="item"><Check />{t}</li>)}</ul>}
        {b.steps && (
          <ol className="pg-steps" style={{ '--n': b.steps.length } as React.CSSProperties}>
            <span className="pg-steps__rail" aria-hidden="true"><i /></span>
            {b.steps.map((s, i) => <li key={s.t}><span className="pg-steps__n en" aria-hidden="true">{i + 1}</span><h3>{s.t}</h3><p>{s.d}</p></li>)}
          </ol>
        )}
        {b.p?.map((t) => <p className="pg-p" key={t} data-rv="text">{t}</p>)}
        <Fact b={b} p={p} />
        {b.photo && <Pic p={b.photo} sizes="(min-width: 1100px) 760px, 94vw" />}
        {b.links && <p className="pg-links">{b.links.map((l) => <TLink key={l.to} to={l.to}>{l.label}<ArrowLeft /></TLink>)}</p>}
      </div>
    </section>
  )
}

function Faq({ p }: { p: Page }) {
  if (!p.faq.length) return null
  return (
    <section className="pg-sec pg-sec--faq" id="faq" aria-labelledby="faq-h">
      <header className="pg-sec__h"><h2 id="faq-h" data-rv="title">שאלות נפוצות</h2></header>
      <div className="pg-sec__b pg-faq">
        {p.faq.map((f, i) => (
          <details key={f.q} open={i === 0}>
            <summary><h3>{f.q}</h3><span aria-hidden="true"><Plus /></span></summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  )
}

function Related({ p }: { p: Page }) {
  return (
    <nav className="wrap pg-next" aria-labelledby="pg-next-h">
      <h2 id="pg-next-h" data-rv="title">להמשיך <strong>מכאן</strong></h2>
      <ul>
        {p.related.map((to) => {
          const n = nameOf(to)
          return n && <li key={to}><TLink to={to}><small>{n.kind}</small><strong>{n.name}</strong><span aria-hidden="true"><ArrowLeft /></span></TLink></li>
        })}
      </ul>
    </nav>
  )
}

const Actions = ({ p }: { p: Page }) => (
  <div className="st-row">
    <StudioBtn to={`${p.path}#contact`} icon={<ArrowLeft />}>בואו נדבר</StudioBtn>
    <StudioBtn href={site.whatsapp} tone="light" icon={<Chat />}>וואטסאפ</StudioBtn>
  </div>
)

function Service({ p }: { p: Page }) {
  return (
    <>
      <header className="wrap pg-hero">
        <div className="pg-hero__t">
          <Crumbs trail={{ to: '/#services', label: 'שירותים' }} name={p.name} />
          <Title p={p} />
          <p className="pg-lead">{p.lead}</p>
          <Actions p={p} />
        </div>
        {p.art && <Stage art={p.art} />}
      </header>
      <div className="wrap pg-body">{p.sections.map((b) => <Section key={b.id} b={b} p={p} />)}<Faq p={p} /></div>
    </>
  )
}

function Guide({ p }: { p: Page }) {
  const toc = [...p.sections.map((s) => ({ id: s.id, h: s.h })), { id: 'faq', h: 'שאלות נפוצות' }]
  return (
    <>
      <header className="wrap pg-art">
        <Crumbs trail={{ to: '/guides', label: 'מדריכים' }} name={p.name} />
        <Title p={p} />
        <ul className="pg-meta">
          <li>צוות רימוב טכנולוגיה</li>
          {p.checked && <li>נבדק ב־<time dateTime={p.checked}>{day(p.checked)}</time></li>}
          <li>{minutes(p)} דקות קריאה</li>
          {p.sources && <li><a href="#sources">{p.sources.length} מקורות</a></li>}
        </ul>
      </header>
      {p.photo && <div className="wrap pg-cover"><Pic p={p.photo} sizes="(min-width: 1400px) 1320px, 94vw" eager /></div>}
      <div className="wrap pg-read">
        <nav className="pg-toc" aria-labelledby="pg-toc-h">
          <p id="pg-toc-h">במדריך הזה</p>
          <ol>{toc.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.h}</a></li>)}</ol>
        </nav>
        <div className="pg-body">
          <p className="pg-answer">{p.lead}</p>
          {p.sections.map((b) => <Section key={b.id} b={b} p={p} />)}
          <Faq p={p} />
          {p.sources && (
            <section className="pg-src" id="sources" aria-labelledby="src-h">
              <h2 id="src-h">המקורות שבדקנו</h2>
              <ol>{p.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer"><strong>{s.by}</strong>{s.label}<ArrowUpLeft /><span className="sr-only"> (נפתח בלשונית חדשה)</span></a></li>)}</ol>
              <p>המדריך הוא מידע כללי ולא ייעוץ משפטי. מה שלא מסומן במקור מבוסס על דרך העבודה שלנו.</p>
            </section>
          )}
        </div>
      </div>
    </>
  )
}

const Shot = ({ wide, phone, name, note }: { wide: string; phone: string; name: string; note: string }) => (
  <figure data-rv="visual">
    <Stage art={{ kind: 'work', wide, phone, alt: `${name}, במחשב ובטלפון` }} />
    <figcaption><strong>{name}</strong>{note}</figcaption>
  </figure>
)

function About({ p }: { p: Page }) {
  const row = (label: string, value: ReactNode) => <div><dt>{label}</dt><dd>{value}</dd></div>
  return (
    <>
      <header className="wrap pg-hero pg-hero--about">
        <div className="pg-hero__t">
          <Crumbs name={p.name} />
          <Title p={p} />
          <p className="pg-lead">{p.lead}</p>
          <Actions p={p} />
        </div>
        <img className="pg-sculpt" src="/media/brand/sculpture.webp" width={696} height={716} alt="" fetchPriority="high" decoding="async" />
      </header>
      <section className="wrap pg-do" aria-labelledby="do-h">
        <h2 id="do-h" data-rv="title">מה אנחנו <strong>בונים</strong></h2>
        <ul>{SERVICE_PAGES.map((s) => <li key={s.path}><TLink to={s.path}>{s.name}<ArrowLeft /></TLink></li>)}</ul>
      </section>
      <section className="wrap pg-shots" aria-labelledby="shots-h">
        <h2 id="shots-h" data-rv="title">כך זה <strong>נראה</strong></h2>
        <div>
          <Shot name="יוסק׳ה קליין" note="אתר למדריך סיורים בחיפה" wide="/media/projects/yoska-1.webp" phone="/media/projects/yoska-m1.webp" />
          <Shot name="אשכר נדל״ן" note="פרויקט קונספט" wide="/media/projects/eshkar-5.webp" phone="/media/projects/eshkar-m1.webp" />
        </div>
      </section>
      <div className="wrap pg-body">
        {p.sections.map((b) => <Section key={b.id} b={b} p={p} />)}
        <Faq p={p} />
        <section className="pg-sec" aria-labelledby="reach-h">
          <header className="pg-sec__h"><h2 id="reach-h" data-rv="title">איך מדברים איתנו</h2></header>
          <dl className="pg-sec__b pg-reach">
            {row('טלפון', <a href={`tel:${site.phone.replace(/\D/g, '')}`} dir="ltr">{site.phone}</a>)}
            {row('וואטסאפ', <a href={site.whatsapp} target="_blank" rel="noopener noreferrer">לשליחת הודעה</a>)}
            {row('רשתות', <><a href={site.social.instagram} target="_blank" rel="me noopener noreferrer">אינסטגרם</a><a href={site.social.tiktok} target="_blank" rel="me noopener noreferrer">טיקטוק</a></>)}
            {row('עבדנו יחד?', <a href={site.googleReview} target="_blank" rel="noopener noreferrer">לכתוב ביקורת בגוגל</a>)}
          </dl>
        </section>
      </div>
    </>
  )
}

function Content({ p }: { p: Page }) {
  const root = useRef<HTMLElement>(null)
  usePageMeta(p.title, p.description)
  // the form below opens with this page's subject already written in it
  useEffect(() => { if (p.ask) dispatchEvent(new CustomEvent('rimov:service', { detail: p.ask })) }, [p.ask])
  useGsap(root, () => {
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
      const q = gsap.utils.selector(root)
      gsap.from(q('.pg-hero__t > *, .pg-art > *'), { y: 26, opacity: 0, duration: 0.8, stagger: 0.07, ease: 'power4.out' })
      if (!isTouch()) q('.pg-cover img').forEach((e) => gsap.fromTo(e, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: e.parentElement!, start: 'top bottom', end: 'bottom top', scrub: scrub() } }))
      // the picture leaves a little slower than the page, the line between the steps is drawn by the scroll
      if (!isTouch()) q('.pg-hero .pg-stage__img, .pg-hero .pg-work__phone, .pg-sculpt').forEach((e) => gsap.to(e, { y: -46, ease: 'none', scrollTrigger: { trigger: q('.pg-hero')[0], start: 'top top', end: 'bottom top', scrub: scrub() } }))
      q('.pg-steps').forEach((s) => gsap.fromTo(s.querySelector('.pg-steps__rail i'), { '--p': 0 }, { '--p': 1, ease: 'none', scrollTrigger: { trigger: s, start: 'top 78%', end: 'bottom 60%', scrub: scrub() } }))
    })
    // the chapter being read is marked in the list
    const links = [...root.current!.querySelectorAll<HTMLAnchorElement>('.pg-toc a')]
    if (!links.length) return
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) links.forEach((a) => a.toggleAttribute('data-on', a.hash === `#${e.target.id}`)) }), { rootMargin: '-25% 0px -65%' })
    links.forEach((a) => { const t = document.getElementById(a.hash.slice(1)); if (t) io.observe(t) })
    return () => io.disconnect()
  }, [p.path])

  const View = p.kind === 'service' ? Service : p.kind === 'guide' ? Guide : About
  return <article className={`st pg pg--${p.kind}`} ref={root} data-noflow><View p={p} /><Related p={p} /></article>
}

/** /about, /services/<slug> and /guides/<slug>. */
export default function ContentPage() {
  const { pathname } = useLocation()
  const p = contentOf(pathname)
  return p ? <Content key={p.path} p={p} /> : <NotFound />
}
