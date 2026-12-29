import { useEffect, useRef, useState, type FormEvent } from 'react'
import type Matter from 'matter-js'
import { TLink } from '../../components/Transition'
import { site } from '../../config/site'
import { SERVICE_PAGES } from '../../data/content-links'
import { PROJECT_TYPES, type ProjectType, type TierKey } from '../../data/packages'
import { useCopy } from '../../data/live-copy'

/*
  Contact + footer — ported 1:1 from saraweizman.co.il (footer#contact, main.js FOOT).
  Markup, class names, CSS (styles/sara.css) and the Matter.js pill physics follow the
  original. RIMOV's own details replace Sara's name, phone, e-mail and lead endpoint.
*/

const FOOTER_PILLS: { label?: string; kind?: 'solid' | 'chip' | 'sticker'; icon?: 'plus' | 'star'; dark?: boolean; href?: string }[] = [
  { label: 'אתרים', kind: 'solid' }, { label: 'מערכות' }, { label: 'אסטרטגיה' }, { kind: 'chip', icon: 'plus' }, { label: 'קוד נקי' },
  { label: 'עיצוב' }, { kind: 'chip', icon: 'star', dark: true }, { label: 'פיתוח' }, { label: 'טכנולוגיה שגדלה איתכם' }, { kind: 'sticker', label: "LET'S TALK · RIMOV", href: '#contact' },
]
const ICONS = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 4v16M4 12h16"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1.200 6 4 8.800 10 10-6 1.200-8.800 4-10 10-1.200-6-4-8.800-10-10 6-1.200 8.800-4 10-10z"/></svg>',
}
const ARR = <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 12 4 4M4 10.500V4h6.500" /></svg>

function replay(el: Element, th: number, onIn: () => void, onOut?: () => void) {
  th = Math.min(th, 0.18)
  let inside = false
  const io = new IntersectionObserver((es) => {
    const e = es[0]
    if (e.isIntersecting && e.intersectionRatio >= th * 0.98) { if (!inside) { inside = true; onIn() } }
    else if (!e.isIntersecting && inside) { inside = false; onOut?.() }
  }, { threshold: [0, th] })
  io.observe(el)
  return io
}

/** The falling pills need a physics engine: it is fetched when the footer is a couple of screens away. */
function useFoot(root: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    let undo = () => {}, off = false
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      void import('matter-js').then((m) => { if (!off && root.current) undo = setupFoot(root.current, m.default) })
    }, { rootMargin: '200% 0px' })
    io.observe(root.current!)
    return () => { off = true; io.disconnect(); undo() }
  }, [root])
}

