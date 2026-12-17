import { useRef } from 'react'
import { gsap, MQ_DESKTOP, MQ_MOBILE } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { scrollToHash } from '../../components/Transition'
import { SectionHead } from './SectionHead'
import { RMark } from '../../components/RMark'
import { FRONT_MASK, BACK_MASK, FolderOutline } from '../../components/glass/GlassFolder'
import { SERVICES } from '../../data/home'

/** Card button: pre-fills the contact form with the service and scrolls there. */
function ask(what: string) {
  dispatchEvent(new CustomEvent('rimov:service', { detail: what }))
  scrollToHash('#contact')
}

/** The smoked-glass folder all six services come out of. */
function DarkFolder() {
  return (
    <div className="dfo" aria-hidden="true">
      <span className="dfo-glow" />
      <span className="dfo-shadow" />
      <span className="dfo-back" style={{ maskImage: BACK_MASK, WebkitMaskImage: BACK_MASK }} />
      <span className="dfo-sheet dfo-sheet--1" />
      <span className="dfo-sheet dfo-sheet--2" />
      <span className="dfo-sheet dfo-sheet--3"><RMark /></span>
      <div className="dfo-front">
        <span className="dfo-glass" style={{ maskImage: FRONT_MASK, WebkitMaskImage: FRONT_MASK }} />
        <span className="dfo-sheen" style={{ maskImage: FRONT_MASK, WebkitMaskImage: FRONT_MASK }} />
        <FolderOutline className="dfo-outline" />
        <span className="dfo-label en">RIMOV / Services</span>
        <span className="dfo-count en">06</span>
      </div>
    </div>
  )
}

/* the interface illustrations that come out of the folder (shown as illustrations: the numbers inside them are examples) */
const LABEL: Record<string, string> = { site: 'אתרים', landing: 'דפי נחיתה', store: 'חנויות אונליין', crm: 'מערכות CRM ו־SaaS', app: 'אפליקציות ואוטומציות', care: 'תחזוקה ופיתוח' }
const SHOTS: Record<string, { src: string; w: number; h: number; alt: string }> = {
  site: { src: '/media/home/services/websites.webp', w: 998, h: 666, alt: 'המחשת ממשק: עיצוב ופיתוח אתרים, פלטפורמות מותאמות ורספונסיביות' },
  landing: { src: '/media/home/services/landing-pages.webp', w: 1080, h: 664, alt: 'המחשת ממשק: דף נחיתה עם טופס ובדיקות A/B' },
  store: { src: '/media/home/services/ecommerce.webp', w: 998, h: 618, alt: 'המחשת ממשק: חנות אונליין עם עגלת קניות ותשלום' },
  crm: { src: '/media/home/services/crm-saas.webp', w: 1080, h: 664, alt: 'המחשת ממשק: מערכת CRM ו־SaaS מותאמת' },
  app: { src: '/media/home/services/apps-automations.webp', w: 1080, h: 664, alt: 'המחשת ממשק: אפליקציה לנייד ותהליך אוטומציה' },
  care: { src: '/media/home/services/maintenance.webp', w: 998, h: 556, alt: 'המחשת ממשק: לוח תחזוקה ופיתוח שוטף' },
}

