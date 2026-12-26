import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { prefersReducedMotion } from '../../lib/gsap'
import { scrollToHash } from '../../components/Transition'
import { LiquidCta } from '../../components/LiquidCta'
import { RMark, R_PATH } from '../../components/RMark'
import { Wordmark } from '../../components/Wordmark'
import { Check, Plus } from '../../components/Icons'
import { queueRefresh } from '../../lib/reveal'
import { liveWhileVisible, tilt } from '../../lib/tilt'
import { PROJECT_TYPES, type Plan, type PlanKey, type ProjectType } from '../../data/home'
import { useCopy } from '../../data/live-copy'

/*
  Each plan's emblem is the real R, arranged the way the plan works:
  FLEX one continuous line that keeps running · PROJECT one finished, solid piece · PARTNER two, side by side ·
  GROWTH layer upon layer.
*/
const LAYERS: Record<PlanKey, number> = { flex: 0, project: 0, partner: 1, growth: 5 }
function Emblem({ plan }: { plan: PlanKey }) {
  const n = LAYERS[plan], step = plan === 'growth' ? 96 : 190
  return (
    <svg className={`pe pe--${plan}`} viewBox={`${-n * step - 20} ${-n * step * 0.42 - 20} ${966 + n * step} ${774 + n * step * 0.42}`} aria-hidden="true" focusable="false">
      {Array.from({ length: n }, (_, k) => n - k).map((k) => (
        <g key={k} transform={`translate(${-k * step} ${-k * step * 0.42})`}><path className="pe__echo" pathLength={1} d={R_PATH} style={{ ['--k' as string]: k } as CSSProperties} /></g>
      ))}
      {plan === 'flex' ? <><path className="pe__line" pathLength={1} d={R_PATH} /><path className="pe__run" pathLength={1} d={R_PATH} /></> : <path className="pe__solid" d={R_PATH} />}
    </svg>
  )
}

function Items({ items, type }: { items: string[]; type: ProjectType }) {
  return (
    <ul className="pl__items" key={type}>
      {items.map((t, k) => <li key={t} style={{ ['--i' as string]: k } as CSSProperties}><Check />{t}</li>)}
    </ul>
  )
}

function Card({ p, type, active, swipe, onActive }: { p: Plan; type: ProjectType; active: boolean; swipe: boolean; onActive: () => void }) {
  const card = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => tilt(card.current!, { max: p.key === 'growth' ? 1.6 : 3.5, lift: 4, host: card.current!.parentElement! }), [p.key])
  // in the swipe deck a card folds back once it leaves the middle, so the deck is never taller than it needs
  useEffect(() => { if (swipe && !active) setOpen(false) }, [swipe, active])
  const items = p.includes[type]
  // phones show five key items; the rest sit behind one button that says how many more there are
  const lead = !swipe ? p.lead : 5
  const typeLabel = PROJECT_TYPES.find((t) => t.key === type)!.label
  const choose = () => {
    dispatchEvent(new CustomEvent('rimov:plan', { detail: { type, plan: p.key } }))
    scrollToHash('#contact')
  }
  return (
    <li className={`pl-slot pl-slot--${p.key}`} data-rv="item" onPointerEnter={onActive} onFocus={onActive}>
      <article className={`pl pl--${p.key}${active ? ' is-active' : ''}${open ? ' is-open' : ''}`} ref={card} aria-labelledby={`pl-${p.key}`}>
        <span className="pl__light" aria-hidden="true" />
        <div className="pl__emblem"><Emblem plan={p.key} /></div>
        <div className="pl__copy">
          <p className="pl__n en" aria-hidden="true">{p.n}</p>
          <h3 id={`pl-${p.key}`}>
            <span className="pl__brand en"><Wordmark title="RIMOV" /><span>{p.name}</span></span>
            <span className="pl__model">{p.model}</span>
          </h3>
          <p className="pl__text">{p.text}</p>
          <p className="pl__gift"><b>מתנה</b>סרטון תדמית לעסק</p>
        </div>
        <div className="pl__list">
          <p className="pl__for">מה כלול ב{type === 'site' ? 'אתר' : 'מערכת'}</p>
          <Items items={items.slice(0, lead)} type={type} />
          <div className="pl__rest" id={`pl-rest-${p.key}`} inert={!open}><div><Items items={items.slice(lead)} type={type} />{p.note && <p className="pl__note">{p.note}</p>}</div></div>
          {items.length > lead || p.note ? <button type="button" className="pl__toggle" aria-expanded={open} aria-controls={`pl-rest-${p.key}`} onClick={() => { setOpen((v) => !v); window.setTimeout(queueRefresh, 650) }}>
            <i aria-hidden="true"><Plus /></i>{open ? 'להציג פחות' : items.length > lead ? `כל מה שכלול במסלול +${items.length - lead}` : 'עוד על המסלול'}
          </button> : null}
        </div>
        <div className="pl__act">
          <LiquidCta tone={p.key === 'growth' ? 'accent' : 'light'} onClick={choose}>{p.cta}</LiquidCta>
          <span className="sr-only">{`RIMOV ${p.name}, ${typeLabel}`}</span>
        </div>
      </article>
    </li>
  )
}

const PLAN_KEYS: PlanKey[] = ['flex', 'project', 'partner', 'growth']
const SWIPE = '(max-width: 760px)'