function setupFoot(footer: HTMLElement, Matter: typeof import('matter-js')) {
    const $ = <T extends Element>(s: string) => footer.querySelector<T>(s)!
    const cta = $<HTMLElement>('.f-cta'), panel = $<HTMLElement>('.f-panel'), play = $<HTMLElement>('.f-play'), word = $<HTMLElement>('.f-word'), go2 = $<HTMLElement>('.f-go')
    const { Engine, Bodies, Body, Composite, Sleeping } = Matter
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
    const ctx = document.createElement('canvas').getContext('2d')!
    const ios: IntersectionObserver[] = []

    let ci = 0
    word.querySelectorAll<HTMLElement>('.w').forEach((w) => {
      const t = w.textContent || ''
      w.textContent = ''
      ;[...t].forEach((c) => {
        const s = document.createElement('span')
        s.className = 'ch'
        s.style.setProperty('--i', String(ci++))
        s.style.setProperty('--cs', ((Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.random() * 0.016)).toFixed(3) + 'em')
        s.innerHTML = `<i>${c}</i>`
        w.appendChild(s)
      })
    })
    const chars = [...word.querySelectorAll<HTMLElement>('.ch')]

    type Pill = { el: HTMLElement; def: (typeof FOOTER_PILLS)[number]; body: Matter.Body | null; w: number; h: number; live: boolean; flip?: boolean; dragged?: boolean }
    const pills: Pill[] = FOOTER_PILLS.map((p) => {
      const el = document.createElement(p.href ? 'a' : 'span')
      el.className = 'f-pill' + (p.kind ? ' ' + p.kind : '') + (p.dark ? ' dark' : '')
      if (p.href) { (el as HTMLAnchorElement).href = p.href; (el as HTMLAnchorElement).draggable = false }
      if (p.kind === 'chip') { el.innerHTML = ICONS[p.icon!]; el.setAttribute('aria-hidden', 'true') }
      else if (p.kind === 'sticker') {
        el.setAttribute('aria-label', 'ליצירת קשר')
        el.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true"><defs><path id="fStick" d="M60 60 m-43 0 a43 43 0 1 1 86 0 a43 43 0 1 1 -86 0"/></defs>
        <text><textPath href="#fStick" textLength="266">${p.label}  ✦ </textPath></text>
        <path d="M70 70 50 50M50 65V50h15" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      } else el.innerHTML = `<span class="lbl">${p.label}</span>`
      play.appendChild(el)
      return { el, def: p, body: null, w: 0, h: 0, live: false }
    })

    let engine: Matter.Engine | null = null, W = 0, H = 0, built = false, revealed = false, dropped = false, gen = 0, acc = 0
    const STEP = 1000 / 60, MAX_V = 26, MAX_W = 0.35
    const rnd = (() => { let s = 23; return () => (s = (s * 16807) % 2147483647, (s - 1) / 2147483646) })()
    let grab: { p: Pill; c: Matter.Constraint; id: number; moved: number; x: number; y: number } | null = null

    function build() {
      const mobile = matchMedia('(max-width: 600px)').matches // SW_TRY.footOneLine
      gen++; acc = 0
      if (grab) { grab.p.el.classList.remove('grab'); grab = null }
      W = play.clientWidth
      word.style.setProperty('--word-size', '100px'); word.style.setProperty('--word-y', '0px')
      const widest = Math.max(...[...word.querySelectorAll('.w')].map((w) => w.getBoundingClientRect().width))
      const rg = document.createRange(); rg.selectNodeContents(word)
      const full = mobile ? widest : rg.getBoundingClientRect().width
      const size = (100 * (W * (mobile ? 0.94 : 0.975))) / full // SW_TRY.footFull
      word.style.setProperty('--word-size', ((size / innerWidth) * 100).toFixed(3) + 'vw')
      play.style.setProperty('--pill-h', (mobile ? 44 : Math.round(Math.min(60, Math.max(48, W * 0.042)))) + 'px')
      play.style.setProperty('--pill-f', (mobile ? 15 : Math.round(Math.min(21, Math.max(17, W * 0.0146)))) + 'px')
      play.style.setProperty('--stick', (mobile ? 92 : Math.round(Math.min(132, Math.max(104, W * 0.092)))) + 'px')
      const pr0 = play.getBoundingClientRect()
      const boxes = chars.map((s) => {
        const cs = getComputedStyle(s)
        ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`
        const m = ctx.measureText(s.textContent || ''), r = s.getBoundingClientRect()
        const fa = m.fontBoundingBoxAscent, fd = m.fontBoundingBoxDescent, padTop = parseFloat(cs.paddingTop) || 0
        const lineH = r.height - padTop, base = r.top + padTop + (lineH - (fa + fd)) / 2 + fa
        return { l: r.left - m.actualBoundingBoxLeft - pr0.left, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, t: base - m.actualBoundingBoxAscent - pr0.top, b: base + m.actualBoundingBoxDescent - pr0.top, base: base - pr0.top }
      })
      const top = Math.min(...boxes.map((b) => b.t)), wordH = Math.max(...boxes.map((b) => b.base)) - top
      const cut = wordH * 0.5 * 0.2
      const air = mobile ? 250 : Math.min(280, Math.max(200, W * 0.165))
      H = Math.round(air + wordH - cut)
      play.style.setProperty('--play-h', H + 'px')
      const shift = air - top
      word.style.setProperty('--word-y', shift + 'px')
      boxes.forEach((b) => { b.t += shift; b.b += shift })
      engine = Engine.create({ enableSleeping: true })
      engine.gravity.y = 1.15
      const statics = boxes.map((b) => Bodies.rectangle(b.l + b.w / 2, (b.t + H + 60) / 2, Math.max(4, b.w * 0.96), Math.max(10, H + 60 - b.t), { isStatic: true, friction: 0.7 }))
      statics.push(Bodies.rectangle(W / 2, H + 60, W * 3, 120, { isStatic: true, friction: 0.8 }), Bodies.rectangle(-40, H / 2 - 400, 80, H + 1600, { isStatic: true }), Bodies.rectangle(W + 40, H / 2 - 400, 80, H + 1600, { isStatic: true }), Bodies.rectangle(W / 2, -1300, W * 3, 80, { isStatic: true }))
      Composite.add(engine.world, statics)
      pills.forEach((p) => {
        p.el.style.transform = ''
        p.w = p.el.offsetWidth; p.h = p.el.offsetHeight
        const round = p.def.kind === 'chip' || p.def.kind === 'sticker'
        const opts = { restitution: 0.28, friction: 0.45, frictionAir: 0.012, density: 0.0016 }
        p.body = round ? Bodies.circle(0, 0, p.w / 2, opts) : Bodies.rectangle(0, 0, p.w, p.h, { ...opts, chamfer: { radius: p.h / 2 - 1 } })
        p.live = false; p.el.classList.remove('live')
      })
      built = true; dropped = false
      if (reduceMotion) settleStatic(); else if (revealed) drop()
    }
    function drop() {
      if (dropped || !built) return
      dropped = true
      const g = gen
      pills.forEach((p, k) => {
        setTimeout(() => {
          if (g !== gen || !engine || !p.body) return
          const x = W * (0.12 + 0.76 * ((k * 0.37 + rnd() * 0.2) % 1))
          Body.setPosition(p.body, { x, y: -80 - rnd() * 60 })
          Body.setAngle(p.body, (rnd() - 0.5) * 1.4)
          Body.setVelocity(p.body, { x: (rnd() - 0.5) * 5, y: 2 + rnd() * 3 })
          Body.setAngularVelocity(p.body, (rnd() - 0.5) * 0.16)
          Composite.add(engine.world, p.body)
          p.live = true; p.el.classList.add('live')
        }, 620 + k * 170)
      })
    }
    function settleStatic() {
      let x = 24, y = 24
      pills.forEach((p) => {
        if (x + p.w > W - 24) { x = 24; y += p.h + 12 }
        p.el.classList.add('live'); p.el.style.transform = `translate3d(${x}px, ${y}px, 0)`; x += p.w + 12
      })
    }
    let on = false, running = false, last2 = 0, stopped = false
    function frame(now: number) {
      if (!on || reduceMotion || stopped || !engine) { running = false; return }
      acc += Math.min(50, now - (last2 || now)); last2 = now
      let steps = 0
      for (; acc >= STEP && steps < 3;) {
        Engine.update(engine, STEP); acc -= STEP; steps++
        pills.forEach((p) => {
          if (!p.live || !p.body) return
          const b = p.body, v = b.velocity, sp = Math.hypot(v.x, v.y)
          if (sp > MAX_V) Body.setVelocity(b, { x: (v.x / sp) * MAX_V, y: (v.y / sp) * MAX_V })
          if (Math.abs(b.angularVelocity) > MAX_W) Body.setAngularVelocity(b, Math.sign(b.angularVelocity) * MAX_W)
        })
      }
      if (steps === 3) acc = 0
      pills.forEach((p) => {
        if (!p.live || !p.body) return
        const b = p.body
        if (b.position.y > H + 300 || b.position.x < -200 || b.position.x > W + 200) { Body.setPosition(b, { x: W * (0.2 + rnd() * 0.6), y: -80 }); Body.setVelocity(b, { x: 0, y: 2 }) }
        p.el.style.transform = `translate3d(${(b.position.x - p.w / 2).toFixed(1)}px, ${(b.position.y - p.h / 2).toFixed(1)}px, 0) rotate(${b.angle.toFixed(3)}rad)`
        const up = Math.cos(b.angle) < -0.15
        if (up !== p.flip && (up ? Math.cos(b.angle) < -0.3 : Math.cos(b.angle) > 0.3)) { p.flip = up; p.el.classList.toggle('flip', up) }
      })
      requestAnimationFrame(frame)
    }

    // SW_TRY.pills = "push": the cursor nudges pills it passes through
    let px: number | null = null, py = 0
    const onPlayMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || reduceMotion) return
      const r = play.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
      if (px !== null) {
        const vx = Math.max(-40, Math.min(40, x - px)), vy = Math.max(-40, Math.min(40, y - py))
        pills.forEach((p) => {
          if (!p.live || !p.body) return
          const dx = p.body.position.x - x, dy = p.body.position.y - y, reach = Math.max(p.w, p.h) * 0.6 + 30, d = Math.hypot(dx, dy)
          if (d > reach) return
          const k = 1 - d / reach
          Sleeping.set(p.body, false)
          Body.setVelocity(p.body, { x: Math.max(-5, Math.min(5, p.body.velocity.x + vx * 0.1 * k)), y: Math.max(-4, Math.min(5, p.body.velocity.y + vy * 0.1 * k - 0.35 * k)) })
          Body.setAngularVelocity(p.body, Math.max(-0.08, Math.min(0.08, p.body.angularVelocity + vx * 0.0012 * k)))
        })
      }
      px = x; py = y
    }
    const onPlayLeave = () => { px = null }
    play.addEventListener('pointermove', onPlayMove, { passive: true })
    play.addEventListener('pointerleave', onPlayLeave)

    // touch: tap the play area to kick nearby pills
    const onPlayDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' || reduceMotion || (e.target as Element).closest('.f-pill')) return
      const r = play.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top
      pills.forEach((p) => {
        if (!p.live || !p.body) return
        const dx = p.body.position.x - x, dy = p.body.position.y - y, d = Math.hypot(dx, dy)
        if (d > 220) return
        const k = 1 - d / 220
        Sleeping.set(p.body, false)
        Body.setVelocity(p.body, { x: p.body.velocity.x + (dx / (d || 1)) * 5 * k + (rnd() - 0.5) * 2, y: -6 - 6 * k - rnd() * 2 })
        Body.setAngularVelocity(p.body, (rnd() - 0.5) * 0.25 * k)
      })
    }
    play.addEventListener('pointerdown', onPlayDown)
    pills.forEach((p) => {
      p.el.addEventListener('click', (e) => { if (p.dragged || p.el.getAttribute('href') === '#') e.preventDefault(); p.dragged = false })
      p.el.addEventListener('dragstart', (e) => e.preventDefault())
    })

    // magnetic send button + light that follows the cursor
    const onCtaMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const r = cta.getBoundingClientRect()
      cta.style.setProperty('--mx', e.clientX - r.left + 'px'); cta.style.setProperty('--my', e.clientY - r.top + 'px')
      const g = go2.getBoundingClientRect(), dx = e.clientX - (g.left + g.width / 2), dy = e.clientY - (g.top + g.height / 2), d = Math.hypot(dx, dy), reach = g.width * 1.3
      go2.style.transform = d < reach && !reduceMotion ? `translate(${(dx * 0.16).toFixed(1)}px, ${(dy * 0.16).toFixed(1)}px)` : ''
    }
    const onCtaLeave = () => { go2.style.transform = '' }
    cta.addEventListener('pointermove', onCtaMove, { passive: true })
    cta.addEventListener('pointerleave', onCtaLeave)
    // concept.js: the send square matches the note column's height on desktop. Capped by the card's width:
    // a taller note would otherwise widen the square, which narrows the note and makes it taller still
    const note = $<HTMLElement>('.f-cta-note')
    const fit = () => { if (innerWidth > 900) go2.style.setProperty('--go-size', Math.min(note.offsetHeight, cta.clientWidth * .34) + 'px'); else go2.style.removeProperty('--go-size') }
    const ro = new ResizeObserver(fit); ro.observe(note); fit()
    ios.push(replay(cta, 0.05, () => cta.style.setProperty('--rv', '1'), () => cta.style.setProperty('--rv', '0')))
    ios.push(replay(panel, 0.22, () => panel.style.setProperty('--rv', '1'), () => panel.style.setProperty('--rv', '0')))

    let rvT = 0
    word.classList.add('pre-rv')
    const showName = () => {
      word.classList.remove('pre-rv'); word.classList.add('is-rv')
      clearTimeout(rvT); rvT = window.setTimeout(() => word.classList.add('rv-done'), 1500)
      word.style.setProperty('--rv', '1'); panel.style.setProperty('--rv', '1')
      revealed = true
      if (!reduceMotion) drop()
    }
    const hideName = () => {
      clearTimeout(rvT); word.classList.remove('is-rv', 'rv-done'); word.classList.add('pre-rv'); word.style.setProperty('--rv', '0')
      revealed = false
      if (!reduceMotion && built) build()
    }
    let shown = false
    word.style.setProperty('--rv', '0')
    const check = () => {
      const pr = play.getBoundingClientRect()
      const atEnd = pr.top < innerHeight * 0.8 || scrollY >= document.documentElement.scrollHeight - innerHeight - 40
      const gone = pr.top > innerHeight * 2
      if (atEnd && !shown) { shown = true; showName() } else if (gone && shown) { shown = false; hideName() }
    }
    addEventListener('scroll', check, { passive: true })
    check()
    if (reduceMotion) { cta.style.setProperty('--rv', '1'); panel.style.setProperty('--rv', '1'); revealed = true }
    const pio = new IntersectionObserver((es) => { on = es[0].isIntersecting; if (on && !running && built) { running = true; last2 = 0; requestAnimationFrame(frame) } }, { rootMargin: '10% 0px' })
    pio.observe(play); ios.push(pio)
    let lw = innerWidth, rz = 0
    const onResize = () => { if (innerWidth !== lw) { lw = innerWidth; clearTimeout(rz); rz = window.setTimeout(build, 220) } }
    addEventListener('resize', onResize)
    ;(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(() => {
      if (stopped) return
      build()
      if (on && !running) { running = true; last2 = 0; requestAnimationFrame(frame) }
    }))

    return () => {
      stopped = true
      ios.forEach((i) => i.disconnect()); ro.disconnect()
      removeEventListener('scroll', check); removeEventListener('resize', onResize)
      play.removeEventListener('pointermove', onPlayMove); play.removeEventListener('pointerleave', onPlayLeave); play.removeEventListener('pointerdown', onPlayDown)
      cta.removeEventListener('pointermove', onCtaMove); cta.removeEventListener('pointerleave', onCtaLeave)
      pills.forEach((p) => p.el.remove())
      clearTimeout(rvT); clearTimeout(rz)
    }
}

export function SaraFooter() {
  const root = useRef<HTMLElement>(null)
  useFoot(root)
  const [msg, setMsg] = useState('')
  const sending = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const wa = site.whatsapp
  const { form: t, tiers } = useCopy()
  // chosen on a plan card: shown above the fields, sent with the lead, and can be changed or removed here
  const [plan, setPlan] = useState<{ type: ProjectType; plan: TierKey } | null>(null)
  const planName = plan ? `RIMOV ${tiers.find((p) => p.key === plan.plan)!.name}` : ''
  const typeName = plan ? PROJECT_TYPES.find((t) => t.key === plan.type)!.label : ''

  // a service card's button pre-fills which service the visitor asked about
  useEffect(() => {
    const onService = (e: Event) => {
      const what = form.current?.elements.namedItem('what') as HTMLInputElement | null
      if (what) what.value = String((e as CustomEvent).detail || '')
      setPlan(null)
    }
    const onPlan = (e: Event) => { setPlan((e as CustomEvent).detail); setMsg('') }
    addEventListener('rimov:service', onService)
    addEventListener('rimov:plan', onPlan)
    return () => { removeEventListener('rimov:service', onService); removeEventListener('rimov:plan', onPlan) }
  }, [])

  async function send(ev?: FormEvent) {
    ev?.preventDefault()
    const f = form.current!
    const name = (f.elements.namedItem('name') as HTMLInputElement)
    const phone = (f.elements.namedItem('phone') as HTMLInputElement)
    const need = (f.elements.namedItem('what') as HTMLInputElement).value.trim()
    const what = plan ? [`מסלול: ${planName}`, `סוג הפרויקט: ${typeName}`, need && `הצורך: ${need}`].filter(Boolean).join('\n') : need
    const okPhone = /^[\d\s+()-]{9,}$/.test(phone.value.trim())
    name.setAttribute('aria-invalid', String(!name.value.trim()))
    phone.setAttribute('aria-invalid', String(!okPhone))
    if (!name.value.trim() || !okPhone) {
      setMsg(name.value.trim() ? 'בדקו את מספר הטלפון.' : 'רק שם, ונמשיך.')
      ;(name.value.trim() ? phone : name).focus()
      return
    }
    const mail = (f.elements.namedItem('email') as HTMLInputElement | null)?.value.trim() ?? ''
    if (mail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(mail)) return setMsg('בדקו את כתובת המייל.')
    if (site.contactEndpoint) {
      if (sending.current) return
      sending.current = true
      setMsg('שולחים…')
      try {
        const website = (f.elements.namedItem('website') as HTMLInputElement).value
        const res = await fetch(site.contactEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name.value.trim(), phone: phone.value.trim(), email: mail, message: what, website, source: plan ? `מסלול ${planName} · ${typeName}` : 'טופס תחתון', attribution: (window as unknown as { rimovAttribution?: () => unknown }).rimovAttribution?.() }) })
        const j = await res.json().catch(() => ({ ok: false }))
        if (!res.ok || !j.ok) throw new Error(String(res.status))
        window.dispatchEvent(new Event('rimov:lead'))
        setMsg(t.success)
        f.reset()
        setPlan(null)
      } catch { setMsg('השליחה נכשלה, והפרטים נשארו בטופס. אפשר לנסות שוב בעוד רגע.') }
      finally { sending.current = false }
      return
    }
    if (wa) {
      window.open(`${wa}?text=${encodeURIComponent(`היי, אני ${name.value.trim()} (${phone.value.trim()})${what ? ` – ${what}` : ''}`)}`, '_blank', 'noopener')
      return
    }
    setMsg('הטופס עדיין לא מחובר למערכת שליחה, ולכן הפרטים לא נשלחו.')
  }

  const direct = [
    site.email && <li key="m"><a href={`mailto:${site.email}`} dir="ltr">{site.email}</a></li>,
    wa && <li key="w"><a href={wa} target="_blank" rel="noopener noreferrer">וואטסאפ</a></li>,
    site.phone && <li key="p"><a href={`tel:${site.phone.replace(/[^+\d]/g, '')}`} dir="ltr">{site.phone}</a></li>,
  ].filter(Boolean)

  return (
    <div className="sw">
      <footer className="site-footer" id="contact" ref={root}>
        <div className="f-cta" data-hdr="#141414">
          <div className="f-cta-main">
            <h2 className="f-cta-he" aria-label={`${t.line1} ${t.line2}`}><span><i>{t.line1}</i></span><span><i>{t.line2}</i></span></h2>
          </div>
          <div className="f-cta-note">
            <b>{t.title}</b>
            <p>{t.text}</p>
            <form className="f-form" noValidate ref={form} onSubmit={send}>
              {plan && (
                <div className="f-plan" role="group" aria-label="המסלול שבחרתם">
                  <span className="f-plan__name"><b className="en">{planName}</b><button type="button" onClick={() => setPlan(null)} aria-label="הסרת המסלול מהפנייה"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button></span>
                  <span className="f-plan__types">
                    {PROJECT_TYPES.map((t) => <button key={t.key} type="button" aria-pressed={plan.type === t.key} onClick={() => setPlan({ ...plan, type: t.key })}>{t.label}</button>)}
                  </span>
                </div>
              )}
              <label><span className="sw-sr">{t.name}</span><input name="name" autoComplete="name" placeholder={t.name} required /></label>
              <label><span className="sw-sr">{t.phone}</span><input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder={t.phone} required /></label>
              {t.askEmail && <label className="wide"><span className="sw-sr">{t.email}</span><input name="email" type="email" inputMode="email" autoComplete="email" placeholder={t.email} dir="auto" /></label>}
              <label className="wide"><span className="sw-sr">{plan ? 'מה אתם צריכים? (לא חובה)' : t.what}</span><input name="what" placeholder={plan ? 'מה אתם צריכים? (לא חובה)' : t.what} /></label>
              <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', insetInlineStart: '-9999px', width: 1, height: 1, opacity: 0 }} />
              <p className="f-msg" aria-live="polite">{msg}</p>
              <p className="f-note">{!site.contactEndpoint && wa ? 'הפרטים נשלחים אלינו בוואטסאפ, רק כדי לחזור אליכם. מסירתם מרצון. ' : 'הפרטים נשמרים במערכת שלנו ומשמשים רק כדי לחזור אליכם. מסירתם מרצון. '}<TLink to="/privacy">מדיניות פרטיות</TLink></p>
              <button type="submit" hidden />
            </form>
          </div>
          <a className="f-go" href="#contact" onClick={(e) => { e.preventDefault(); send() }} aria-label="שליחה">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 19 5 5M5 16V5h11" /></svg>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 19 5 5M5 16V5h11" /></svg>
            <span className="f-go-t" aria-hidden="true">שליחה</span>
          </a>
        </div>

        <div className="f-panel">
          <div className="f-cols">
            <div className="f-tagcol"><p className="f-tag"><span>טכנולוגיה שנבנית</span> סביב העסק שלכם.</p></div>
            <nav className="f-col" aria-label="ניווט תחתון">
              <h3>ניווט</h3>
              <ul>
                <li><TLink to="/">בית</TLink></li>
                <li><TLink to="/work">פרויקטים</TLink></li>
                <li><TLink to="/#services">שירותים</TLink></li>
                <li><TLink to="/#about">אודות</TLink></li>
                <li><TLink to="/#process">התהליך</TLink></li>
                <li><TLink to="/#faq">שאלות</TLink></li>
              </ul>
            </nav>
            <div className="f-col">
              <h3>פרטי קשר</h3>
              <ul>{direct.length ? direct : <li><a href="#contact">טופס יצירת קשר</a></li>}</ul>
            </div>
            <div className="f-links">
              <a href="#contact"><span className="row"><span>דברו איתנו</span> <i aria-hidden="true">{ARR}</i></span><small>מתחילים משיחה קצרה</small></a>
              <TLink to="/work"><span className="row">לכל הפרויקטים <i aria-hidden="true">{ARR}</i></span><small>אתרי תדמית, חנויות ומערכות</small></TLink>
            </div>
          </div>
          <nav className="f-more" aria-label="שירותים ומדריכים">
            <TLink to="/about">מי אנחנו</TLink>
            {SERVICE_PAGES.map((s) => <TLink key={s.path} to={s.path}>{s.name}</TLink>)}
            <TLink to="/guides">מדריכים</TLink>
            {site.googleReview && <a href={site.googleReview} target="_blank" rel="noopener noreferrer">ביקורת ב־Google</a>}
            {site.social.instagram && <a href={site.social.instagram} target="_blank" rel="me noopener noreferrer">אינסטגרם</a>}
            {site.social.tiktok && <a href={site.social.tiktok} target="_blank" rel="me noopener noreferrer">טיקטוק</a>}
            {site.social.facebook && <a href={site.social.facebook} target="_blank" rel="me noopener noreferrer">פייסבוק</a>}
            {site.social.linkedin && <a href={site.social.linkedin} target="_blank" rel="me noopener noreferrer">לינקדאין</a>}
          </nav>
          <div className="f-play">
            <p className="f-word" aria-hidden="true"><span className="w">RIMOV</span></p>
          </div>
        </div>

        <div className="f-bar">
          <div className="f-right"><ul><li>© {new Date().getFullYear()} רימוב טכנולוגיה (<span dir="ltr">RIMOV Technologies</span>)</li></ul></div>
          <div className="f-left"><ul><li><TLink to="/privacy">מדיניות פרטיות</TLink></li><li><TLink to="/accessibility">הצהרת נגישות</TLink></li><li><button type="button" className="f-cookie" data-cookie-open>העדפות עוגיות</button></li></ul></div>
        </div>
        <p className="foot__made"><span>עיצוב ופיתוח על ידי</span><a href="https://rimov-technologies.com/" aria-label="לאתר של מעצבי ומפתחי האתר, רימוב טכנולוגיה (RIMOV Technologies)"><img src="/assets/brand/rimov-credit-white.webp" width="640" height="204" alt="רימוב טכנולוגיה, RIMOV Technologies" loading="lazy" /></a></p>
      </footer>
    </div>
  )
}
