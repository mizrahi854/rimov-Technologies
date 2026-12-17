import { useRef } from 'react'
import { useGsap } from '../lib/useGsap'
import { gsap } from '../lib/gsap'
import { ContactForm } from './ContactForm'

/* 1:1 with the contact band in the Sara Weizman recording (22:00:38). */
export function Contact({ title = 'יש לכם רעיון? בואו נדבר.', idPrefix = 'contact' }: { title?: string; idPrefix?: string }) {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: '.sc', start: 'top 75%', once: true } })
      tl.from('.sc', { clipPath: 'inset(8% 4% 8% 4% round 40px)', duration: 1.1, ease: 'power3.out' })
        .from('.sc__big > span', { yPercent: 70, opacity: 0, stagger: 0.12, duration: 0.9, ease: 'power4.out' }, 0.15)
        .from('.sc .form__col > *', { y: 18, opacity: 0, stagger: 0.07, duration: 0.7, ease: 'power3.out' }, 0.3)
        .from('.sc .form__submit', { scale: 0.9, opacity: 0, duration: 0.8, ease: 'power3.out' }, 0.35)
    })
  })

  return (
    <section className="contact" id="contact" ref={root} aria-labelledby={`${idPrefix}-title`}>
      <div className="sc on-dark">
        <p className="sc__big en" lang="en" aria-hidden="true"><span>Let’s make</span><span><b>order.</b></span></p>
        <ContactForm idPrefix={idPrefix}>
          <h2 className="sc__h" id={`${idPrefix}-title`}>{title}</h2>
          <p className="sc__p">ספרו לנו מה יש לכם, ונהפוך את זה לאתר מסודר שקל לנהל לבד.</p>
        </ContactForm>
      </div>
    </section>
  )
}
