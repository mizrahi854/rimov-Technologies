import { useRef } from 'react'
import { gsap, MQ_DESKTOP } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { TLink } from '../../components/Transition'
import { ArrowLeft, External } from '../../components/Icons'
import { PROJECTS } from '../../data/projects'

/* The two real projects as stacking sheets: the second slides over the first. */
const CARDS = [
  { p: PROJECTS.malachim, shot: 'malachim-1' },
  { p: PROJECTS.tkhelet, shot: 'tkhelet-1' },
]

export function Work() {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add(MQ_DESKTOP, () => {
      const cards = gsap.utils.toArray<HTMLElement>('.hw__card')
      cards.slice(0, -1).forEach((card, i) => {
        gsap.to(card.firstElementChild, {
          scale: 0.92, ease: 'none',
          scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', end: 'top 20%', scrub: true },
        })
      })
      cards.forEach((card) => {
        gsap.fromTo(card.querySelector('.hw__phone'), { yPercent: 14, rotate: -7 }, {
          yPercent: -4, rotate: -2, ease: 'none',
          scrollTrigger: { trigger: card, start: 'top bottom', end: 'top top', scrub: true },
        })
      })
    })
  })

  return (
    <section className="hw" id="work" ref={root} aria-labelledby="work-title">
      <header className="hhead">
        <h2 className="duo" id="work-title" data-rv="title"><span>ככה זה נראה</span><strong>כשזה באוויר.</strong></h2>
        <p data-rv="text">שני אתרים אמיתיים שבנינו. אפשר להיכנס ולבדוק אותם בעצמכם.</p>
      </header>

      <ul className="hw__list">
        {CARDS.map(({ p, shot }, i) => (
          <li className="hw__card" key={p.id} style={{ ['--i' as string]: i }}>
            <article className={i % 2 ? 'hw__in hw__in--orange' : 'hw__in'}>
              <div className="hw__copy">
                <p className="hw__type">{p.type}</p>
                <h3>{p.name}</h3>
                <p className="hw__sum">{p.summary}</p>
                <ul>{p.scope.map((s) => <li key={s}>{s}</li>)}</ul>
                <a href={p.url} target="_blank" rel="noreferrer" className="pill pill--light">לאתר החי<External /></a>
              </div>
              <div className="hw__media">
                <picture className="hw__desk">
                  <source srcSet={`/media/work/${shot}.avif`} type="image/avif" />
                  <img src={`/media/work/${shot}.webp`} alt={`עמוד הבית של ${p.name}`} width={1440} height={900} loading="lazy" decoding="async" />
                </picture>
                <picture className="hw__phone">
                  <source srcSet={`/media/work/${p.mobile}.avif`} type="image/avif" />
                  <img src={`/media/work/${p.mobile}.webp`} alt={`${p.name} בנייד`} width={390} height={844} loading="lazy" decoding="async" />
                </picture>
              </div>
            </article>
          </li>
        ))}
      </ul>

      <p className="hw__all"><TLink to="/work" className="text-link">לכל העבודות<ArrowLeft /></TLink></p>
    </section>
  )
}
