import { useEffect, useRef, useState, type ReactNode } from 'react'
import { gsap, MQ_DESKTOP, MQ_MOBILE } from '../../lib/gsap'
import { scrub } from '../../lib/film'
import { useGsap } from '../../lib/useGsap'
import { RMark } from '../../components/RMark'

/* the eight interface illustrations around the robot. r = right of the robot (the start side in RTL), l = left */
type Shot = { key: string; label: string; src: string; w: number; h: number; alt: string; side: 'r' | 'l' }
const SHOTS: Shot[] = [
  { key: 'leads', label: 'ניהול לידים', src: '/media/home/robot/leads.webp', w: 1038, h: 623, side: 'r', alt: 'המחשת ממשק: ניהול לידים, משפך לידים נכנסים' },
  { key: 'customers', label: 'ספריית לקוחות', src: '/media/home/robot/customers.webp', w: 1000, h: 584, side: 'r', alt: 'המחשת ממשק: ספריית לקוחות עם פרטי לקוח וציר פעילות' },
  { key: 'tasks', label: 'משימות ותהליכים', src: '/media/home/robot/tasks.webp', w: 722, h: 400, side: 'r', alt: 'המחשת ממשק: משימות ותהליכי עבודה' },
  { key: 'calendar', label: 'ניהול יומן ותורים', src: '/media/home/robot/calendar.webp', w: 972, h: 624, side: 'r', alt: 'המחשת ממשק: לוח זמנים ופגישות מסונכרן ליומן' },
  { key: 'automations', label: 'אוטומציות עסקיות', src: '/media/home/robot/automations.webp', w: 968, h: 602, side: 'l', alt: 'המחשת ממשק: כלל אוטומציה לסינון וסיווג לידים' },
  { key: 'integrations', label: 'חיבורים בין מערכות', src: '/media/home/robot/integrations.webp', w: 1401, h: 807, side: 'l', alt: 'המחשת ממשק: חיבורים בין מערכות ואפליקציות עסקיות' },
  { key: 'reports', label: 'דוחות ונתונים', src: '/media/home/robot/reports.webp', w: 998, h: 626, side: 'l', alt: 'המחשת ממשק: דוחות ונתונים' },
  { key: 'custom', label: 'מערכות מותאמות אישית', src: '/media/home/robot/custom-systems.webp', w: 1447, h: 936, side: 'l', alt: 'המחשת ממשק: מערכת מותאמת אישית' },
]

/** The points of light travel along the lines at the pace of the scroll. */
const sparks = (tl: gsap.core.Timeline, els: Element[], at: number, len: number) => els.forEach((el, i) => {
  const t = at + i * len * 0.05
  tl.fromTo(el, { offsetDistance: '0%' }, { offsetDistance: '100%', duration: len * 0.6, ease: 'sine.inOut' }, t)
    .fromTo(el, { opacity: 0 }, { opacity: 1, duration: len * 0.08 }, t).to(el, { opacity: 0, duration: len * 0.08 }, t + len * 0.55)
})

type Wire = { d: string; len: number }

/** an element's layout position inside the stage, ignoring any transform on it */
function at(el: HTMLElement, stage: HTMLElement) {
  let x = 0, y = 0, n: HTMLElement | null = el
  while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight }
}

