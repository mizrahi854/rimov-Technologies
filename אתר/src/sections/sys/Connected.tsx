import { useEffect, useRef, useState, type ReactNode } from 'react'
import { scrub } from '../../lib/film'
import { useGsap } from '../../lib/useGsap'
import { gsap, prefersReducedMotion } from '../../lib/gsap'
import { R_PATH } from '../../components/RMark'
import { TLink, scrollToHash } from '../../components/Transition'
import { LiquidCta } from '../../components/LiquidCta'
import { WIDE, TALL, CUT_1, CUT_2, INTRO_END, at, camera, inOut, sine, outCubic, outQuint, type Layout } from './connectedScene'
import '../../styles/connected.css'

/*
  "Everything connects": requests travel into the RIMOV hub and leave it as finished actions.
  A short film on the visitor's scroll: close on the way in, cut to the way out, pull back to the whole picture.
  Without scripts or with reduced motion the finished picture is simply there.
*/

const PAGE = 'M7 3.5h7.5L19 8v12.5H5V8.5zM5 8.5h3.5V5M9 13h6M12.5 16.5H15'
const CHAT = 'M12 4c5 0 8.5 3 8.5 7.6S17 19.4 12 19.4H4l1.2-3.1C4 15 3.5 13.5 3.5 11.6 3.5 7 7 4 12 4zM9 10h4.5M9 13.5h7'
const ink = (d: string) => <svg viewBox="0 0 24 24" className="cx-i"><path d={d} /></svg>

const CARDS: { t: string; s: string; icon: ReactNode }[] = [
  { t: 'ליד חדש', s: 'טופס מהאתר', icon: ink(PAGE) },
  { t: 'פנייה מלקוח', s: 'הודעה נכנסת', icon: ink(CHAT) },
  { t: 'חשבונית חדשה', s: 'מסמך שהועלה', icon: ink(PAGE) },
  { t: 'תשלום התקבל', s: 'עדכון אוטומטי', icon: ink(CHAT) },
  { t: 'עדכון ה-CRM', s: 'איש קשר נוצר', icon: <svg viewBox="0 0 24 24"><g fill="none" stroke="#ff5a1f" strokeWidth="2.2"><circle cx="14.5" cy="14" r="4" /><path d="m11.5 11.3-6-5M14.5 10V5M11.8 17l-3 2.8" /></g><g fill="#ff5a1f"><circle cx="5" cy="5.8" r="2" /><circle cx="14.5" cy="4.2" r="1.7" /><circle cx="8.3" cy="20.2" r="1.6" /></g></svg> },
  { t: 'מייל ללקוח', s: 'התשובה נשלחה', icon: <svg viewBox="0 0 24 24"><path fill="#4285f4" d="M3 19V7.5l4 3V19z" /><path fill="#34a853" d="M17 19v-8.5l4-3V19z" /><path fill="#fbbc04" d="M17 5.8 19 4.6c1-.5 2 .2 2 1.4v1.5l-4 3z" /><path fill="#c5221f" d="M7 10.5l-4-3V6c0-1.2 1-1.9 2-1.4l2 1.2z" /><path fill="#ea4335" d="M7 5.8l5 3.8 5-3.8v4.7l-5 3.8-5-3.8z" /></svg> },
  { t: 'עדכון לצוות', s: 'הודעה ב-Slack', icon: <svg viewBox="0 0 24 24" fill="none" strokeWidth="4.3" strokeLinecap="round"><path stroke="#36c5f0" d="M9.7 5v0M5 9.7h4.7" /><path stroke="#2eb67d" d="M19 9.7v0M14.3 5v4.7" /><path stroke="#ecb22e" d="M14.3 19v0M19 14.3h-4.7" /><path stroke="#e01e5a" d="M5 14.3v0M9.7 19v-4.7" /></svg> },
  { t: 'משימה חדשה', s: 'נוספה לפרויקט', icon: <svg viewBox="0 0 24 24" fill="none" strokeWidth="3.4" strokeLinejoin="round"><defs><linearGradient id="cx-t1"><stop stopColor="#ff4fa3" /><stop offset="1" stopColor="#ffb52e" /></linearGradient><linearGradient id="cx-t2"><stop stopColor="#8b5cff" /><stop offset="1" stopColor="#43b7ff" /></linearGradient></defs><path stroke="url(#cx-t1)" d="m6 10.5 6-5.3 6 5.3" /><path stroke="url(#cx-t2)" d="M5.5 15.5c3.5 4.7 9.5 4.7 13 0" /></svg> },
]

