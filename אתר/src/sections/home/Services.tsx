import { useRef } from 'react'
import { gsap, MQ_DESKTOP, MQ_MOBILE } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { TLink } from '../../components/Transition'
import { ArrowUpRight, Cart } from '../../components/Icons'

const SERVICES = [
  {
    n: '01',
    en: 'Websites & Landing Pages',
    title: ['אתרי תדמית', 'ודפי נחיתה'],
    benefit: 'אתר שמציג את העסק שלכם כמו שמגיע לו.',
    detail: 'עיצוב מותאם למותג, מבנה שמוביל לפנייה, וחוויה אחידה במחשב ובנייד.',
    to: '/websites',
    cta: 'לאתרים ודפי נחיתה',
  },
  {
    n: '02',
    en: 'E-commerce',
    title: ['חנויות', 'אונליין'],
    benefit: 'חנות שמחברת בין חוויית קנייה למכירה פשוטה.',
    detail: 'קטלוג ברור, עמוד מוצר שמשכנע ותהליך קנייה קצר ככל האפשר.',
    to: '/ecommerce',
    cta: 'לחנויות אונליין',
  },
  {
    n: '03',
    en: 'CRM & Custom Systems',
    title: ['מערכות CRM', 'וניהול מותאמות'],
    benefit: 'כל הלידים, הלקוחות והמשימות במקום אחד.',
    detail: 'מערכת שבנויה סביב תהליך העבודה שלכם, ולא להפך.',
    to: '/systems',
    cta: 'למערכות CRM',
  },
]

/* ───── visuals (blue light, as in the reference video) ───── */

function VisualSite() {
  return (
    <div className="sv sv--site">
      <div className="sv__browser">
        <div className="sv__chrome"><i /><i /><i /><span className="sv__url" /></div>
        <div className="sv__page">
          <div className="sv__nav"><b /><span /><span /><span /><em /></div>
          <div className="sv__glowcard" />
          <div className="sv__lines"><span style={{ width: '70%' }} /><span style={{ width: '52%' }} /><span style={{ width: '38%' }} className="sv__mute" /></div>
          <div className="sv__btnrow"><span className="sv__pillbtn" /><span className="sv__pillbtn sv__pillbtn--ghost" /></div>
          <div className="sv__cards"><span /><span /><span /></div>
        </div>
      </div>
      <div className="sv__float sv__float--a">
        <span className="sv__float-k">דף נחיתה</span>
        <span className="sv__float-v">טופס פנייה</span>
        <span className="sv__float-bar"><i style={{ width: '72%' }} /></span>
      </div>
    </div>
  )
}

function VisualStore() {
  return (
    <div className="sv sv--store">
      <div className="sv__phone">
        <div className="sv__phone-top"><span>9:41</span><span className="sv__notch" /><span>•••</span></div>
        <p className="sv__ph-title">החנות</p>
        <div className="sv__product">
          <div className="sv__product-img" />
          <div className="sv__product-row"><span className="sv__product-name">מוצר לדוגמה</span><span className="sv__product-price">₪ 249</span></div>
          <span className="sv__add">הוספה לסל</span>
        </div>
        <div className="sv__mini"><span /><span /></div>
      </div>
      <div className="sv__float sv__float--b">
        <Cart />
        <span><b>סל הקניות</b><small>2 פריטים · דוגמה</small></span>
      </div>
    </div>
  )
}