/*
  Connected systems. A black frame; the RIMOV robot stands in the middle as a line drawing.
  Desktop (sticky stage, scrubbed): light reaches the robot and the drawing becomes the rendered figure; then, one at a
  time, a thin rounded line grows out from behind the robot and an interface illustration travels out of the robot along
  it and settles beside it, four on each side. When all eight are out, small points of light run along every line.
  Phones and tablets: the same sticky stage, and the robot keeps its desktop presence: it stands on the bottom edge at
  the full width of the frame. Two pairs of illustrations open above it and two beside its head, never over it.
  The illustrations are images of interfaces: examples, not client data, and the section says so.
*/
export function RobotConnected({ title, text }: { title?: ReactNode; text?: string }) {
  const root = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const [wires, setWires] = useState<Record<string, Wire>>({})
  const [box, setBox] = useState({ w: 1, h: 1 })

  // wires are measured from the real layout, so they follow any screen size
  useEffect(() => {
    const st = stage.current
    if (!st) return
    const measure = () => {
      const fig = st.querySelector<HTMLElement>('.rb2__fig')
      if (!fig) return
      const f = at(fig, st)
      const next: Record<string, Wire> = {}
      const rows: Record<string, number> = { r: 0, l: 0 }
      SHOTS.forEach((sh) => {
        const el = st.querySelector<HTMLElement>(`.rb3__shot--${sh.key}`)
        if (!el) return
        const b = at(el, st)
        const row = rows[sh.side]++
        // from behind the robot's body (the svg sits under the figure), spread down the torso so lines never bunch up
        const small = matchMedia('(max-width: 1023px)').matches
        // on phones two pairs sit above the robot and two beside its head, so their lines start behind the head and the neck
        const above = small && row < 2
        const ax = f.x + f.w * (0.5 + (sh.side === 'r' ? 1 : -1) * (above ? 0.075 - row * 0.04 : 0.08))
        const ay = f.y + f.h * (small ? [0.1, 0.1, 0.37, 0.43][row] : 0.4 + row * 0.085)
        // on phones the line meets the image at its inner edge, beside the picture (above its caption)
        const img = el.querySelector('img')
        const bx = sh.side === 'r' ? b.x - (small ? 3 : 6) : b.x + b.w + (small ? 3 : 6)
        const by = small && img ? b.y + img.offsetHeight / 2 : b.y + b.h / 2
        const k = Math.abs(bx - ax) * 0.55
        const c1x = ax + (sh.side === 'r' ? k : -k), c2x = bx + (sh.side === 'r' ? -k : k)
        // to the pictures above, the line rises out of the head and bends into the picture's edge
        const d = above
          ? `M${ax.toFixed(1)},${ay.toFixed(1)} C${ax.toFixed(1)},${(by + (ay - by) * 0.45).toFixed(1)} ${ax.toFixed(1)},${by.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`
          : `M${ax.toFixed(1)},${ay.toFixed(1)} C${c1x.toFixed(1)},${ay.toFixed(1)} ${c2x.toFixed(1)},${by.toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`
        const tmp = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        tmp.setAttribute('d', d)
        next[sh.key] = { d, len: Math.ceil(tmp.getTotalLength()) }
      })
      setBox({ w: st.offsetWidth, h: st.offsetHeight })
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

  const ready = Object.keys(wires).length === SHOTS.length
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
          trigger: q('.rb2__track')[0], start: 'top 70%', end: 'bottom bottom', scrub: scrub(), invalidateOnRefresh: true,
          onUpdate: (s) => st.classList.toggle('is-live', s.progress > 0.9),
        },
      })
      tl.fromTo(fig, { yPercent: 8, scale: 0.92 }, { yPercent: 0, scale: 1, duration: 2.2, ease: 'power2.out' }, 0)
        .fromTo(q('.rb2__lines'), { opacity: 0.35 }, { opacity: 1, duration: 1.2 }, 0)
        .fromTo(q('.rb2__spot'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 1.6 }, 0.8)
        .to(q('.rb2__lines'), { autoAlpha: 0, duration: 1 }, 1.8)
        .fromTo(q('.rb2__robot, .rb2__rim'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.1 }, 1.7)
        .fromTo(q('.rb2__emblem'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }, 2.6)
      // alternate sides, top to bottom, so the robot fills out evenly
      const order = ['leads', 'automations', 'customers', 'integrations', 'tasks', 'reports', 'calendar', 'custom']
      order.forEach((key, i) => {
        const t = 3 + i * 0.72
        const el = q(`.rb3__shot--${key}`)[0] as HTMLElement
        const f = at(fig, st), b = at(el, st)
        const dx = f.x + f.w / 2 - (b.x + b.w / 2), dy = f.y + f.h * 0.48 - (b.y + b.h / 2)
        tl.fromTo(q(`.rb2__wire--${key}`), { strokeDashoffset: wires[key].len }, { strokeDashoffset: 0, duration: 1, ease: 'power2.inOut' }, t)
          .fromTo(el,
            { x: dx, y: dy, z: -300, scale: 0.18, autoAlpha: 0 },
            { x: 0, y: 0, z: 0, scale: 1, autoAlpha: 1, duration: 1.15, ease: 'power3.out', immediateRender: true }, t + 0.2)
          .fromTo(q(`.rb2__end--${key}`), { scale: 0 }, { scale: 1, duration: 0.3 }, t + 0.9)
      })
      sparks(tl, q('.rb2__spark'), 8.6, 3.4)
    })
    mm.add(MQ_MOBILE, () => {
      // the same composition and the same hold as desktop, scaled down: the robot resolves as the section arrives, the stage
      // stays on screen, and the lines grow out of it one at a time with the illustrations travelling out along them;
      // once all eight are out, points of light travel along the lines
      if (!ready) return
      const st = stage.current!
      const fig = q('.rb2__fig')[0] as HTMLElement
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: q('.rb2__track')[0], start: 'top 60%', end: 'bottom bottom', scrub: scrub(), invalidateOnRefresh: true,
          onUpdate: (s) => st.classList.toggle('is-live', s.progress > 0.9),
        },
      })
      tl.fromTo(q('.rb2__lines'), { opacity: 0.4 }, { opacity: 1, duration: 0.6 }, 0)
        .fromTo(q('.rb2__spot'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.8 }, 0.4)
        .to(q('.rb2__lines'), { autoAlpha: 0, duration: 0.6 }, 0.9)
        .fromTo(q('.rb2__robot, .rb2__rim'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6 }, 0.8)
        .fromTo(q('.rb2__emblem'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, 1.3)
      const order = ['leads', 'automations', 'customers', 'integrations', 'tasks', 'reports', 'calendar', 'custom']
      order.forEach((key, i) => {
        const t = 1.6 + i * 0.45
        const el = q(`.rb3__shot--${key}`)[0] as HTMLElement
        const f = at(fig, st), b = at(el, st)
        const dx = f.x + f.w / 2 - (b.x + b.w / 2), dy = f.y + f.h * 0.45 - (b.y + b.h / 2)
        tl.fromTo(q(`.rb2__wire--${key}`), { strokeDashoffset: wires[key].len }, { strokeDashoffset: 0, duration: 0.7, ease: 'power2.inOut' }, t)
          .fromTo(el,
            { x: dx, y: dy, z: -200, scale: 0.2, autoAlpha: 0 },
            { x: 0, y: 0, z: 0, scale: 1, autoAlpha: 1, duration: 0.8, ease: 'power3.out', immediateRender: true }, t + 0.15)
          .fromTo(q(`.rb2__end--${key}`), { scale: 0 }, { scale: 1, duration: 0.2 }, t + 0.6)
      })
      sparks(tl, q('.rb2__spark'), 5.3, 2.2)
    })
  }, [ready])

  return (
    <section className="h2s rb2" id="connected" ref={root} aria-labelledby="rb2-title" data-noflow>
      <div className="rb2__frame on-dark">
        <header className="rb2__head">
          <p className="shd__eyebrow en"><i aria-hidden="true" />Connected systems</p>
          <h2 className="shd__title" id="rb2-title">{title ?? <>כשהכל בעסק <strong>מתחבר.</strong></>}</h2>
          <p className="rb2__sub">{text ?? 'לידים, לקוחות, משימות ונתונים שעוברים ממקום למקום בלי העתקה ידנית. אנחנו בונים את החיבורים האלה, כך שהעסק עובד כמו מערכת אחת.'}</p>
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
              {SHOTS.map((sh) => wires[sh.key] && (
                <path key={sh.key} className={`rb2__wire rb2__wire--${sh.key}`} d={wires[sh.key].d} style={{ strokeDasharray: wires[sh.key].len }} />
              ))}
            </svg>
            {SHOTS.map((sh) => wires[sh.key] && (
              <span key={sh.key} className={`rb2__spark rb2__end--${sh.key}`} style={{ offsetPath: `path('${wires[sh.key].d}')` }} aria-hidden="true" />
            ))}

            <div className="rb2__figbox">
              <div className="rb2__fig" aria-hidden="true">
                <span className="rb2__spot" />
                <span className="rb2__floor" />
                <div className="rb2__tilt">
                  <div className="rb2__breathe">
                    <img className="rb2__lines" src="/media/systems/robot-lines.webp" alt="איור קווי של הרובוט של רימוב" width={1086} height={1448} loading="lazy" decoding="async" />
                    <img className="rb2__robot" src="/media/systems/robot.webp" srcSet="/media/systems/robot-640.webp 640w, /media/systems/robot.webp 1086w" sizes="(max-width: 760px) 340px, 520px" alt="הרובוט של רימוב, המחשה למערכות מחוברות" width={1086} height={1448} loading="lazy" decoding="async" />
                    <span className="rb2__rim" />
                    <span className="rb2__emblem"><RMark /></span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rb3__shots">
              <span className="rb3__spine" aria-hidden="true"><i /></span>
              {(['r', 'l'] as const).map((side) => (
                <ul key={side} className={`rb3__col rb3__col--${side}`}>
                  {SHOTS.filter((sh) => sh.side === side).map((sh) => (
                    <li key={sh.key} className={`rb3__shot rb3__shot--${sh.key}`}>
                      <img src={sh.src} width={sh.w} height={sh.h} alt={sh.alt} loading="lazy" decoding="async" draggable={false} />
                      <span className="rb3__cap" aria-hidden="true">{sh.label}</span>
                    </li>
                  ))}
                </ul>
              ))}
            </div>
          </div>
        </div>
        <p className="rb2__note">המחשות של ממשקים. השמות, החברות והנתונים בהן לדוגמה בלבד ואינם נתונים של לקוחות.</p>
      </div>
    </section>
  )
}
