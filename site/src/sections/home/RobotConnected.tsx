import { useEffect, useRef, useState, type ReactNode } from 'react'
import { gsap, MQ_DESKTOP, MQ_MOBILE } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { RMark } from '../../components/RMark'
import { Bolt, Chart, Check, Globe, Layers, Users } from '../../components/Icons'
import { NODES, type NodeKey } from '../../data/home'

const ICON: Record<NodeKey, ReactNode> = {
  leads: <Users />, crm: <Layers />, tasks: <Check />, auto: <Bolt />, data: <Chart />,
  custom: <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><path d="M3.5 9h17M9 9v10.5" /></svg>,
  sync: <Globe />,
}
/** Which side of the robot each card sits on (right = start in RTL). Four on one side, three on the other, like the reference. */
const SIDE: Record<NodeKey, 'r' | 'l'> = { leads: 'r', crm: 'r', tasks: 'r', custom: 'r', auto: 'l', data: 'l', sync: 'l' }

type Wire = { d: string; len: number }

/*
  Connected systems. A black frame; the RIMOV robot stands in the middle as a line drawing.
  Desktop (sticky stage, scrubbed): light reaches the robot and the drawing becomes the rendered figure, then one wire
  at a time draws out of it and a system card follows the wire into place, until all seven are connected and small
  points of light run along every line. The robot breathes and turns slightly toward the pointer.
  Phones: no sticky stage — the robot resolves as it crosses the screen, cards arrive in a grid below.
  The robot is the existing 2D render with a line-art pass (no 3D model exists); depth here is layered 2.5D.
*/
export function RobotConnected() {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [wires, setWires] = useState<Record<string, Wire>>({})
  const [box, setBox] = useState({ w: 1, h: 1 })

  // wires are measured from the real layout, so they follow any screen size
  useEffect(() => {
    const st = stage.current
    if (!st) return
    const measure = () => {
      if (!matchMedia('(min-width: 1024px)').matches) return
      const fig = st.querySelector<HTMLElement>('.rb2__fig')
      if (!fig) return
      const W = st.offsetWidth, H = st.offsetHeight
      const box0 = fig.parentElement!
      const fx = box0.offsetLeft + fig.offsetLeft, fw = fig.offsetWidth
      const next: Record<string, Wire> = {}
      NODES.forEach((n) => {
        const card = st.querySelector<HTMLElement>(`.rb2__node--${n.key}`)
        if (!card) return
        const side = SIDE[n.key]
        // each wire runs straight out from behind the figure (the svg sits under the robot), so lines never cross
        // the body or each other
        const bx = side === 'r' ? card.offsetLeft : card.offsetLeft + card.offsetWidth
        const by = card.offsetTop + card.offsetHeight / 2
        const ax = fx + fw * (side === 'r' ? 0.56 : 0.44)
        const d = `M${ax},${by} L${bx},${by}`
        next[n.key] = { d, len: Math.ceil(Math.abs(bx - ax)) }
      })
      setBox({ w: W, h: H })
      setWires(next)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(st)
    return () => ro.disconnect()
  }, [])

  // pointer: the robot turns a few degrees toward the cursor, light follows
  useEffect(() => {
    const el = root.current
    if (!el || !matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return
    const fig = el.querySelector<HTMLElement>('.rb2__tilt')
    if (!fig) return
    const rx = gsap.quickTo(fig, 'rotateX', { duration: 1.2, ease: 'power3.out' })
    const ry = gsap.quickTo(fig, 'rotateY', { duration: 1.2, ease: 'power3.out' })
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const nx = (e.clientX - r.left) / r.width - 0.5, ny = (e.clientY - r.top) / r.height - 0.5
      ry(nx * 9); rx(-ny * 5)
      fig.style.setProperty('--lx', `${50 + nx * 60}%`)
      fig.style.setProperty('--ly', `${30 + ny * 40}%`)
    }
    const leave = () => { rx(0); ry(0) }
    el.addEventListener('pointermove', move, { passive: true })
    el.addEventListener('pointerleave', leave)
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave) }
  }, [])

  const ready = Object.keys(wires).length === NODES.length
  useGsap(root, () => {
    const q = gsap.utils.selector(root)
    const mm = gsap.matchMedia()
    mm.add(MQ_DESKTOP, () => {
      if (!ready) return
      const st = stage.current!
      const fig = q('.rb2__fig')[0] as HTMLElement
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: q('.rb2__track')[0], start: 'top 70%', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true,
          onUpdate: (s) => st.classList.toggle('is-live', s.progress > 0.86),
        },
      })
      tl.fromTo(fig, { yPercent: 8, scale: 0.92 }, { yPercent: 0, scale: 1, duration: 2.2, ease: 'power2.out' }, 0)
        .fromTo(q('.rb2__lines'), { opacity: 0.35 }, { opacity: 1, duration: 1.2 }, 0)
        .fromTo(q('.rb2__spot'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 1.6 }, 0.8)
        .to(q('.rb2__lines'), { autoAlpha: 0, duration: 1 }, 1.8)
        .fromTo(q('.rb2__robot, .rb2__rim'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.1 }, 1.7)
        .fromTo(q('.rb2__emblem'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }, 2.6)
      NODES.forEach((n, i) => {
        const at = 3 + i * 0.78
        const card = q(`.rb2__node--${n.key}`)[0] as HTMLElement
        const fx0 = (fig.parentElement as HTMLElement).offsetLeft + fig.offsetLeft
        const fy0 = (fig.parentElement as HTMLElement).offsetTop + fig.offsetTop
        const fromX = fx0 + fig.offsetWidth / 2 - (card.offsetLeft + card.offsetWidth / 2)
        const fromY = fy0 + fig.offsetHeight * 0.5 - (card.offsetTop + card.offsetHeight / 2)
        tl.fromTo(q(`.rb2__wire--${n.key}`), { strokeDashoffset: wires[n.key].len }, { strokeDashoffset: 0, duration: 0.9, ease: 'power1.inOut' }, at)
          .fromTo(card, { x: fromX * 0.55, y: fromY * 0.55, scale: 0.6, autoAlpha: 0, filter: 'blur(8px)' }, { x: 0, y: 0, scale: 1, autoAlpha: 1, filter: 'blur(0px)', duration: 1.1, ease: 'power3.out' }, at + 0.35)
          .fromTo(q(`.rb2__end--${n.key}`), { scale: 0 }, { scale: 1, duration: 0.3 }, at + 0.85)
      })
      tl.set({}, {}, 10)
    })
    mm.add(MQ_MOBILE, () => {
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: q('.rb2__fig')[0], start: 'top 80%', end: 'center 40%', scrub: 0.4 } })
        .fromTo(q('.rb2__lines'), { opacity: 0.4 }, { opacity: 1, duration: 0.6 }, 0)
        .to(q('.rb2__lines'), { autoAlpha: 0, duration: 0.6 }, 0.9)
        .fromTo(q('.rb2__robot, .rb2__rim'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 0.8)
        .fromTo(q('.rb2__spot'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 0.8)
      ;(q('.rb2__node') as HTMLElement[]).forEach((el, i) => {
        gsap.fromTo(el, { y: 26, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, delay: (i % 2) * 0.08, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%', once: true } })
      })
    })
  }, [ready])

  return (
    <section className="h2s rb2" id="connected" ref={root} aria-labelledby="rb2-title" data-noflow>
      <div className="rb2__frame on-dark">
        <header className="rb2__head">
          <p className="shd__eyebrow en"><i aria-hidden="true" />Connected systems</p>
          <h2 className="shd__title" id="rb2-title">כשהכל בעסק <strong>מתחבר.</strong></h2>
          <p className="rb2__sub">לידים, לקוחות, משימות ונתונים שעוברים ממקום למקום בלי העתקה ידנית. אנחנו בונים את החיבורים האלה, כך שהעסק עובד כמו מערכת אחת.</p>
        </header>
        <div className="rb2__track">
          <div className="rb2__stage" ref={stage}>
            <svg className="rb2__wires" viewBox={`0 0 ${box.w} ${box.h}`} width={box.w} height={box.h} aria-hidden="true">
              <defs>
                <linearGradient id="rb2-wire" x1="0" x2="1">
                  <stop offset="0" stopColor="#fff" stopOpacity=".1" />
                  <stop offset=".5" stopColor="#fff" stopOpacity=".42" />
                  <stop offset="1" stopColor="#fff" stopOpacity=".18" />
                </linearGradient>
              </defs>
              {NODES.map((n) => wires[n.key] && (
                <g key={n.key}>
                  <path className={`rb2__wire rb2__wire--${n.key}`} d={wires[n.key].d} style={{ strokeDasharray: wires[n.key].len }} />
                </g>
              ))}
            </svg>
            {NODES.map((n, i) => wires[n.key] && (
              <span key={n.key} className={`rb2__spark rb2__end--${n.key}`} style={{ offsetPath: `path('${wires[n.key].d}')`, animationDelay: `${i * -0.53}s` }} aria-hidden="true" />
            ))}

            <div className="rb2__figbox">
              <div className="rb2__fig" aria-hidden="true">
                <span className="rb2__spot" />
                <span className="rb2__floor" />
                <div className="rb2__tilt">
                  <div className="rb2__breathe">
                    <img className="rb2__lines" src="/media/systems/robot-lines.webp" alt="" width={1086} height={1448} loading="lazy" decoding="async" />
                    <img className="rb2__robot" src="/media/systems/robot.webp" alt="" width={1086} height={1448} loading="lazy" decoding="async" />
                    <span className="rb2__rim" />
                    <span className="rb2__emblem"><RMark /></span>
                  </div>
                </div>
              </div>
            </div>

            <ul className="rb2__nodes">
              {NODES.map((n) => (
                <li key={n.key} className={`rb2__node rb2__node--${n.key} is-${SIDE[n.key]}`}>
                  <span className="rb2__ic">{ICON[n.key]}</span>
                  <span className="rb2__nt">
                    <b>{n.title}</b>
                    <span className="rb2__line"><i className="rb2__dot" aria-hidden="true" />{n.line}</span>
                    <small>{n.meta}</small>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="rb2__note">הכרטיסים ממחישים סוגי פעולות שמערכת כזו מבצעת. הם אינם נתונים של לקוחות.</p>
      </div>
    </section>
  )
}