function VisualCrm() {
  return (
    <div className="sv sv--crm">
      <div className="sv__score">
        <p className="sv__hello">בוקר טוב, דנה <span className="sv__ex">דוגמה</span></p>
        <div className="sv__score-row">
          <span className="sv__big en">12</span>
          <span className="sv__small">לידים חדשים<br />השבוע</span>
          <span className="sv__chip en">+3</span>
        </div>
        <svg viewBox="0 0 320 120" className="sv__chart" aria-hidden="true">
          <defs>
            <linearGradient id="svFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2BD3F0" stopOpacity=".35" /><stop offset="1" stopColor="#2BD3F0" stopOpacity="0" /></linearGradient>
          </defs>
          <path d="M0 96 L36 84 L64 92 L98 62 L130 72 L162 48 L196 58 L228 30 L262 44 L296 18 L320 26 L320 120 L0 120Z" fill="url(#svFill)" />
          <path className="sv__line" d="M0 96 L36 84 L64 92 L98 62 L130 72 L162 48 L196 58 L228 30 L262 44 L296 18 L320 26" fill="none" stroke="#2BD3F0" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx="296" cy="18" r="6" fill="#111" stroke="#fff" strokeWidth="3" />
        </svg>
      </div>
      <div className="sv__bars">
        <span className="sv__bar sv__bar--g"><em>4</em></span>
        <span className="sv__bar sv__bar--l"><em>7</em></span>
      </div>
    </div>
  )
}

const VISUALS = [VisualSite, VisualStore, VisualCrm]

function EchoTitle({ lines, id }: { lines: string[]; id: string }) {
  const text = lines.map((l, i) => (<span key={i} className="svc__tl">{l}</span>))
  return (
    <h3 className="svc__title" id={id}>
      <span className="svc__t">{text}</span>
      {[1, 2, 3, 4, 5].map((k) => (
        <span key={k} className="svc__echo" aria-hidden="true" style={{ ['--k' as string]: k }}>{text}</span>
      ))}
    </h3>
  )
}

