import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { scrollToHash, TLink } from '../../components/Transition'
import { SERVICE_LINK } from '../../data/content-links'
import { LiquidCta } from '../../components/LiquidCta'
import { prefersReducedMotion } from '../../lib/gsap'
import { queueRefresh } from '../../lib/reveal'
import { liveWhileVisible } from '../../lib/tilt'
import { SERVICE_LEAD, type ProjectType, type ServiceKey } from '../../data/home'
import { useCopy } from '../../data/live-copy'

/** which side of the plans switch each service belongs to (care fits both: the switch stays where it is) */
const TYPE: Partial<Record<ServiceKey, ProjectType>> = { site: 'site', landing: 'site', store: 'site', crm: 'system', app: 'system' }
const STEP = 8000 // how long each service stays open while the section plays by itself

/** Card button: pre-fills the contact form with the service and scrolls there. */
function ask(what: string) {
  dispatchEvent(new CustomEvent('rimov:service', { detail: what }))
  scrollToHash('#contact')
}

/** "Our plans": opens the plans section already switched to a website or a system. */
function plansFor(k: ServiceKey) {
  if (TYPE[k]) dispatchEvent(new CustomEvent('rimov:plans', { detail: TYPE[k] }))
  scrollToHash('#plans')
}


/*
  Our services, as one accordion: a milky capsule per service, the open one a charcoal card.
  Every open panel has the same height (the tallest one, measured), and all heights move on one curve, so the list keeps
  its total height: the page under it never shifts, and the row under the cursor stays under the cursor.
  It plays by itself with a mouse-driven screen until the first sign of interest (hover, focus, press), then never again.
*/
export function ServicesAccordion() {
  const { services } = useCopy()
  const root = useRef<HTMLElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const [open, setOpen] = useState(0)
  const [more, setMore] = useState(false)
  const [auto, setAuto] = useState(false)
  const [live, setLive] = useState(false)
  const intent = useRef(0)
  const touched = useRef(false)

  const show = useCallback((i: number) => { setMore(false); setOpen(i) }, [])
  const stop = () => { touched.current = true; setAuto(false) }

  // one shared height for the open panel
  useLayoutEffect(() => {
    const ol = list.current!
    const measure = () => {
      // the buttons take one line or more, depending on the screen: the panel leaves exactly that much room
      ol.style.setProperty('--ah', `${Math.max(...[...ol.querySelectorAll<HTMLElement>('.sa__acts')].map((a) => a.offsetHeight))}px`)
      let h = 0
      ol.querySelectorAll<HTMLElement>('.sa__row').forEach((li) => {
        const extra = li.querySelector<HTMLElement>('.sa__more')!
        h = Math.max(h, li.querySelector<HTMLElement>('.sa__lead')!.offsetHeight - extra.offsetHeight)
        li.style.setProperty('--mh', `${extra.firstElementChild!.scrollHeight}px`)
      })
      ol.style.setProperty('--ph', `${h}px`)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ol.querySelectorAll('.sa__lead').forEach((p) => ro.observe(p))
    return () => ro.disconnect()
  }, [])

  useEffect(() => liveWhileVisible(root.current!, (on) => {
    setLive(on)
    // only where there is a mouse: on a phone the list would move under the reader's thumb
    if (on && !touched.current && !prefersReducedMotion() && matchMedia('(hover: hover) and (pointer: fine)').matches) setAuto(true)
  }), [])
  useEffect(() => {
    if (!auto || !live) return
    const t = window.setTimeout(() => show((open + 1) % services.length), STEP)
    return () => clearTimeout(t)
  }, [auto, live, open, show, services.length])
  useEffect(() => () => clearTimeout(intent.current), [])

  const pick = (i: number, row: HTMLElement) => {
    clearTimeout(intent.current)
    if (i === open) return
    // rows above fold away: if that would carry the tapped title off the top of the screen, ride along with it
    const ph = parseFloat(list.current!.style.getPropertyValue('--ph')) || 0
    const top = row.getBoundingClientRect().top - (i > open ? ph : 0)
    show(i)
    if (top < 92) {
      const y = scrollY + top - 104
      const lenis = (window as unknown as { lenis?: { scrollTo(y: number, o: object): void } }).lenis
      if (lenis) lenis.scrollTo(y, { duration: 0.65 })
      else scrollTo({ top: y })
    }
  }
  const hover = (i: number) => (e: RPointerEvent) => {
    if (e.pointerType !== 'mouse') return
    clearTimeout(intent.current)
    if (i === open || more) return // an expanded card is being read: only a click closes it
    intent.current = window.setTimeout(() => show(i), 170)
  }
  const expand = () => { setMore((v) => !v); window.setTimeout(queueRefresh, 700) }

  return (
    <section className="h2s sa" id="services" ref={root} aria-labelledby="sa-title" data-noflow>
      <div className="sa__sheet" onPointerEnter={stop} onFocus={stop}>
        <div className="sa__side">
          <p className="shd__eyebrow en" data-rv="text"><i aria-hidden="true" />Services</p>
          <h2 className="sa__title" id="sa-title" data-rv="title">פתרונות דיגיטליים. <strong>בהתאמה מדויקת לעסק שלכם.</strong></h2>
          <p className="sa__text" data-rv="text">ממחקר ואפיון ועד לעיצוב, פיתוח והשקה. אנחנו יוצרים אתרים, מערכות ומוצרים דיגיטליים שנבנים סביב העסק, האנשים והדרך שבה הם עובדים.</p>
          {auto && (
            <button type="button" className="sa__pause" onClick={stop} aria-label="עצירת המעבר האוטומטי בין השירותים">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
            </button>
          )}
        </div>

        <ol className="sa__list" ref={list}>
          {services.map((s, i) => {
            const on = i === open, rest = s.areas.length - SERVICE_LEAD
            return (
              <li
                key={s.key} className={`sa__row${on ? ' is-open' : ''}${on && more ? ' is-more' : ''}`} data-rv="item" data-rv-once
                onPointerEnter={hover(i)} onPointerLeave={() => clearTimeout(intent.current)}
              >
                <h3>
                  <button type="button" className="sa__head" id={`sa-h-${s.key}`} aria-expanded={on} aria-controls={`sa-p-${s.key}`} onClick={(e) => pick(i, e.currentTarget.closest('li')!)}>
                    <span className="sa__name">{s.title}</span>
                    <span className="sa__n en">{s.n}</span>
                  </button>
                </h3>
                <div className="sa__panel" id={`sa-p-${s.key}`} role="region" aria-labelledby={`sa-h-${s.key}`} inert={!on}>
                  <div className="sa__lead">
                    <p>{s.text}{SERVICE_LINK[s.key] && <> <TLink to={SERVICE_LINK[s.key]!.to} className="sa__page">{SERVICE_LINK[s.key]!.label}</TLink></>}</p>
                    <ul className="sa__tags">
                      {s.areas.slice(0, SERVICE_LEAD).map((a, k) => <li key={a} style={{ ['--i' as string]: k } as CSSProperties}>{a}</li>)}
                    </ul>
                    <div className="sa__more" inert={!(on && more)}>
                      <ul className="sa__tags">
                        {s.areas.slice(SERVICE_LEAD).map((a, k) => <li key={a} style={{ ['--i' as string]: k } as CSSProperties}>{a}</li>)}
                      </ul>
                    </div>
                  </div>
                  <div className="sa__acts">
                    <LiquidCta onClick={() => ask(s.ask)}>לדבר על השירות</LiquidCta>
                    <button type="button" className="sa__plans" onClick={() => plansFor(s.key)}><span>למסלולים</span><span className="sa__plans-x">&nbsp;שלנו</span></button>
                    <button type="button" className="sa__toggle" aria-expanded={on && more} onClick={expand}>{on && more ? 'להציג פחות' : `עוד ${rest} תחומים`}</button>
                  </div>
                </div>
                {on && auto && live && <i className="sa__time" aria-hidden="true" style={{ animationDuration: `${STEP}ms` }} />}
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