/*
  Ways to work with RIMOV. One switch (website / custom system) rewrites all four cards in place.
  Not a price list: there are no prices, periods or hour quotas here. The button carries the project type and the plan
  into the contact form. The old #care anchor still lands here.
*/
export function Plans({ initial = 'site' }: { initial?: ProjectType }) {
  const { plans, plansHead } = useCopy()
  const root = useRef<HTMLElement>(null)
  const [type, setType] = useState<ProjectType>(initial)
  const [active, setActive] = useState<PlanKey>('growth')
  const deck = useRef<HTMLUListElement>(null)
  const landing = useRef(0)
  useEffect(() => () => clearTimeout(landing.current), [])
  const [swipe, setSwipe] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(SWIPE).matches)
  useEffect(() => liveWhileVisible(root.current!), [])
  useEffect(() => {
    const on = (e: Event) => setType((e as CustomEvent<ProjectType>).detail)
    addEventListener('rimov:plans', on)
    return () => removeEventListener('rimov:plans', on)
  }, [])
  useEffect(() => {
    const mq = matchMedia(SWIPE), on = () => setSwipe(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])

  // phones: the finger moves the deck (native scrolling with snap); each card turns and recedes by its distance from the middle
  useEffect(() => {
    const ul = deck.current!
    if (!swipe) return
    const slots = [...ul.children] as HTMLElement[], cards = slots.map((s) => s.firstElementChild as HTMLElement)
    const still = prefersReducedMotion()
    let raf = 0, height = 0
    // the deck is as tall as the plan in the middle, so no card carries the empty space of a taller neighbour
    const fit = (slot: HTMLElement) => {
      const pad = getComputedStyle(ul), h = slot.offsetHeight + parseFloat(pad.paddingTop) + parseFloat(pad.paddingBottom)
      if (h === height) return
      height = h
      ul.style.height = `${h}px`
      queueRefresh()
    }
    const paint = () => {
      raf = 0
      const r = ul.getBoundingClientRect(), mid = r.left + r.width / 2
      let best = 0, near = Infinity
      const off = slots.map((s, i) => {
        const b = s.getBoundingClientRect(), d = (b.left + b.width / 2 - mid) / b.width
        if (Math.abs(d) < near) { near = Math.abs(d); best = i }
        return Math.max(-1.2, Math.min(1.2, d))
      })
      if (!still) off.forEach((d, i) => {
        const a = Math.abs(d)
        cards[i].style.transform = `translate3d(${(-d * 5).toFixed(2)}%, 0, 0) rotateY(${(-d * 20).toFixed(2)}deg) scale(${(1 - a * 0.09).toFixed(4)})`
        cards[i].style.opacity = (1 - a * 0.4).toFixed(3)
      })
      setActive(PLAN_KEYS[best])
      fit(slots[best])
    }
    const run = () => { if (!raf) raf = requestAnimationFrame(paint) }
    paint()
    ul.addEventListener('scroll', run, { passive: true })
    const ro = new ResizeObserver(run)
    ro.observe(ul)
    slots.forEach((s) => ro.observe(s))
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); ul.removeEventListener('scroll', run)
      cards.forEach((c) => { c.style.transform = c.style.opacity = '' })
      ul.style.height = ''
    }
  }, [swipe])
  const goTo = (k: number) => {
    const ul = deck.current!, r = ul.getBoundingClientRect(), b = ul.children[k].getBoundingClientRect()
    // a finger moves one plan at a time; a tap on a name may cross several, so the snapping waits until it lands
    ul.style.scrollSnapType = 'none'
    clearTimeout(landing.current)
    landing.current = window.setTimeout(() => { ul.style.scrollSnapType = '' }, 900)
    ul.scrollBy({ left: b.left + b.width / 2 - (r.left + r.width / 2), behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  return (
    <section className="h2s plans" id="plans" ref={root} aria-labelledby="plans-title" data-noflow>
      <span id="care" className="plans__anchor" aria-hidden="true" />
      <span className="plans__r" aria-hidden="true"><RMark /></span>
      <div className="wrap plans__wrap">
        <header className="plans__head">
          <div>
            <p className="shd__eyebrow en" data-rv="text"><i aria-hidden="true" />Ways to work</p>
            <h2 className="shd__title" id="plans-title" data-rv="title">{plansHead.title} <strong>{plansHead.strong}</strong></h2>
          </div>
          <div className="plans__side" data-rv="text">
            <p className="shd__text">{plansHead.text}</p>
          </div>
        </header>

        <fieldset className="seg" data-type={type}>
          <legend className="sr-only">מה בונים?</legend>
          <span className="seg__thumb" aria-hidden="true" />
          {PROJECT_TYPES.map((t) => (
            <label key={t.key} className={type === t.key ? 'is-on' : ''}>
              <input type="radio" name="plans-type" value={t.key} checked={type === t.key} onChange={() => setType(t.key)} />
              {t.label}
            </label>
          ))}
        </fieldset>

        <ul className="plans__grid" ref={deck} onPointerLeave={swipe ? undefined : () => setActive('growth')}>
          {plans.map((p) => <Card key={p.key} p={p} type={type} active={active === p.key} swipe={swipe} onActive={() => { if (!swipe) setActive(p.key) }} />)}
        </ul>
        <div className="plans__nav en" role="group" aria-label="בחירת מסלול">
          {plans.map((p, k) => <button key={p.key} type="button" aria-pressed={active === p.key} onClick={() => goTo(k)}>{p.name}</button>)}
        </div>
      </div>
    </section>
  )
}
