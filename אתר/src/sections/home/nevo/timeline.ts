import { gsap } from '../../../lib/gsap'

/*
  One master timeline drives the whole demo, so it can be paused, resumed, rebuilt on resize and looped without drift.
  Everything that is text, a number or an on/off state lives in one plain object (S); paint() writes only what changed.
  Motion is transform / opacity; the end state of the loop is exactly its first frame.
*/

export type Mode = 'desk' | 'tab' | 'phone'
/** Width of the design space each composition is drawn in; 1 unit = stage width / this. */
export const SPACE: Record<Mode, number> = { desk: 1400, tab: 860, phone: 390 }
export const modeFor = (w: number): Mode => (w >= 1180 ? 'desk' : w >= 680 ? 'tab' : 'phone')

/** In design units, from each window's resting place in CSS. main: focus → composition. The others: where they come out of. */
const COMP = {
  desk: { main: { x: 16, y: 58, scale: 0.8 }, ai: { x: 108, y: -66 }, tasks: { x: 300, y: 130 }, reports: { x: -260, y: 90 } },
  tab: { main: { x: 0, y: 36, scale: 0.8 }, ai: { x: 30, y: -134 }, tasks: { x: 130, y: 210 }, reports: { x: -130, y: 200 } },
  phone: { main: { x: 0, y: 56, scale: 0.86 }, ai: { x: -11, y: -164 }, tasks: { x: 8, y: 120 }, reports: { x: -8, y: 130 } },
}

const initial = () => ({
  rev: 0, clients: 0, leads: 0, deals: 0, goal: 0, c1: 6, c2: 5,
  q1: 0, q2: 0, q3: 0, sub: 0, tot: 0, runs: 124, s1: 14, s2: 10, s3: 6, s4: 4, srcT: 34, quotes: 18,
  // typed text, in letters
  ask: 0, reply: 0, op0: 0, op1: 0, op2: 0, op3: 0, chat: 0,
  // states
  nav: 0, menuQuote: 0, autoOn: 0, quoteTask: 0, open1: 0, open2: 0, calNew: 0,
})
type State = ReturnType<typeof initial>
const NUMS = ['rev', 'clients', 'leads', 'deals', 'goal', 'c1', 'c2', 'q1', 'q2', 'q3', 'sub', 'tot', 'runs', 's1', 's2', 's3', 's4', 'srcT', 'quotes'] as const
const TYPED = ['ask', 'reply', 'op0', 'op1', 'op2', 'op3', 'chat'] as const
const FLAGS = ['menuQuote', 'autoOn', 'quoteTask', 'open1', 'open2', 'calNew'] as const

