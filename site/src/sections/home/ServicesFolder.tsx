import { useRef } from 'react'
import { gsap, MQ_DESKTOP, MQ_MOBILE } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { scrollToHash } from '../../components/Transition'
import { RMark } from '../../components/RMark'
import { FRONT_MASK, BACK_MASK, FolderOutline } from '../../components/glass/GlassFolder'
import { SectionHead } from './SectionHead'
import { ServiceVisual } from './ServiceVisuals'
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

/*
  Our services. Desktop: the stage is sticky inside a ~2.5-screen track (CSS, no JS pin). The folder rises out of the dark, its front tips open,
  and the six services leave it one at a time for their place on either side; the folder then steps back so the
  final composition reads cleanly, and the pin lets go. Scrubbed, so scrolling back puts them away again.
  Phones and tablets: no pin — the folder opens as it crosses the screen and the cards follow in a column.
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
        tl.fromTo(el,
          { x: () => delta(el).x, y: () => delta(el).y, scale: 0.3, rotateX: 18, autoAlpha: 0 },
          { x: 0, y: 0, scale: 1, rotateX: 0, autoAlpha: 1, duration: 1.5, ease: 'power3.out', immediateRender: true },
          3 + i * 0.62)
      })
      // the folder steps back once everything is out, so the services own the frame
      tl.to(folder, { scale: 0.88, autoAlpha: 0.55, duration: 1.2 }, 7.4)
        .to(q('.dfo-front'), { rotateX: -38, duration: 1.2 }, 7.4)
        .set({}, {}, 10)
    })

    mm.add(MQ_MOBILE, () => {
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: folder, start: 'top 85%', end: 'bottom 35%', scrub: 0.5 } })
        .fromTo(folder, { scale: 0.86, autoAlpha: 0.3 }, { scale: 1, autoAlpha: 1, duration: 1 }, 0)
        .to(q('.dfo-front'), { rotateX: -48, duration: 1 }, 0.8)
        .to(q('.dfo-sheet'), { y: (i: number) => -22 - i * 12, duration: 0.9 }, 0.9)
      cards.forEach((el) => {
        gsap.fromTo(el, { y: 40, autoAlpha: 0, scale: 0.96 }, { y: 0, autoAlpha: 1, scale: 1, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } })
      })
    })
  })

  return (
    <section className="h2s svc2 on-dark" id="services" ref={root} aria-labelledby="svc2-title" data-noflow>
      <div className="wrap">
        <SectionHead
          id="svc2-title"
          dark
          eyebrow="Our services"
          title={<>כל מה שהעסק שלכם צריך <strong>כדי להתקדם.</strong></>}
          text="מהנוכחות הדיגיטלית ועד למערכות שמנהלות את העסק מאחורי הקלעים."
        />
      </div>
      <div className="svc2__track">
        <div className="svc2__stage">
          <div className="svc2__layout wrap">
            <div className="svc2__center"><DarkFolder /></div>
            {SERVICES.map((s, i) => (
              <article key={s.key} className={`svc2__card svc2__card--${i + 1}`} aria-labelledby={`svc-${s.key}`}>
                <ServiceVisual k={s.key} />
                <div className="svc2__txt">
                  <p className="svc2__n en">{s.n}</p>
                  <h3 id={`svc-${s.key}`}>{s.title}</h3>
                  <p>{s.text}</p>
                  <button type="button" className="svc2__ask" onClick={() => ask(s.ask)}>לדבר על {s.ask}<span aria-hidden="true">←</span></button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