export function Services() {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    const el = root.current!
    const mm = gsap.matchMedia()

    mm.add(MQ_DESKTOP, () => {
      el.classList.add('is-pinned')
      const scenes = gsap.utils.toArray<HTMLElement>('.svc__scene')
      const fill = el.querySelector<HTMLElement>('.svc__progress i')!
      const counter = el.querySelector<HTMLElement>('.svc__count b')!
      const tl = gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          trigger: el, start: 'top top', end: '+=320%', pin: true, scrub: 0.8, anticipatePin: 1,
          onUpdate: () => {
            const t = tl.time()
            const i = t < 2.9 ? 0 : t < 5.9 ? 1 : 2
            counter.textContent = `0${i + 1}`
            scenes.forEach((s, k) => s.toggleAttribute('data-active', k === i))
          },
        },
      })
      gsap.set(scenes, { autoAlpha: 0 })
      gsap.set(scenes[0], { autoAlpha: 1 })

      scenes.forEach((s, i) => {
        const t = s.querySelector('.svc__t')
        const echoes = s.querySelectorAll('.svc__echo')
        const rest = s.querySelectorAll('.svc__fade')
        const vis = s.querySelector('.svc__visual')
        const at = i * 3
        if (i > 0) {
          tl.set(s, { autoAlpha: 1 }, at)
          tl.fromTo(t, { y: 150, opacity: 0 }, { y: 0, opacity: 1, duration: 1.2 }, at)
          echoes.forEach((e, k) => tl.fromTo(e, { y: 150, opacity: 0 }, { y: 0, opacity: 0.55 - k * 0.1, duration: 1.2 }, at + (k + 1) * 0.07))
          echoes.forEach((e) => tl.to(e, { opacity: 0, duration: 0.3 }, at + 1.6))
          tl.fromTo(rest, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.1 }, at + 0.5)
          tl.fromTo(vis, { yPercent: 40, rotate: -6, opacity: 0 }, { yPercent: 0, rotate: 0, opacity: 1, duration: 1.4 }, at + 0.1)
        }
        if (i < scenes.length - 1) {
          const out = at + 2.2
          tl.to(t, { y: -150, opacity: 0, duration: 1.1 }, out)
          echoes.forEach((e, k) => tl.fromTo(e, { y: 0, opacity: 0.5 - k * 0.09 }, { y: -150, opacity: 0, duration: 1.1, immediateRender: false }, out + (k + 1) * 0.06))
          tl.to(rest, { y: -40, opacity: 0, duration: 0.8, stagger: 0.05 }, out)
          tl.to(vis, { yPercent: -45, rotate: 5, opacity: 0, duration: 1.2 }, out)
          tl.set(s, { autoAlpha: 0 }, out + 1.3)
        }
      })
      tl.to(fill, { scaleX: 1, ease: 'none', duration: 7.6 }, 0)
      // light panel rises at the end, handing over to the white CRM section
      tl.fromTo('.svc__wipe', { yPercent: 101 }, { yPercent: 0, duration: 1.6, ease: 'power3.inOut' }, 7.9)
      tl.to('.svc__inner', { y: -80, opacity: 0.4, duration: 1.6, ease: 'power3.inOut' }, 7.9)

      // focus inside a hidden scene → jump to it
      const onFocus = (e: FocusEvent) => {
        const s = (e.target as HTMLElement).closest<HTMLElement>('.svc__scene')
        const st = tl.scrollTrigger
        if (!s || !st) return
        const i = scenes.indexOf(s)
        const p = (i * 3 + 1.6) / tl.duration()
        window.scrollTo({ top: st.start + (st.end - st.start) * p, behavior: 'auto' })
      }
      el.addEventListener('focusin', onFocus)
      return () => { el.removeEventListener('focusin', onFocus); el.classList.remove('is-pinned') }
    })

    mm.add(MQ_MOBILE, () => {
      gsap.utils.toArray<HTMLElement>('.svc__scene').forEach((s) => {
        const echoes = s.querySelectorAll('.svc__echo')
        const tl = gsap.timeline({ scrollTrigger: { trigger: s, start: 'top 80%', once: true } })
        tl.from(s.querySelector('.svc__t'), { y: 60, opacity: 0, duration: 0.8, ease: 'power3.out' })
          .fromTo(echoes, { y: (k) => 60 + k * 14, opacity: 0.35 }, { y: 0, opacity: 0, duration: 0.9, stagger: 0.05, ease: 'power3.out' }, 0)
          .from(s.querySelectorAll('.svc__fade'), { y: 24, opacity: 0, stagger: 0.08, duration: 0.6 }, 0.2)
          .from(s.querySelector('.svc__visual'), { y: 50, opacity: 0, rotate: -4, duration: 0.9 }, 0.1)
      })
    })
  })

  return (
    <section className="svc on-dark" id="services" ref={root} aria-labelledby="svc-heading">
      <div className="svc__inner">
        <div className="svc__head wrap">
          <div>
            <span className="eyebrow">Services</span>
            <h2 className="svc__heading" id="svc-heading">מה אנחנו בונים</h2>
          </div>
          <div className="svc__meter" aria-hidden="true">
            <span className="svc__count en"><b>01</b> / 03</span>
            <span className="svc__progress"><i /></span>
          </div>
        </div>
        <div className="svc__scenes wrap">
          {SERVICES.map((s, i) => {
            const V = VISUALS[i]
            return (
              <article key={s.n} className="svc__scene" aria-labelledby={`svc-t-${i}`} data-active={i === 0 ? '' : undefined}>
                <div className="svc__text">
                  <div className="svc__meta svc__fade">
                    <span className="svc__glyph" aria-hidden="true"><i /><i /><i /></span>
                    <span className="en">{s.n} — {s.en}</span>
                  </div>
                  <EchoTitle lines={s.title} id={`svc-t-${i}`} />
                  <p className="svc__benefit svc__fade">{s.benefit}</p>
                  <p className="svc__detail svc__fade">{s.detail}</p>
                  <TLink to={s.to} className="svc__go svc__fade">
                    <span className="svc__go-c"><ArrowUpRight /></span>
                    <span>{s.cta}</span>
                  </TLink>
                </div>
                <div className="svc__visual" aria-hidden="true">
                  <div className="svc__halo" />
                  <V />
                </div>
              </article>
            )
          })}
        </div>
      </div>
      <div className="svc__wipe" aria-hidden="true" />
    </section>
  )
}
