import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { usePageMeta } from '../lib/meta'
import { gsap } from '../lib/gsap'
import { useGsap } from '../lib/useGsap'
import { TLink } from '../components/Transition'
import { Arcs, StudioBtn } from '../components/Studio'
import { ArrowLeft, Chat } from '../components/Icons'
import { contentOf, CONTENT, type Block, type ContentPage as Page } from '../data/content'
import { CASE_STUDIES } from '../data/case-studies'
import { site } from '../config/site'
import NotFound from './NotFound'
import '../styles/content.css'

const day = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** Names for related links: another content page, a project, or the systems page. */
function nameOf(path: string): { name: string; kind: string } | null {
  const c = CONTENT.find((x) => x.path === path)
  if (c) return { name: c.name, kind: c.kind === 'guide' ? 'מדריך' : c.kind === 'service' ? 'שירות' : 'אודות' }
  const w = CASE_STUDIES.find((x) => `/work/${x.slug}` === path)
  if (w) return { name: w.name, kind: w.concept ? 'פרויקט קונספט' : 'פרויקט' }
  return path === '/systems' ? { name: 'מערכות ניהול ו-CRM', kind: 'שירות' } : null
}

function Section({ b }: { b: Block }) {
  return (
    <section id={b.id} aria-labelledby={`${b.id}-h`}>
      <h2 id={`${b.id}-h`}>{b.h}</h2>
      {b.p?.map((t) => <p key={t}>{t}</p>)}
      {b.list && <ul className="ct-list">{b.list.map((t) => <li key={t}>{t}</li>)}</ul>}
      {b.steps && <ol className="ct-steps">{b.steps.map((s) => <li key={s.t}><h3>{s.t}</h3><p>{s.d}</p></li>)}</ol>}
      {b.table && (
        <div className="ct-table" role="region" aria-labelledby={`${b.id}-h`} tabIndex={0}>
          <table>
            <thead><tr>{b.table.head.map((h, i) => (h ? <th key={i} scope="col">{h}</th> : <td key={i} />))}</tr></thead>
            <tbody>{b.table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>))}</tr>)}</tbody>
          </table>
        </div>
      )}
      {b.links && <p className="ct-links">{b.links.map((l) => <TLink key={l.to} to={l.to}>{l.label}</TLink>)}</p>}
    </section>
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
      gsap.timeline({ defaults: { ease: 'power4.out' } })
        .from(q('.ct-h1'), { y: 34, opacity: 0, duration: 0.9 }, 0.05)
        .from(q('.ct-crumb, .ct-lead, .ct-hero .st-row, .ct-date'), { y: 18, opacity: 0, duration: 0.7, stagger: 0.06 }, 0.2)
    })
  }, [p.path])

  const toc = [...p.sections.map((s) => ({ id: s.id, h: s.h })), ...(p.faq.length ? [{ id: 'faq', h: 'שאלות נפוצות' }] : [])]
  return (
    <article className="st ct" ref={root}>
      <header className="ct-hero" data-noflow>
        <Arcs />
        <div className="wrap">
          <nav className="ct-crumb" aria-label="מיקום באתר">
            <TLink to="/">דף הבית</TLink><i aria-hidden="true">/</i>
            {p.kind === 'guide' && <><TLink to="/guides">מדריכים</TLink><i aria-hidden="true">/</i></>}
            {p.kind === 'service' && <><TLink to="/#services">שירותים</TLink><i aria-hidden="true">/</i></>}
            <span aria-current="page">{p.name}</span>
          </nav>
          <h1 className="ct-h1">{p.h1}</h1>
          <p className="ct-lead">{p.lead}</p>
          <div className="st-row">
            <StudioBtn to={`${p.path}#contact`}>בואו נדבר</StudioBtn>
            <StudioBtn href={site.whatsapp} tone="light" icon={<Chat />}>וואטסאפ</StudioBtn>
          </div>
          {p.kind === 'guide' && <p className="ct-date">מאת צוות RIMOV Technologies · עודכן ב־<time dateTime={p.updated}>{day(p.updated)}</time></p>}
        </div>
      </header>

      <div className="wrap ct-body" data-noflow>
        <nav className="ct-toc" aria-labelledby="ct-toc-h">
          <p id="ct-toc-h">בעמוד הזה</p>
          <ol>{toc.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.h}</a></li>)}</ol>
        </nav>
        <div className="ct-text">
          {p.image && (
            <figure className="ct-fig">
              <img src={p.image.src} width={p.image.w} height={p.image.h} alt={p.image.alt} decoding="async" />
              <figcaption>{p.image.caption}</figcaption>
            </figure>
          )}
          {p.sections.map((b) => <Section key={b.id} b={b} />)}
          {p.faq.length > 0 && (
            <section id="faq" aria-labelledby="faq-h">
              <h2 id="faq-h">שאלות נפוצות</h2>
              {p.faq.map((f) => <div className="ct-qa" key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>)}
            </section>
          )}
          {p.kind === 'about' && (
            <p className="ct-links">
              <a href="tel:0505120820">טלפון: <span dir="ltr">{site.phone}</span></a>
              <a href={site.whatsapp} target="_blank" rel="noopener noreferrer">וואטסאפ</a>
              <a href={site.social.instagram} target="_blank" rel="me noopener noreferrer">אינסטגרם</a>
              <a href={site.social.tiktok} target="_blank" rel="me noopener noreferrer">טיקטוק</a>
              <a href={site.googleReview} target="_blank" rel="noopener noreferrer">עבדנו יחד? אפשר לכתוב ביקורת בגוגל</a>
            </p>
          )}
        </div>
      </div>

      <nav className="wrap ct-next" aria-labelledby="ct-next-h" data-noflow>
        <h2 id="ct-next-h">להמשיך לקרוא</h2>
        <ul>
          {p.related.map((to) => { const n = nameOf(to); return n && <li key={to}><TLink to={to}><small>{n.kind}</small><strong>{n.name}</strong><ArrowLeft /></TLink></li> })}
        </ul>
      </nav>
    </article>
  )
}

/** /about, /services/<slug> and /guides/<slug>. */
export default function ContentPage() {
  const { pathname } = useLocation()
  const p = contentOf(pathname)
  return p ? <Content key={p.path} p={p} /> : <NotFound />
}
