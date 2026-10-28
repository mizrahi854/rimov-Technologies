import { useEffect, useRef } from 'react'
import { gsap, MQ_DESKTOP } from '../../lib/gsap'
import { PROJECTS, WORK_SLOTS } from '../../data/projects'

/*
  Selected work — ported 1:1 from saraweizman.co.il (#projects, concept.js "vf" strip).
  Markup, class names, CSS (styles/sara.css) and scroll logic follow the original;
  only the projects are RIMOV's.
*/

const STAR = 'M32 10c2.6 15.6 6.4 19.4 22 22-15.6 2.6-19.4 6.4-22 22-2.6-15.6-6.4-19.4-22-22 15.6-2.6 19.4-6.4 22-22z'
const BG = ['#ECE8E0', '#F5E3DF', '#E4DCCF', '#ECE8E0']

const P = WORK_SLOTS.map((s, i) => {
  const p = PROJECTS[s.projectId]
  return { t: p.name, k: p.type, d: p.summary, u: p.url, img: `/media/work/${s.image}.webp`, ph: `/media/work/${p.mobile}.webp`, bg: BG[i % BG.length] }
})
const N = P.length
const pad = (n: number) => String(n + 1).padStart(2, '0')
const OUT = 'cubic-bezier(.16,1,.3,1)'