/** How bright each card of a side is; afterwards the light moves on to the next one. */
const LIGHT = [[0.4, 1, 0.68, 0.38], [0.4, 0.68, 1, 0.38]]
/** One travelling light is a stack of strokes sharing a head: the overlap makes the tail fade. */
const TAIL = [104, 88, 72, 56, 40, 24], TAIL_SM = [92, 58, 26]
const SPEED = 185

const TITLE = ['כל העסק מתחבר', 'למערכת אחת.']
const TEXT = 'פניות, תשלומים, משימות ולקוחות נכנסים למקום אחד, וכל פעולה מעדכנת את כל השאר.'

function World({ view }: { view: Layout }) {
  const tail = view === TALL ? TAIL_SM : TAIL // a phone draws half the strokes
  const [hx, hy] = view.hub
  return (
    <div className="cx-world" style={{ width: view.w, height: view.h }}>
      <div className="cx-glow" style={{ left: hx, top: hy }} />
      <svg className="cx-lines" width={view.w} height={view.h} viewBox={`0 0 ${view.w} ${view.h}`}>
        {view.lines.map((l, i) => (
          <g key={i} data-line={i}>
            <path className="cx-line" d={l.d} />
            {tail.map((n, k) => <path key={n} className={k === tail.length - 1 ? 'cx-comet cx-comet--tip' : 'cx-comet'} d={l.d} />)}
            {l.ends.map(([x, y], k) => k === l.side
              ? <path key={k} className={`cx-port cx-port--${l.side}`} d={`M${x} ${y - 3.6}a3.6 3.6 0 0 ${l.face > 0 ? 1 : 0} 0 7.2z`} />
              : <circle key={k} className="cx-port cx-port--hub" cx={x} cy={y} r={2.6} />)}
          </g>
        ))}
        <path className="cx-ticks" d={view.ticks} />
      </svg>
      {view.cards.map((b, i) => (
        <div key={i} className={`cx-card cx-card--${i < 4 ? 'in' : 'out'}`} data-card={i} style={{ left: b.x, top: b.y, width: b.w, height: b.h, opacity: LIGHT[i < 4 ? 0 : 1][i % 4] }}>
          <i className="cx-card__icon">{CARDS[i].icon}</i>
          <span className="cx-card__t"><b>{CARDS[i].t}</b><small>{CARDS[i].s}</small></span>
          {i < 4
            ? <svg className="cx-spin" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5" /></svg>
            : <svg className="cx-ok" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7.3" /><path d="m6 9.3 2.1 2 3.9-4.3" /></svg>}
        </div>
      ))}
      <div className="cx-hub" style={{ left: hx - 58, top: hy - 62 }}>
        <svg viewBox="0 0 116 124">
          <path d={R_PATH} fill="#fff" transform="translate(37.5 33) scale(.0445)" />
          <text x="58" y="87" textAnchor="middle" className="cx-hub__name">RIMOV</text>
        </svg>
      </div>
    </div>
  )
}

export function Connected() {
  const root = useRef<HTMLElement>(null)
  const [tall, setTall] = useState(false)
  const view = tall ? TALL : WIDE

  useEffect(() => {
    const mq = matchMedia('(max-width: 999px)')
    const set = () => setTall(mq.matches)
    set()
    mq.addEventListener('change', set)
    return () => mq.removeEventListener('change', set)
  }, [])

  // the picture is drawn at one size and scaled to the space it gets
  useEffect(() => {
    const el = root.current!.querySelector<HTMLElement>('.cx-stage')!
    const fit = () => { el.style.setProperty('--fit', String(el.clientWidth / view.w)); el.style.setProperty('--sh', `${el.offsetHeight}px`) }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [view])

  useGsap(root, () => {
    const el = root.current!
    const $ = <T extends Element>(s: string) => [...el.querySelectorAll<T>(s)]
    const world = $<HTMLElement>('.cx-world')[0], hub = $<HTMLElement>('.cx-hub, .cx-glow')
    const cards = $<HTMLElement>('.cx-card'), spins = $<SVGElement>('.cx-spin')
    const lines = $<SVGGElement>('[data-line]').map((g, i) => {
      const base = g.querySelector<SVGPathElement>('.cx-line')!
      const len = base.getTotalLength()
      return { ...view.lines[i], base, len, dots: [...g.querySelectorAll<SVGElement>('.cx-port')], comets: [...g.querySelectorAll<SVGPathElement>('.cx-comet')], cycle: len + 150, start: ((i * 0.37) % 1) * (len + 150) }
    })
    const pill = $<HTMLElement>('.cx-pill')[0], rows = $<HTMLElement>('.cx-title i'), chars = $<HTMLElement>('.cx-text i')
    const btns = $<HTMLElement>('.cx-btns > *'), grid = $<HTMLElement>('.cx-grid, .cx-frame'), strips = $<HTMLElement>('.cx-strip')

    const tail = tall ? TAIL_SM : TAIL
    const draw = (t: number) => {
      const shot = t < CUT_1 ? 0 : t < CUT_2 ? 1 : 2
      if (!tall) world.style.transform = camera(t)
      // the phone layout shows both halves at once, so the way out simply follows the way in
      const inAt = 0.4, outAt = tall ? 1.7 : CUT_1
      const outCards = tall ? 2.5 : 3.65
      const light = Math.max(0, Math.floor((t - INTRO_END) / 2.4) + 1)

      cards.forEach((c, i) => {
        const side = i < 4 ? 0 : 1, k = i % 4
        const on = !tall && shot !== side && shot !== 2 ? 0 : outCubic(at(t, (side ? outCards : 0.05) + k * 0.11, 0.4))
        const [a, b] = [Math.max(0, light - 1), light].map((n) => LIGHT[side][(((k - n) % 4) + 4) % 4])
        const move = light ? inOut(at(t, INTRO_END + (light - 1) * 2.4, 0.7)) : 1
        c.style.opacity = String(on * (a + (b - a) * move))
      })
      spins.forEach((s, i) => { 
        // a nearly full ring that closes in on itself, as if the request were being read
        const arc = 0.78 - 0.52 * sine(at(t < CUT_2 || tall ? t : t - CUT_2, 0.3, 1.7))
        s.style.transform = `rotate(${t * 150 + i * 40}deg)`; s.style.strokeDasharray = `${34.6 * arc} 99`
      })
      const glow = tall ? outCubic(at(t, 1, 0.7)) : shot ? 1 : outCubic(at(t, 0.35, 0.55))
      hub.forEach((h) => { h.style.opacity = String(glow) })

      lines.forEach((l) => {
        const hidden = !tall && shot !== l.side && shot !== 2
        const again = !tall && shot === 2 && l.side === 1
        const p = hidden ? 0 : again ? sine(at(t, 5.35 + l.delay, 1.1)) : shot === 2 && !tall ? 1 : sine(at(t, (l.side ? outAt - 0.1 : inAt - 0.15) + l.delay, l.side ? 1.05 : 0.85))
        l.base.style.strokeDasharray = p >= 1 ? 'none' : `${l.len * p} 9999`
        l.base.style.opacity = p > 0 ? '' : '0'
        l.dots.forEach((d, k) => { d.style.opacity = hidden ? '0' : String(k === 0 ? glow : at(p, l.side ? 0.92 : 0.9, 0.08) || (l.side ? 0 : glow)) })
        const live = hidden ? 0 : at(t, l.side ? outCards + 0.45 : 1.4, 0.4) * at(p, 0.9, 0.1)
        const head = (t * SPEED + l.start) % l.cycle
        l.comets.forEach((c, k) => {
          const from = Math.max(0, head - tail[k]), size = Math.min(l.len, head) - from
          c.style.opacity = live && size > 0 ? String(live * (k === tail.length - 1 ? 1 : tall ? 0.5 : 0.36)) : '0'
          if (size > 0) c.style.strokeDasharray = `0 ${from} ${size} 9999`
        })
      })

      // the words: on a phone they simply stand above it
      const w = tall ? 99 : t
      pill.style.opacity = String(at(w, 6.45, 0.35)); pill.style.transform = `translateY(${10 * (1 - outCubic(at(w, 6.45, 0.45)))}px)`
      rows.forEach((r, i) => { r.style.transform = `translateY(${112 * (1 - outQuint(at(w, 6.5 + i * 0.32, 0.75)))}%)` })
      chars.forEach((c, i) => { c.style.opacity = String(at(w, 6.95 + i * 0.022, 0.12)) })
      // the way in opens last, once the whole picture is standing
      btns.forEach((b, i) => { const q = at(t, (tall ? 4.5 : 9.9) + i * 0.3, 0.6), e = outCubic(q); b.style.opacity = String(q); b.style.transform = `translateY(${34 * (1 - e)}px) scale(${0.86 + 0.14 * e})`; b.style.visibility = q ? '' : 'hidden' })
      grid.forEach((g) => { g.style.opacity = String(at(w, 6.6, 0.8)) })
      strips.forEach((s) => { s.style.clipPath = `inset(0 0 0 ${100 * (1 - inOut(at(w, 6.5, 0.8)))}%)` })
    }

    if (prefersReducedMotion()) return

    // the scroll is the clock of the film: it runs forwards and backwards with the visitor
    const clock = { t: 0 }
    draw(0)
    const run = gsap.to(clock, {
      t: tall ? 5.4 : 11.4, ease: 'none', onUpdate: () => draw(clock.t),
      scrollTrigger: tall
        ? { trigger: el.querySelector('.cx-rail')!, start: 'top 70%', end: 'bottom 85%', scrub: scrub() }
        : { trigger: el.querySelector('.cx-track')!, start: 'top 70%', end: 'bottom bottom', scrub: scrub() },
    })
    return () => { run.scrollTrigger?.kill(); run.kill() }
  }, [view])

  const acts = (
    <div className="cx-btns">
      <LiquidCta onClick={() => scrollToHash('#contact')}>בואו נחבר את העסק</LiquidCta>
      <TLink to="/demo" className="cx-btn">לנסות את הדמו</TLink>
    </div>
  )
  return (
    <section className="cx" ref={root} aria-labelledby="cx-title">
      <div className="cx-track"><div className="cx-hold">
      <div className="cx-strip" aria-hidden="true" />
      <div className="cx-grid" aria-hidden="true" />
      <div className="cx-frame" aria-hidden="true" />
      <div className="cx-pic">
      <div className="cx-head">
        <p className="cx-pill">חיבורים ואוטומציות</p>
        <h2 className="cx-title" id="cx-title">{TITLE.map((l) => <span key={l}><i>{l}</i> </span>)}</h2>
        <p className="cx-text"><span className="cx-sr">{TEXT}</span><span aria-hidden="true">{TEXT.split(' ').map((word, i) => <span key={i} className="cx-word">{[...word].map((c, k) => <i key={k}>{c}</i>)}</span>).flatMap((n) => [n, ' '])}</span></p>
        {!tall && acts}
      </div>
      <div className="cx-rail"><div className="cx-stage" aria-hidden="true" style={{ aspectRatio: `${view.w} / ${view.h}` }}><div className="cx-fit"><World key={tall ? 't' : 'w'} view={view} /></div></div></div>
      {tall && acts}
      </div>
      <div className="cx-strip cx-strip--end" aria-hidden="true" />
      </div></div>
    </section>
  )
}

