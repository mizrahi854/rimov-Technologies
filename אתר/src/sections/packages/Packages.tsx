import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { scrollToHash } from '../../components/Transition'
import { LiquidCta } from '../../components/LiquidCta'
import { RMark } from '../../components/RMark'
import { Wordmark } from '../../components/Wordmark'
import { Check, Plus } from '../../components/Icons'
import { queueRefresh } from '../../lib/reveal'
import { liveWhileVisible, tilt } from '../../lib/tilt'
import { PROJECT_TYPES, TIER_BASE, type ProjectType, type Tier, type TierKey } from '../../data/packages'
import { useCopy } from '../../data/live-copy'
import '../../styles/packages.css'

/*
  The shared packages section: home, /websites and /systems. Three tiers (no prices), then how one pays, kept apart,
  then the ongoing service. Every text comes from data/packages.ts or from ניהול האתר → חבילות.
  Entrances are the site's own (data-rv, lib/reveal.ts); nothing loops.
*/

/** Each tier shows its product with RIMOV's own interface pictures. */
const ART: Record<ProjectType, Record<TierKey, [string, string?]>> = {
  site: {
    essential: ['/media/home/services/landing'],
    advanced: ['/media/home/services/site'],
    full: ['/media/home/services/site', '/media/home/robot/reports'],
  },
  system: {
    essential: ['/media/home/services/crm'],
    advanced: ['/media/home/robot/custom-systems'],
    full: ['/media/home/robot/custom-systems', '/media/home/services/app'],
  },
}

/* items a card shows before "the rest" */
const LEAD = 7

function Items({ items }: { items: string[] }) {
  return <ul className="pk__items">{items.map((t, k) => <li key={t} style={{ ['--i' as string]: k } as CSSProperties}><Check />{t}</li>)}</ul>
}

function Card({ tier, type }: { tier: Tier; type: ProjectType }) {
  const card = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  useEffect(() => tilt(card.current!, { max: 1.8, lift: 6, host: card.current!.parentElement! }), [])
  const t = tier[type], art = ART[type][tier.key], rest = t.items.slice(LEAD)
  const choose = () => {
    dispatchEvent(new CustomEvent('rimov:plan', { detail: { type, plan: tier.key } }))
    scrollToHash('#contact')
  }
  return (
    <li className={`pk-slot pk-slot--${tier.key}`} data-rv="item">
      <article className={`pk pk--${tier.key}${open ? ' is-open' : ''}`} ref={card} aria-labelledby={`pk-${tier.key}`}>
        <span className="pk__light" aria-hidden="true" />
        {tier.key === 'advanced' && <p className="pk__best">החבילה המומלצת</p>}
        <div className="pk__art" aria-hidden="true">
          <img className="pk__shot" src={`${art[0]}.webp`} alt="" loading="lazy" decoding="async" />
          {art[1] && <img className="pk__shot pk__shot--over" src={`${art[1]}.webp`} alt="" loading="lazy" decoding="async" />}
        </div>
        <header className="pk__head">
          <h3 id={`pk-${tier.key}`}>
            <span className="pk__brand en"><Wordmark title="RIMOV" /><span>{tier.name}</span></span>
            <span className="pk__title">{t.title}</span>
          </h3>
          <p className="pk__text">{t.text}</p>
        </header>
        <div className="pk__list">
          {TIER_BASE[tier.key] && <p className="pk__base">{TIER_BASE[tier.key]}</p>}
          <Items items={t.items.slice(0, LEAD)} />
          {rest.length > 0 && <>
            <div className="pk__rest" id={`pk-rest-${tier.key}`} inert={!open}><div><Items items={rest} /></div></div>
            <button type="button" className="pk__toggle" aria-expanded={open} aria-controls={`pk-rest-${tier.key}`} onClick={() => { setOpen((v) => !v); window.setTimeout(queueRefresh, 650) }}>
              <i aria-hidden="true"><Plus /></i>{open ? 'להציג פחות' : `כל מה שכלול +${rest.length}`}
            </button>
          </>}
          {t.note && <p className="pk__note">{t.note}</p>}
        </div>
        <div className="pk__act">
          <LiquidCta tone={tier.key === 'essential' ? 'dark' : tier.key === 'advanced' ? 'accent' : 'light'} onClick={choose}>{t.cta}</LiquidCta>
          <span className="sr-only">{`RIMOV ${tier.name}`}</span>
        </div>
      </article>
    </li>
  )
}