export function buildTimeline(stage: HTMLElement, mode: Mode) {
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => stage.querySelector<T>(s)
  const $$ = (s: string) => gsap.utils.toArray<HTMLElement>(s, stage)
  const el = (k: string) => `[data-el="${k}"]`
  const u = stage.clientWidth / SPACE[mode]
  const C = COMP[mode]
  const main = $('.nv-main')!, ai = $('.nv-ai')!, tasks = $('.nv-tasks')!, reports = $('.nv-reports')!, cur = $('.nv-cur')!

  /* ── painting the state ── */
  const S: State = initial()
  const last: Partial<Record<string, number>> = {}
  const nums = NUMS.map((k) => [k, $$(`[data-num="${k}"]`)] as const)
  const typed = TYPED.map((k) => [k, $(`[data-type="${k}"]`)!] as const)
  const flags = FLAGS.map((k) => [k, $$(`[data-flag="${k}"]`)] as const)
  const navs = $$('[data-nav]'), tabs = $$('[data-tab]')
  const paint = () => {
    for (const [k, els] of nums) {
      const v = Math.round(S[k])
      if (last[k] === v) continue
      last[k] = v
      els.forEach((e) => { e.textContent = v.toLocaleString('en-US') })
    }
    for (const [k, box] of typed) {
      const v = Math.round(S[k])
      if (last[k] === v) continue
      last[k] = v
      for (let i = 0; i < box.children.length; i++) {
        const want = i < v ? (i === v - 1 && (k === 'ask' || v < box.children.length) ? 'on cur' : 'on') : ''
        if (box.children[i].className !== want) box.children[i].className = want
      }
    }
    for (const [k, els] of flags) {
      const v = S[k] > 0.5 ? 1 : 0
      if (last[k] === v) continue
      last[k] = v
      els.forEach((e) => e.classList.toggle('is-on', !!v))
    }
    const n = Math.round(S.nav)
    if (last.nav !== n) {
      last.nav = n
      navs.forEach((e) => e.classList.toggle('is-on', +e.dataset.nav! === n))
      tabs.forEach((e) => e.classList.toggle('is-on', e.dataset.tab === (n === 3 ? 'deals' : n === 8 ? 'auto' : 'dash')))
    }
  }

  /* ── geometry: layout boxes, so transforms in flight never skew a measurement ── */
  const box = (e: HTMLElement) => {
    let x = 0, y = 0, n: HTMLElement | null = e
    while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null }
    return { x, y, w: e.offsetWidth, h: e.offsetHeight }
  }
  const seen = (sel: string) => $$(sel).find((e) => e.offsetWidth > 0) ?? main
  const at = (sel: string, dx = 0.5, dy = 0.6) => { const b = box(seen(sel)); return { x: b.x + b.w * dx, y: b.y + b.h * dy } }
  /** A window opens from the thing that opened it. */
  const originFrom = (panel: string, trigger: string) => {
    const p = box($(panel)!), t = at(trigger, 0.5, 0.5)
    return `${t.x - p.x}px ${t.y - p.y}px`
  }

  const tl = gsap.timeline({ paused: true, repeat: -1, onUpdate: paint, defaults: { ease: 'power3.out', duration: 0.5, immediateRender: false } })
  const to = (k: Partial<State>, t: number, duration = 0.5, ease = 'power2.out') => tl.to(S, { ...k, duration, ease }, t)
  const flag = (k: Partial<State>, t: number) => tl.to(S, { ...k, duration: 0.01, ease: 'none' }, t)
  const type = (k: (typeof TYPED)[number], t: number, duration: number) => tl.to(S, { [k]: $(`[data-type="${k}"]`)!.children.length, duration, ease: 'none' }, t)
  const move = (sel: string, t: number, duration = 0.5, dx?: number, dy?: number) => tl.to(cur, { ...at(sel, dx, dy), duration, ease: 'power3.inOut' }, t)
  const click = (sel: string, t: number) => {
    const e = seen(sel)
    tl.to('.nv-cur__a', { scale: 0.82, duration: 0.09, ease: 'power2.out' }, t).to('.nv-cur__a', { scale: 1, duration: 0.22 }, t + 0.09)
      .fromTo('.nv-cur__r', { scale: 0.2, autoAlpha: 0.5 }, { scale: 1, autoAlpha: 0, duration: 0.45, ease: 'power2.out' }, t + 0.04)
    if (e !== main) tl.to(e, { scale: 0.95, duration: 0.1, ease: 'power2.out' }, t).to(e, { scale: 1, duration: 0.28 }, t + 0.1)
  }
  const open = (sel: string, trigger: string, t: number) => {
    const transformOrigin = originFrom(sel, trigger)
    tl.fromTo(sel, { autoAlpha: 0, scale: 0.55, transformOrigin }, { autoAlpha: 1, scale: 1, transformOrigin, duration: 0.48, ease: 'expo.out' }, t)
  }
  const close = (sel: string, t: number) => tl.to(sel, { autoAlpha: 0, scale: 0.96, duration: 0.2, ease: 'power2.in' }, t)
  const veil = (o: number, t: number) => tl.to(el('veil'), { autoAlpha: o, duration: 0.35, ease: 'power1.out' }, t)
  const swap = (a: string, b: string, t: number) => tl.to(el(a), { autoAlpha: 0, y: -0.5 * 10 * u, duration: 0.16, ease: 'power2.in' }, t).fromTo(el(b), { autoAlpha: 0, y: 0.6 * 10 * u }, { autoAlpha: 1, y: 0, duration: 0.3 }, t + 0.12)

  /* ── first frame ── */
  const rowH = (k: string) => { const li = $$(`[data-roll="${k}"] > li`).find((e) => e.offsetHeight > 0); return li ? li.offsetHeight : 0 }
  const rolls = ['feed', 'todo', 'docs', 'open']
  rolls.forEach((k) => tl.set(`[data-roll="${k}"]`, { y: -rowH(k) }, 0))
  const roll = (k: string, t: number) => tl.to(`[data-roll="${k}"]`, { y: 0, duration: 0.6, ease: 'power3.inOut' }, t)
  const aiPop = { x: C.ai.x * u, y: C.ai.y * u }
  tl.set([el('menu'), el('note'), el('lead'), el('rec'), el('quote'), el('auto'), el('veil'), el('badge'), el('autoBadge'), el('dealToast'), el('title-deals'), '[data-page="deals"]', el('leadT2'), el('leadB2'), el('leadF2'), el('leadG2'), el('qT2'), el('qView'), el('aiQ'), el('think'), el('aiR'), el('qNew'), '.nv-chat', '[data-op]', '.nv-slot', '.nv-tip'], { autoAlpha: 0 }, 0)
    .set(main, { x: 0, y: 0, scale: 1 }, 0)
    .set(ai, { ...aiPop, autoAlpha: 0, scale: 0.5 }, 0)
    .set(tasks, { x: C.tasks.x * u, y: C.tasks.y * u, scale: 0.84, autoAlpha: 0 }, 0)
    .set(reports, { x: C.reports.x * u, y: C.reports.y * u, scale: 0.84, autoAlpha: 0 }, 0)
    .set(cur, { ...at('.nv-gantt, .nv-rev', 0.4, 0.9), autoAlpha: 0 }, 0)

  /* ── 0 · the dashboard builds itself ── */
  tl.fromTo('.nv-main .nv-in', { autoAlpha: 0, y: 10 * u }, { autoAlpha: 1, y: 0, duration: 0.55, stagger: 0.05 }, 0.05)
    .fromTo('.nv-chart__line', { clipPath: 'inset(-10% 0% -10% 100%)' }, { clipPath: 'inset(-10% 0% -10% 0%)', duration: 1.25, ease: 'power2.inOut' }, 0.35)
    .fromTo('.nv-pt', { scale: 0 }, { scale: 1, duration: 0.35, stagger: 0.17 }, 0.55)
    .fromTo('.nv-ring__fg', { strokeDashoffset: 76 }, { strokeDashoffset: 0, duration: 1.35, ease: 'power2.inOut' }, 0.3)
    .fromTo('.nv-gantt .nv-gbar', { clipPath: 'inset(0% 0% 0% 100% round 99px)' }, { clipPath: 'inset(0% 0% 0% 0% round 99px)', duration: 0.8, stagger: 0.12, ease: 'power3.inOut' }, 0.35)
    .fromTo('.nv-fill', { scaleX: 0 }, { scaleX: 1, duration: 0.9, stagger: 0.08 }, 0.6)
    .fromTo('.nv-bar', { scaleY: 0 }, { scaleY: 1, duration: 0.7, stagger: 0.05 }, 0.55)
  to({ rev: 342800, clients: 128, leads: 34, deals: 48, goal: 76 }, 0.2, 1.15, 'power2.out')
  tl.fromTo('.nv-tip', { autoAlpha: 0, y: 5 * u }, { autoAlpha: 1, y: 0, duration: 0.35 }, 1.5)

  /* ── 1 · a lead comes in ── */
  let t = 1.75
  tl.fromTo(el('badge'), { scale: 0 }, { autoAlpha: 1, scale: 1, duration: 0.3 }, t)
    .fromTo(el('note'), { autoAlpha: 0, y: -8 * u, scale: 0.94, transformOrigin: '20% 0%' }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.4 }, t)
    .to(cur, { autoAlpha: 1, duration: 0.25 }, t)
  open(el('lead'), el('note'), t + 0.5)
  tl.to(el('note'), { autoAlpha: 0, duration: 0.2 }, t + 0.5)
  veil(1, t + 0.5)
  move('[data-t="leadOk"]', t + 0.5, 0.65)
  click('[data-t="leadOk"]', t + 1.25)
  const added = t + 1.36
  swap('leadT1', 'leadT2', added); swap('leadB1', 'leadB2', added); swap('leadF1', 'leadF2', added); swap('leadG1', 'leadG2', added)
  tl.fromTo('.nv-ok i', { scale: 0.3 }, { scale: 1, duration: 0.4, ease: 'expo.out' }, added + 0.14).to(el('badge'), { autoAlpha: 0, scale: 0, duration: 0.2 }, added)
  to({ leads: 35, deals: 49, srcT: 35, s2: 11 }, added + 0.1, 0.25)
  roll('feed', added + 0.1)
  click('[data-t="leadOk"]', t + 2.1)
  tl.to(el('lead'), { autoAlpha: 0, scale: 0.97, duration: 0.18, ease: 'power2.in' }, t + 2.18)
  open(el('rec'), '[data-t="leadOk"]', t + 2.2)
  tl.fromTo('.nv-st', { autoAlpha: 0, y: 8 * u }, { autoAlpha: 1, y: 0, duration: 0.38, stagger: 0.05 }, t + 2.32)
    .fromTo('.nv-st2', { autoAlpha: 0, x: 8 * u }, { autoAlpha: 1, x: 0, duration: 0.34, stagger: 0.1 }, t + 2.55)

  /* ── 2 · a deal moves ── */
  t = 5.1
  move('[data-t="nav-deals"]', t - 0.5, 0.5)
  close(el('rec'), t); veil(0, t)
  click('[data-t="nav-deals"]', t + 0.05)
  const onY = (i: number) => { const a = $(`[data-nav="0"]`)!, b = $(`[data-nav="${i}"]`)!; return b.offsetTop - a.offsetTop }
  const nav = (i: number, at_: number) => { flag({ nav: i }, at_ + 0.06); tl.to('.nv-nav__on', { y: onY(i), duration: 0.42, ease: 'power3.inOut' }, at_) }
  const page = (from: string, dest: string, at_: number) => {
    tl.to(`[data-page="${from}"]`, { autoAlpha: 0, y: -6 * u, duration: 0.18, ease: 'power2.in' }, at_)
      .to(el(`title-${from}`), { autoAlpha: 0, duration: 0.18 }, at_)
      .fromTo(`[data-page="${dest}"]`, { autoAlpha: 0, y: 10 * u }, { autoAlpha: 1, y: 0, duration: 0.42 }, at_ + 0.14)
      .fromTo(el(`title-${dest}`), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, at_ + 0.16)
  }
  nav(3, t + 0.12)
  page('dash', 'deals', t + 0.16)
  tl.fromTo('.nv-deal', { opacity: 0 }, { opacity: 1, duration: 0.35, stagger: 0.025 }, t + 0.32)
  const card = $('[data-deal="nexus"]')!, slot2 = $('[data-slot="1"]')!, slot1 = $('[data-slot="0"]')!
  const a = box(card), b = box(slot2), step = (() => { const cs = $$('[data-deal="0"]'); return cs[0].offsetTop - card.offsetTop })()
  const hand = at('[data-deal="nexus"]', 0.42, 0.55)
  const grab = t + 0.98, drop = grab + 0.92
  move('[data-deal="nexus"]', t + 0.4, 0.5, 0.42, 0.55)
  tl.to('.nv-cur__a', { scale: 0.86, duration: 0.12 }, grab - 0.04)
    .to(card, { scale: 1.035, rotation: 1.2, boxShadow: '0 1px 2px rgba(20,28,50,.06), 0 22px 40px -12px rgba(20,28,50,.34)', duration: 0.22 }, grab)
    .set(card, { zIndex: 5 }, grab)
    .to(slot1, { autoAlpha: 1, duration: 0.2 }, grab + 0.05)
    .to(slot2, { autoAlpha: 1, duration: 0.25 }, grab + 0.3)
    .to(card, { x: b.x - a.x, duration: 0.8, ease: 'power2.inOut' }, grab + 0.1)
    .to(card, { keyframes: { y: [0, 12 * u, b.y - a.y], easeEach: 'sine.inOut' }, duration: 0.8 }, grab + 0.1)
    .to(cur, { x: hand.x + b.x - a.x, duration: 0.8, ease: 'power2.inOut' }, grab + 0.1)
    .to(cur, { keyframes: { y: [hand.y, hand.y + 12 * u, hand.y + b.y - a.y], easeEach: 'sine.inOut' }, duration: 0.8 }, grab + 0.1)
    .to('[data-deal="1"]', { y: step, duration: 0.42, ease: 'power3.inOut', stagger: 0.04 }, grab + 0.34)
    .to('.nv-cur__a', { scale: 1, duration: 0.2 }, drop)
    .to(card, { scale: 1, rotation: 0, boxShadow: '0 1px 2px rgba(20,28,50,.04), 0 0px 0px 0px rgba(20,28,50,0)', borderColor: '#6f86e8', duration: 0.3 }, drop)
    .to([slot1, slot2], { autoAlpha: 0, duration: 0.2 }, drop)
    .to('[data-deal="0"]', { y: -step, duration: 0.42, ease: 'power3.inOut', stagger: 0.04 }, drop + 0.02)
    .fromTo(el('dealToast'), { autoAlpha: 0, y: -8 * u, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.35 }, drop + 0.12)
    .to(el('dealToast'), { autoAlpha: 0, duration: 0.2 }, drop + 0.72)
  flag({ c1: 5, c2: 6 }, drop)

  /* ── 3 · a quote is made ── */
  t = 7.45
  move('[data-t="create"]', t - 0.3, 0.55)
  click('[data-t="create"]', t + 0.3)
  tl.fromTo(el('menu'), { autoAlpha: 0, scale: 0.9, y: -4 * u, transformOrigin: '50% 0%' }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.28 }, t + 0.36)
  move('[data-t="menuQuote"]', t + 0.42, 0.3)
  flag({ menuQuote: 1 }, t + 0.64)
  click('[data-t="menuQuote"]', t + 0.78)
  open(el('quote'), '[data-t="menuQuote"]', t + 0.86)
  tl.to(el('menu'), { autoAlpha: 0, scale: 0.96, duration: 0.18 }, t + 0.86)
  flag({ menuQuote: 0 }, t + 1.1)
  veil(1, t + 0.86)
  tl.fromTo('.nv-qrow', { autoAlpha: 0, x: 8 * u }, { autoAlpha: 1, x: 0, duration: 0.32, stagger: 0.13 }, t + 1.05)
  to({ q1: 35000 }, t + 1.08, 0.4); to({ q2: 19800 }, t + 1.21, 0.4); to({ q3: 10200 }, t + 1.34, 0.4)
  to({ sub: 65000, tot: 76700 }, t + 1.2, 0.65)
  move('[data-t="quoteGo"]', t + 1.2, 0.65)
  click('[data-t="quoteGo"]', t + 1.98)
  swap('qT1', 'qT2', t + 2.08); swap('qEdit', 'qView', t + 2.08)
  tl.fromTo(el('paper'), { y: 16 * u, scale: 0.97 }, { y: 0, scale: 1, duration: 0.5 }, t + 2.2)
    .fromTo(el('qChip'), { autoAlpha: 0, scale: 0.8 }, { autoAlpha: 1, scale: 1, duration: 0.35 }, t + 2.55)

  /* ── 4 · the automation connects itself ── */
  t = 10.85
  move('[data-t="nav-auto"]', t - 0.55, 0.55)
  close(el('quote'), t)
  click('[data-t="nav-auto"]', t + 0.02)
  nav(8, t + 0.08)
  page('deals', 'dash', t + 0.1)
  open(el('auto'), '[data-t="nav-auto"]', t + 0.14)
  ;[0, 1, 2, 3].forEach((k) => {
    const s = t + 0.36 + k * 0.27
    if (k) tl.fromTo(`[data-node="${k}"] .nv-wire i`, { [mode === 'phone' ? 'scaleY' : 'scaleX']: 0 }, { [mode === 'phone' ? 'scaleY' : 'scaleX']: 1, duration: 0.26, ease: 'power2.inOut' }, s - 0.16)
      .fromTo(`[data-node="${k}"] .nv-wire b`, { autoAlpha: 0, [mode === 'phone' ? 'top' : 'right']: '0%' }, { keyframes: { autoAlpha: [0, 1, 1, 0] }, [mode === 'phone' ? 'top' : 'right']: '100%', duration: 0.42, ease: 'power1.inOut' }, t + 1.3 + k * 0.16)
    tl.fromTo(`[data-node="${k}"]`, { opacity: 0.35 }, { opacity: 1, duration: 0.3 }, s)
      .fromTo(`[data-node="${k}"] .nv-node__ok`, { autoAlpha: 0, scale: 0.3 }, { autoAlpha: 1, scale: 1, duration: 0.3, ease: 'expo.out' }, t + 1.36 + k * 0.16)
  })
  flag({ autoOn: 1 }, t + 1.3)
  to({ runs: 125 }, t + 1.9, 0.1)

  /* ── 5 · NEVO AI: typed, sent, thinking, answering ── */
  t = 13
  move('[data-t="launch"]', t - 0.6, 0.6)
  click('[data-t="launch"]', t + 0.04)
  tl.to(el('launch'), { autoAlpha: 0, duration: 0.2 }, t + 0.16)
    .to(ai, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'expo.out' }, t + 0.14)
    .to(cur, { autoAlpha: 0, duration: 0.25 }, t + 0.4)
  close(el('auto'), t + 0.14); veil(0, t + 0.14); nav(0, t + 0.2)
  const typeAt = t + 0.5
  tl.to(el('ph'), { autoAlpha: 0, duration: 0.1 }, typeAt)
  type('ask', typeAt, 1.15)
  const sent = typeAt + 1.35
  tl.to(el('send'), { scale: 0.82, duration: 0.1 }, sent - 0.08).to(el('send'), { scale: 1, duration: 0.3 }, sent + 0.02)
    .to('.nv-ai__typing', { autoAlpha: 0, duration: 0.08 }, sent)
    .to(el('ph'), { autoAlpha: 1, duration: 0.25 }, sent + 0.1)
    .fromTo(el('aiQ'), { autoAlpha: 0, y: 26 * u, scale: 0.96, transformOrigin: '100% 100%' }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.42 }, sent)
    .fromTo(el('think'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 }, sent + 0.3)
  const answer = sent + 1.25
  tl.to(el('think'), { autoAlpha: 0, duration: 0.15 }, answer).to(el('aiR'), { autoAlpha: 1, duration: 0.1 }, answer + 0.1)
  type('reply', answer + 0.1, 0.55)

  /* ── 6 · three windows leave the main one (timing from the reference: ~0.12s apart, long soft landings) ── */
  const out = sent + 0.35
  const fin = { x: C.main.x * u, y: C.main.y * u, scale: C.main.scale }
  tl.to(main, { ...fin, duration: 1.15, ease: 'expo.inOut' }, out)
  if (mode === 'phone') tl.to(main, { height: 372 * u, duration: 1.15, ease: 'expo.inOut' }, out)
  const leave = (w: HTMLElement, at_: number, d: number) => tl.to(w, { autoAlpha: 1, duration: 0.35, ease: 'power1.out' }, at_).to(w, { x: 0, y: 0, scale: 1, duration: d, ease: 'expo.out' }, at_)
  tl.to(ai, { x: 0, y: 0, duration: 1.2, ease: 'expo.inOut' }, out + 0.04)
  leave(tasks, out + 0.5, 1.15)
  leave(reports, out + 0.64, 1.25)
  tl.fromTo('[data-pb]', { scaleY: 0 }, { scaleY: 1, duration: 0.8, stagger: 0.06 }, out + 0.8)
    .fromTo('.nv-pb:not([data-pb])', { scaleY: 0 }, { scaleY: 1, duration: 0.8, stagger: 0.06 }, out + 0.9)
    .fromTo('.nv-srcb', { scaleX: 0 }, { scaleX: 1, duration: 0.8, stagger: 0.08 }, out + 0.8)
    .fromTo('[data-ev]', { clipPath: 'inset(0% 0% 0% 100% round 99px)' }, { clipPath: 'inset(0% 0% 0% 0% round 99px)', duration: 0.8, stagger: 0.12, ease: 'power3.inOut' }, out + 0.7)

  /* every line the assistant writes is something that happens in the other windows */
  const op = (i: number) => answer + 0.8 + i * 0.62
  ;[0, 1, 2, 3].forEach((i) => {
    tl.fromTo(`[data-op="${i}"]`, { autoAlpha: 0, y: 6 * u }, { autoAlpha: 1, y: 0, duration: 0.28 }, op(i))
      .fromTo(`[data-op="${i}"] .nv-chk`, { scale: 0.4 }, { scale: 1, duration: 0.35, ease: 'expo.out' }, op(i) + 0.05)
    type(`op${i}` as 'op0', op(i) + 0.06, 0.42)
  })
  tl.fromTo('.nv-feed li:first-child', { backgroundColor: 'rgba(91,134,245,0)' }, { backgroundColor: 'rgba(91,134,245,.12)', duration: 0.3, yoyo: true, repeat: 1, repeatDelay: 0.5 }, op(0) + 0.25)
  flag({ open2: 1 }, op(0) + 0.3)
  roll('docs', op(1) + 0.2); flag({ quoteTask: 1, open1: 1 }, op(1) + 0.3)
  to({ quotes: 19 }, op(1) + 0.3, 0.1)
  tl.fromTo(el('qNew'), { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1, duration: 0.3 }, op(1) + 0.35)
  roll('todo', op(2) + 0.2); roll('open', op(2) + 0.25); flag({ calNew: 1 }, op(2) + 0.45)
  tl.fromTo(el('autoBadge'), { autoAlpha: 0, scale: 0.3 }, { autoAlpha: 1, scale: 1, duration: 0.35 }, op(3) + 0.3)
  tl.fromTo('.nv-chat', { autoAlpha: 0, y: 6 * u }, { autoAlpha: 1, y: 0, duration: 0.3 }, op(0) + 0.5)
  type('chat', op(0) + 0.75, 1.1)

  /* 7 · everything stays alive, light crosses the glass */
  const hold = op(3) + 0.7
  tl.fromTo('.nv-sheen', { xPercent: 130, opacity: 0 }, { keyframes: { xPercent: [130, 0, -130], opacity: [0, 1, 0] }, duration: 1.7, ease: 'sine.inOut', stagger: 0.14 }, hold - 0.9)
    .to('[data-pb="5"]', { scaleY: 1.06, duration: 0.7, ease: 'sine.inOut' }, hold - 0.6)
    .to(tasks, { y: -5 * u, duration: 1.8, ease: 'sine.inOut' }, hold - 0.6)
    .to(reports, { y: 5 * u, duration: 1.8, ease: 'sine.inOut' }, hold - 0.5)
  const back = hold + 1.5
  // windows keep one bitmap while they change size (no text re-raster per frame), and are redrawn sharp once they land
  const wins = [main, ai, tasks, reports]
  tl.set(wins, { willChange: 'auto' }, 0).set(wins, { willChange: 'transform' }, out - 0.05).set(wins, { willChange: 'auto' }, out + 1.95)
    .set(wins, { willChange: 'transform' }, back - 0.05).set(wins, { willChange: 'auto' }, back + 1.2)

  /* 8 · back to the first frame */
  tl.to(ai, { ...aiPop, scale: 0.9, autoAlpha: 0, duration: 0.6, ease: 'power3.inOut' }, back)
    .to(tasks, { x: C.tasks.x * u, y: C.tasks.y * u, scale: 0.84, duration: 0.85, ease: 'power3.inOut' }, back + 0.05)
    .to(tasks, { autoAlpha: 0, duration: 0.35, ease: 'power1.in' }, back + (mode === 'phone' ? 0.1 : 0.45))
    .to(reports, { x: C.reports.x * u, y: C.reports.y * u, scale: 0.84, duration: 0.85, ease: 'power3.inOut' }, back + 0.12)
    .to(reports, { autoAlpha: 0, duration: 0.35, ease: 'power1.in' }, back + 0.5)
    .to(main, { x: 0, y: 0, scale: 1, duration: 1, ease: 'power3.inOut' }, back + 0.12)
  if (mode === 'phone') tl.to(main, { height: main.offsetHeight, duration: 1, ease: 'power3.inOut' }, back + 0.12)
  tl.to('.nv-main .nv-in', { autoAlpha: 0, duration: 0.4, stagger: 0.02, ease: 'power1.in' }, back + 0.6)
    .to(el('autoBadge'), { autoAlpha: 0, duration: 0.3 }, back + 0.6)
    .to(el('launch'), { autoAlpha: 1, duration: 0.3 }, back + 0.8)

  tl.to({}, { duration: 0.2 }, back + 1.2) // rest on the first frame before the loop turns over

  /* Every element starts the loop in the "from" state of the first tween that will touch it: no flash, no jump. */
  const seenProps = new Map<object, Set<string>>()
  const first = new Map<object, Record<string, unknown>>()
  const tweens = (tl.getChildren(true, true, false) as gsap.core.Tween[]).map((w, i) => ({ w, i })).sort((p, q) => p.w.startTime() - q.w.startTime() || p.i - q.i)
  for (const { w } of tweens) {
    const from = (w.vars.startAt ?? {}) as Record<string, unknown>
    const props = [...Object.keys(w.vars), ...Object.keys((w.vars.keyframes as object | undefined) ?? {})]
    for (const target of w.targets() as object[]) {
      if (target === S) continue
      const done = seenProps.get(target) ?? new Set<string>()
      seenProps.set(target, done)
      for (const k of Object.keys(from)) if (!done.has(k) && !/^(immediateRender|duration|delay|overwrite|data)$/.test(k)) first.set(target, { ...first.get(target), [k]: from[k] })
      props.forEach((k) => done.add(k))
    }
  }
  first.forEach((vars, target) => { tl.set(target, vars, 0) })

  tl.timeScale(1.25)
  paint()
  return { tl, still: hold + 0.6, marks: { dash: 1.65, lead: 2.75, added: 3.65, record: 4.55, deals: 5.75, drag: grab + 0.5, moved: drop + 0.5, menu: 8.1, quote: 9.35, ready: 10.2, auto: 12.6, typing: typeAt + 0.7, think: sent + 0.9, out: out + 0.85, answer: op(1) + 0.4, final: hold + 0.6, back: back + 0.55 } }
}