/*
  Our services. Desktop: the stage is sticky inside a ~2.5-screen track (CSS, no JS pin). The folder rises out of the dark, its front tips open,
  and the six services leave it one at a time for their place on either side; the folder then steps back so the
  final composition reads cleanly, and the pin lets go. Scrubbed, so scrolling back puts them away again.
  Phones and tablets: the same composition scaled down, no pin — the folder opens as it crosses the screen and the cards leave it.
  Reduced motion: the final composition, static. All text is in the DOM from the start.
*/
export function ServicesFolder() {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    const q = gsap.utils.selector(root)
    const center = q('.svc2__center')[0] as HTMLElement
    const folder = q('.dfo')[0] as HTMLElement
    const cards = q('.svc2__card') as HTMLElement[]
    const mm = gsap.matchMedia()

    mm.add(MQ_DESKTOP, () => {
      // offset from a card's centre to the folder's centre, re-measured on every refresh
      // layout offsets, which the cards' own transforms never touch
      const delta = (el: HTMLElement) => ({
        x: center.offsetLeft + center.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2),
        y: center.offsetTop + center.offsetHeight * 0.42 - (el.offsetTop + el.offsetHeight / 2),
      })
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: q('.svc2__track')[0], start: 'top top', end: 'bottom bottom', scrub: 0.6, invalidateOnRefresh: true },
      })
      tl.fromTo(folder, { yPercent: 18, scale: 0.82, autoAlpha: 0.2 }, { yPercent: 0, scale: 1, autoAlpha: 1, duration: 1.4, ease: 'power2.out' }, 0)
        .fromTo(q('.dfo-sheen'), { backgroundPosition: '120% 0' }, { backgroundPosition: '-40% 0', duration: 2.4 }, 0.2)
        // the front tips forward on its bottom edge; the inner sheets lift
        .to(q('.dfo-front'), { rotateX: -52, duration: 1.5, ease: 'power2.inOut' }, 1.6)
        .to(q('.dfo-sheet'), { y: (i: number) => -26 - i * 14, duration: 1.4, ease: 'power2.out', stagger: 0.12 }, 1.8)
      cards.forEach((el, i) => {
        const side = i < 3 ? 1 : -1
        tl.fromTo(el,
          { x: () => delta(el).x, y: () => delta(el).y + 30, z: -420, scale: 0.22, rotateY: side * -28, rotateX: 14, autoAlpha: 0 },
          { x: 0, y: 0, z: 0, scale: 1, rotateY: 0, rotateX: 0, autoAlpha: 1, duration: 1.7, ease: 'power3.out', immediateRender: true },
          3 + [0, 3, 1, 4, 2, 5].indexOf(i) * 0.55)
        // a slow drift at rest, different per image, so the six read as separate objects in space
        tl.to(el, { y: (i % 2 ? -1 : 1) * 10, rotateY: side * 3, duration: 2.4, ease: 'sine.inOut' }, 6.6)
      })
      // the folder steps back once everything is out, so the services own the frame
      tl.to(folder, { scale: 0.88, autoAlpha: 0.55, duration: 1.2 }, 7.4)
        .to(q('.dfo-front'), { rotateX: -38, duration: 1.2 }, 7.4)
        .set({}, {}, 10)
    })

    mm.add(MQ_MOBILE, () => {
      // the same composition as desktop, scaled down and without the pin: as the stage scrolls into view the folder opens
      // and the six services leave it for their places on either side; by the time the whole stage is on screen they are all out
      const delta = (el: HTMLElement) => ({
        x: folder.offsetLeft + folder.offsetWidth / 2 - (el.offsetLeft + el.offsetWidth / 2),
        y: folder.offsetTop + folder.offsetHeight * 0.42 - (el.offsetTop + el.offsetHeight / 2),
      })
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: q('.svc2__layout')[0], start: 'top 80%', end: 'bottom bottom', scrub: 0.5, invalidateOnRefresh: true },
      })
      tl.fromTo(folder, { scale: 0.82, autoAlpha: 0.2 }, { scale: 1, autoAlpha: 1, duration: 1, ease: 'power2.out' }, 0)
        .to(q('.dfo-front'), { rotateX: -52, duration: 1, ease: 'power2.inOut' }, 0.8)
        .to(q('.dfo-sheet'), { y: (i: number) => -10 - i * 6, duration: 0.9, ease: 'power2.out', stagger: 0.08 }, 0.9)
      cards.forEach((el, i) => {
        const side = i < 3 ? 1 : -1
        tl.fromTo(el,
          { x: () => delta(el).x, y: () => delta(el).y + 16, z: -260, scale: 0.22, rotateY: side * -24, rotateX: 12, autoAlpha: 0 },
          { x: 0, y: 0, z: 0, scale: 1, rotateY: 0, rotateX: 0, autoAlpha: 1, duration: 1.2, ease: 'power3.out', immediateRender: true },
          1.6 + [0, 3, 1, 4, 2, 5].indexOf(i) * 0.4)
      })
      tl.to(folder, { scale: 0.92, autoAlpha: 0.6, duration: 0.8 }, 4.2)
        .to(q('.dfo-front'), { rotateX: -38, duration: 0.8 }, 4.2)
        .set({}, {}, 5)
    })
  })

  return (
    <section className="h2s svc2 on-dark" id="services" ref={root} aria-labelledby="svc2-title" data-noflow>
      <div className="wrap">
        <SectionHead
          id="svc2-title"
          dark
          eyebrow="Our services"
          title={<>בניית אתרים, <strong>בניית מערכות.</strong></>}
          text="מהנוכחות הדיגיטלית ועד למערכות שמנהלות את העסק מאחורי הקלעים."
        />
      </div>
      <div className="svc2__track">
        <div className="svc2__stage">
          <div className="svc2__layout wrap">
            <div className="svc2__center">
              <DarkFolder />
              <a className="svc2__all" href="#contact" onClick={(e) => { e.preventDefault(); ask('חבילות ומסלולים') }}>
                <span>לכל החבילות והמסלולים</span><i aria-hidden="true">←</i>
              </a>
            </div>
            {SERVICES.map((s, i) => (
              <article key={s.key} className={`svc2__card svc2__shot svc2__card--${i + 1}`} aria-labelledby={`svc-${s.key}`}>
                <div className="sr-only">
                  <h3 id={`svc-${s.key}`}>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
                <button type="button" className="svc2__pick" onClick={() => ask(s.ask)} aria-label={`לדבר איתנו על ${s.ask}`}>
                  <img src={SHOTS[s.key].src} width={SHOTS[s.key].w} height={SHOTS[s.key].h} alt={SHOTS[s.key].alt} loading="lazy" decoding="async" draggable={false} />
                  <span className="svc2__cap" aria-hidden="true"><b className="en">{s.n}</b>{LABEL[s.key]}</span>
                  <span className="svc2__hint" aria-hidden="true">לדבר על {s.ask} ←</span>
                </button>
              </article>
            ))}
          </div>
          <p className="svc2__note">המחשות של ממשקים. השמות והנתונים בהן לדוגמה בלבד.</p>
        </div>
      </div>
    </section>
  )
}