export function Packages({ initial = 'site', fixed }: { initial?: ProjectType; fixed?: ProjectType }) {
  const { tiers, packagesHead, packagesFine } = useCopy()
  const root = useRef<HTMLElement>(null)
  const [picked, setPicked] = useState<ProjectType>(initial)
  const type = fixed ?? picked
  useEffect(() => liveWhileVisible(root.current!), [])
  useEffect(() => {
    if (fixed) return
    const on = (e: Event) => setPicked((e as CustomEvent<ProjectType>).detail)
    addEventListener('rimov:plans', on)
    return () => removeEventListener('rimov:plans', on)
  }, [fixed])

  return (
    <section className="h2s pks" id="plans" ref={root} aria-labelledby="plans-title" data-noflow>
      <span id="care" className="pks__anchor" aria-hidden="true" />
      <span className="pks__r" aria-hidden="true"><RMark /></span>
      <div className="wrap pks__wrap">
        <header className="pks__head">
          <h2 className="pks__h" id="plans-title" data-rv="title">{packagesHead.title} <strong>{packagesHead.strong}</strong></h2>
          <p className="pks__lead" data-rv="text">{packagesHead.text}</p>
        </header>

        {!fixed && (
          <fieldset className="pkseg" data-type={type}>
            <legend className="sr-only">מה בונים?</legend>
            <span className="pkseg__thumb" aria-hidden="true" />
            {PROJECT_TYPES.map((t) => (
              <label key={t.key} className={type === t.key ? 'is-on' : ''}>
                <input type="radio" name="packages-type" value={t.key} checked={type === t.key} onChange={() => { setPicked(t.key); window.setTimeout(queueRefresh, 120) }} />
                {t.label}
              </label>
            ))}
          </fieldset>
        )}

        {/* the cards stay mounted when the switch flips, so only their contents change */}
        <ul className="pks__grid" data-type={type}>
          {tiers.map((t) => <Card key={t.key} tier={t} type={type} />)}
        </ul>
        <p className="pks__fine">{packagesFine}</p>

        <Models />
        <Care />
      </div>
    </section>
  )
}

/** How one pays: its own block, so it is never mistaken for a package level. */
function Models() {
  const { modelsHead, models } = useCopy()
  return (
    <div className="pkm" role="region" aria-labelledby="pkm-title">
      <header className="pkm__head" data-rv="text">
        <h3 id="pkm-title">{modelsHead.title} <strong>{modelsHead.strong}</strong></h3>
        <p>{modelsHead.text}</p>
      </header>
      <ul className="pkm__list">
        {models.map((m, i) => (
          <li key={i} data-rv="item">
            {/* one payment · every month · a start and then every month */}
            <span className={`pkm__beat pkm__beat--${i}`} aria-hidden="true">{Array.from({ length: 9 }, (_, k) => <i key={k} style={{ ['--i' as string]: k } as CSSProperties} />)}</span>
            <h4>{m.title}</h4>
            <p>{m.text}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Care() {
  const { care } = useCopy()
  const list = (items: string[], label: string): ReactNode => (
    <div className="pkc__col">
      <p className="pkc__label">{label}</p>
      <ul>{items.map((t) => <li key={t}><Check />{t}</li>)}</ul>
    </div>
  )
  const talk = () => { dispatchEvent(new CustomEvent('rimov:service', { detail: 'ניהול ותחזוקה שוטפת' })); scrollToHash('#contact') }
  return (
    <div className="pkc" role="region" aria-labelledby="pkc-title" data-rv="item">
      <span className="pkc__orbit" aria-hidden="true"><i /><i /><i /></span>
      <header className="pkc__head">
        <h3 id="pkc-title">{care.title} <strong>{care.strong}</strong></h3>
        <p>{care.text}</p>
        <LiquidCta tone="accent" onClick={talk}>{care.cta}</LiquidCta>
        <small>{care.note}</small>
      </header>
      <div className="pkc__cols">{list(care.keep, 'שומרים')}{list(care.grow, 'מקדמים')}</div>
    </div>
  )
}