export function SaraWork() {
  const sec = useRef<HTMLElement>(null)

  useEffect(() => {
    const s = sec.current!
    s.style.setProperty('--n', String(N))
    const strip = s.querySelector<HTMLElement>('.vf-strip')!
    const type = s.querySelector<HTMLElement>('.vf-ty')!
    const desc = s.querySelector<HTMLElement>('.vf-ds')!
    const link = s.querySelector<HTMLAnchorElement>('.vf-links a')!
    const count = s.querySelector<HTMLElement>('.vf-count')!
    const ticks = s.querySelector<HTMLElement>('.vf-ticks')!
    const items = [...s.querySelectorAll<HTMLElement>('.vf-list li')]
    const shots = [...strip.children] as HTMLElement[]
    const tag = s.querySelector('.sw-tag')
    const tio = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting)), { threshold: 0.6 })
    if (tag) tio.observe(tag)

    function setInfo(i: number) {
      const p = P[i]
      type.textContent = p.k
      link.href = p.u
      count.textContent = `${pad(i)} / ${pad(N - 1)}`
      desc.innerHTML = p.d.split(' ').map((w) => `<span class="w">${w}</span>`).join(' ')
      const lines: { t: number; w: string[] }[] = []
      desc.querySelectorAll<HTMLElement>('.w').forEach((w) => {
        const t = Math.round(w.offsetTop)
        if (!lines.length || Math.abs(lines[lines.length - 1].t - t) > 4) lines.push({ t, w: [] })
        lines[lines.length - 1].w.push(w.textContent || '')
      })
      desc.innerHTML = lines.map((l) => `<span class="ln"><span class="li">${l.w.join(' ')}</span></span>`).join('')
      desc.querySelectorAll('.li').forEach((el, k) => el.animate([{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: 900, delay: k * 90, easing: OUT, fill: 'backwards' }))
      type.animate([{ opacity: 0 }, { opacity: 0.5 }], { duration: 600 })
      items.forEach((li, k) => li.classList.toggle('on', k === i))
    }

    const OFF = 1
    const range = () => { const vh = innerHeight; return { off: vh * OFF, total: s.offsetHeight - vh * (1 + OFF) } }
    let active = -1, lastPos = -1, lastProg = -1, lastEnt = -1, cur: number | null = null, lt = 0
    const onResize = () => { lastPos = -1 }
    addEventListener('resize', onResize)
    let near = false, raf = 0
    const loop = () => { raf = near ? requestAnimationFrame(loop) : 0; frame() }
    const io = new IntersectionObserver((es) => { near = es[0].isIntersecting; if (near && !raf) raf = requestAnimationFrame(loop) }, { rootMargin: '100% 0px 100% 0px' })
    io.observe(s)

    function frame() {
      const r = s.getBoundingClientRect()
      if (r.bottom < 0 || r.top > innerHeight) return
      const { off, total } = range()
      const prog = Math.min(1, Math.max(0, (-r.top - off) / total))
      const ent = Math.min(1, Math.max(0, -r.top / off)) // SW_TRY.vfEnter
      const entE = 1 - Math.pow(1 - ent, 2)
      const target = Math.min(N - 1, Math.round(prog * (N - 1)))
      const now = performance.now(), dt = lt ? Math.min(64, now - lt) : 16
      lt = now
      if (cur === null) cur = target
      cur += (target - cur) * (1 - Math.exp(-dt / 230))
      if (Math.abs(target - cur) < 0.0015) cur = target
      const pos = ent < 1 ? entE - 1 : cur
      if (pos === lastPos && prog === lastProg && ent === lastEnt) return
      lastPos = pos; lastProg = prog; lastEnt = ent
      const step = shots[0].offsetHeight + parseFloat(getComputedStyle(shots[0]).marginBottom)
      strip.style.transform = `translateY(${-(pos * step) - shots[0].offsetHeight / 2}px)`
      shots.forEach((sh, k) => {
        const d = Math.min(1, Math.abs(k - pos))
        sh.style.setProperty('--veil', (d * 0.6).toFixed(3))
        const bl = d < 0.5 ? '0px' : '9px'
        if (sh.dataset.bl !== bl) { sh.dataset.bl = bl; sh.style.setProperty('--blur', bl) }
      })
      ticks.style.setProperty('--p', String(prog))
      const i = Math.max(0, Math.round(pos))
      if (i !== active) { active = i; setInfo(i) }
    }
    requestAnimationFrame(frame)

    const clicks = items.map((li, k) => {
      const h = () => {
        const { off, total } = range()
        const y = s.getBoundingClientRect().top + scrollY + off + total * (k / Math.max(1, N - 1))
        scrollTo({ top: y, behavior: 'smooth' })
      }
      li.addEventListener('click', h)
      return () => li.removeEventListener('click', h)
    })
    // ELEMENT: giant light type slides sideways as the sheet comes up over the hero
    const mm = gsap.matchMedia()
    mm.add(MQ_DESKTOP, () => {
      gsap.fromTo('.xband__t', { xPercent: 12 }, { xPercent: -38, ease: 'none', scrollTrigger: { trigger: '.xband', start: 'top bottom', end: 'bottom top', scrub: true } })
    })
    return () => { mm.revert(); io.disconnect(); tio.disconnect(); cancelAnimationFrame(raf); removeEventListener('resize', onResize); clicks.forEach((c) => c()) }
  }, [])

  return (
    <div className="sw sw--work">
      <div className="xband" aria-hidden="true"><p className="xband__t en">WEBSITES &amp; SYSTEMS · WEBSITES &amp; SYSTEMS ·</p></div>
      <section className="projects vf" id="work" aria-label="פרויקטים" ref={sec}>
        <div className="vf-stage">
          <div className="p-head vf-head">
            <p className="sw-eyebrow sw-tag"><svg className="tag-star" viewBox="10 10 44 44" aria-hidden="true"><path d={STAR} /></svg><span className="sx">01</span>פרויקטים נבחרים</p>
            <h2 lang="en" aria-label="Selected Work"><span>Selected</span> <span>Work</span></h2>
          </div>
          <ol className="vf-list">
            {P.map((p, i) => (<li key={i} data-i={i}><span className="n">{pad(i)}</span><span className="t">{p.t}</span><span className="k">{p.k}</span></li>))}
          </ol>
          <div className="vf-window">
            <div className="vf-fade top" />
            <div className="vf-strip">
              {P.map((p, i) => (
                <a key={i} className="vf-shot" href={p.u} target="_blank" rel="noopener noreferrer" aria-label={`${p.t}, לאתר (נפתח בכרטיסייה חדשה)`} style={{ ['--pbg' as string]: p.bg }}>
                  <div className="vf-mock" aria-hidden="true"><div className="pc-laptop">
                    <div className="lap-screen"><span className="lap-cam" /><div className="lap-view"><img src={p.img} alt="" decoding="async" loading="lazy" /></div></div>
                    <div className="lap-base"><span /></div>
                    <div className="pc-phone"><div className="device"><div className="screen"><div className="statusbar"><span>9:41</span></div><span className="island" /><img src={p.ph} alt="" decoding="async" loading="lazy" /><span className="home-bar" /></div></div></div>
                  </div></div>
                </a>
              ))}
            </div>
            <div className="vf-crop" aria-hidden="true"><i /><i /><i /><i /></div>
            <div className="vf-fade bot" />
          </div>
          <div className="vf-info" aria-live="polite">
            <p className="vf-ty" />
            <p className="vf-ds" />
            <div className="vf-links"><a className="sw-btn sw-btn-primary" href={P[0].u} target="_blank" rel="noopener noreferrer">לצפייה בפרויקט<i className="b-star" aria-hidden="true" /></a></div>
          </div>
          <div className="vf-ticks" aria-hidden="true"><b /></div>
          <div className="vf-count">01 / {pad(N - 1)}</div>
        </div>
      </section>
    </div>
  )
}
