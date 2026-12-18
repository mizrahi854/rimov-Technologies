import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { scrollToHash } from '../../components/Transition'
import { LiquidCta } from '../../components/LiquidCta'
import { RMark, R_PATH } from '../../components/RMark'
import { Wordmark } from '../../components/Wordmark'
import { Check, Plus } from '../../components/Icons'
import { queueRefresh } from '../../lib/reveal'
import { liveWhileVisible, tilt } from '../../lib/tilt'
import { PLANS, PROJECT_TYPES, type Plan, type PlanKey, type ProjectType } from '../../data/home'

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

function Card({ p, type, active, onActive }: { p: Plan; type: ProjectType; active: boolean; onActive: () => void }) {
  const card = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => tilt(card.current!, { max: p.key === 'growth' ? 1.6 : 3.5, lift: 4, host: card.current!.parentElement! }), [p.key])
  const items = p.includes[type]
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
        </div>
        <div className="pl__list">
          <p className="pl__for">מה כלול ב{type === 'site' ? 'אתר' : 'מערכת'}</p>
          <Items items={items.slice(0, p.lead)} type={type} />
          <div className="pl__rest" id={`pl-rest-${p.key}`} inert={!open}><div><Items items={items.slice(p.lead)} type={type} />{p.note && <p className="pl__note">{p.note}</p>}</div></div>
          <button type="button" className="pl__toggle" aria-expanded={open} aria-controls={`pl-rest-${p.key}`} onClick={() => { setOpen((v) => !v); window.setTimeout(queueRefresh, 650) }}>
            <i aria-hidden="true"><Plus /></i>{open ? 'להציג פחות' : `כל מה שכלול (${items.length})`}
          </button>
        </div>
        <div className="pl__act">
          <LiquidCta tone={p.key === 'growth' ? 'accent' : 'light'} onClick={choose}>{p.cta}</LiquidCta>
          <span className="sr-only">{`RIMOV ${p.name}, ${typeLabel}`}</span>
        </div>
      </article>
    </li>
  )
}

/*
  Ways to work with RIMOV. One switch (website / custom system) rewrites all four cards in place.
  Not a price list: there are no prices, periods or hour quotas here. The button carries the project type and the plan
  into the contact form. The old #care anchor still lands here.
*/
export function Plans() {
  const root = useRef<HTMLElement>(null)
  const [type, setType] = useState<ProjectType>('site')
  const [active, setActive] = useState<PlanKey>('growth')
  useEffect(() => liveWhileVisible(root.current!), [])

  return (
    <section className="h2s plans" id="plans" ref={root} aria-labelledby="plans-title" data-noflow>
      <span id="care" className="plans__anchor" aria-hidden="true" />
      <span className="plans__r" aria-hidden="true"><RMark /></span>
      <div className="wrap plans__wrap">
        <header className="plans__head">
          <div>
            <p className="shd__eyebrow en" data-rv="text"><i aria-hidden="true" />Ways to work</p>
            <h2 className="shd__title" id="plans-title" data-rv="title">הפרויקט שלכם. <strong>הדרך שלכם.</strong></h2>
          </div>
          <div className="plans__side" data-rv="text">
            <p className="shd__text">לכל עסק יש צרכים, יעדים ודרך עבודה משלו. בנינו מספר מסלולים שמאפשרים לכם לבחור איך לפתח, לנהל ולהרחיב את הפתרון הדיגיטלי שלכם.</p>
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

        <ul className="plans__grid" onPointerLeave={() => setActive('growth')}>
          {PLANS.map((p) => <Card key={p.key} p={p} type={type} active={active === p.key} onActive={() => setActive(p.key)} />)}
        </ul>
      </div>
    </section>
  )
}
