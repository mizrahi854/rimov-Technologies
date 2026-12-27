import { useRef } from 'react'
import { gsap, prefersReducedMotion } from '../lib/gsap'
import { film, isTouch, scrub } from '../lib/film'
import { useGsap } from '../lib/useGsap'
import { usePageMeta } from '../lib/meta'
import { LiquidCta, LiquidFilter } from '../components/LiquidCta'
import { RMark } from '../components/RMark'
import { ArrowLeft } from '../components/Icons'
import { scrollToHash } from '../components/Transition'
import { Project } from '../sections/home/SelectedWork'
import { folderOf, photo, useProjectPages, type ProjectPage } from '../data/live-work'
import { useCopy } from '../data/live-copy'
import { site } from '../config/site'
import '../styles/glass.css'
import '../styles/home-v2.css'
import '../styles/home-final.css'
import '../styles/reviews.css'
import '../styles/work.css'

const talk = () => scrollToHash('#contact')

function Group({ id, eyebrow, title, text, list, from }: { id: string; eyebrow: string; title: string; text: string; list: ProjectPage[]; from: number }) {
  return (
    <section className={`wx-group${list.length === 1 ? ' wx-group--one' : ''}`} aria-labelledby={id} data-noflow>
      <div className="wrap">
        <div className="wx-head">
          <p className="wx-eyebrow" data-rv="text">{eyebrow}</p>
          <h2 className="wx-h2" id={id} data-rv="title">{title}</h2>
          <p className="wx-text" data-rv="text">{text}</p>
        </div>
        <ul className="wx-grid">
          {list.map((p, i) => <Project key={p.slug} p={folderOf(p, from + i)} />)}
        </ul>
      </div>
    </section>
  )
}

/** /work: every project published in the admin, client work first and concepts after it, clearly apart. */
export default function Work() {
  const { list } = useProjectPages()
  usePageMeta('העבודות שלנו: אתרים ומערכות שבנינו | רימוב טכנולוגיה', `פרויקטים של רימוב טכנולוגיה: ${list.map((p) => p.name).join(', ')}. עיצוב ופיתוח של אתרים ומערכות, עם מסכים מתוך כל פרויקט.`)
  const real = list.filter((p) => !p.concept && !p.demo), demos = list.filter((p) => p.demo), concepts = list.filter((p) => p.concept)
  const auto = list.flatMap((p) => p.screens.filter((x) => !x.phone).slice(0, 2).map((x) => `${x.base}-sm.webp`)).slice(0, 3)
  const { workPile } = useCopy()
  const pile = workPile.map((src, i) => (src ? photo(src).src : auto[i])).filter(Boolean)
  const root = useRef<HTMLDivElement>(null)
  useGsap(root, () => {
    if (prefersReducedMotion()) return
    const q = gsap.utils.selector(root), wide = innerWidth > 800
    gsap.from(q('.wx-h1 > span'), { yPercent: 60, opacity: 0, duration: 0.9, stagger: 0.1, ease: 'expo.out' })
    gsap.from(q('.wx-pile img'), { scale: 0, rotate: 60, duration: 0.8, stagger: 0.09, delay: 0.25, ease: 'back.out(1.7)' })
    // leaving: the two lines part; arriving: each folder swings up from its own side
    if (!isTouch()) q('.wx-h1 > span').forEach((l: Element, i: number) => gsap.to(l, { x: i ? -innerWidth * 0.14 : innerWidth * 0.14, ease: 'none', scrollTrigger: { trigger: q('.wx-hero')[0], start: 'top top', end: 'bottom top', scrub: scrub() } }))
    const off = q('.wx-grid > li').map((c: Element, i: number) => film(c, (tl) => { tl.from(c, { y: wide ? 120 : 60, rotate: wide ? (i % 2 ? -4 : 4) : 0, scale: 0.92, opacity: 0, duration: 1, ease: 'expo.out', clearProps: 'transform,opacity' }) }, { at: 0.1 }))
    return () => off.forEach((f: () => void) => f())
  }, [list.length])
  return (
    <div className="home2 wx" ref={root}>
      <LiquidFilter />
      <section className="wx-hero" aria-labelledby="wx-t" data-noflow>
        <div className="wrap">
          <p className="op-chip" data-rv="text"><RMark />תיק עבודות</p>
          <h1 className="wx-h1" id="wx-t"><span>העבודות שלנו,<span className="wx-pile" aria-hidden="true">{pile.map((src, i) => <img key={i} src={src} alt="" />)}</span></span>{' '}<span>מהרעיון ועד לאוויר.</span></h1>
          <p className="wx-lead" data-rv="text">אתרים ומערכות שעיצבנו ופיתחנו מההתחלה. פתחו תיקייה כדי לראות מה עשינו ואיך זה נראה.</p>
          <div className="wx-acts" data-rv="text">
            <LiquidCta tone="dark" onClick={talk}>בואו נדבר</LiquidCta>
            <a className="wx-link" href={site.whatsapp} target="_blank" rel="noopener noreferrer">שליחת הודעה<ArrowLeft /></a>
          </div>
        </div>
      </section>
      {real.length > 0 && <Group id="wx-real" eyebrow="לקוחות" title="פרויקטים של לקוחות" text="מכל פרויקט אפשר לעבור לאתר החי ולראות אותו עובד." list={real} from={0} />}
      {demos.length > 0 && <Group id="wx-demo" eyebrow="מערכות" title="מערכות שאפשר לנסות" text="מערכות שעיצבנו ובנינו, פתוחות בדמו חי. נכנסים, לוחצים ורואים איך זה עובד." list={demos} from={real.length} />}
      {concepts.length > 0 && <Group id="wx-con" eyebrow="קונספט" title="פרויקטים של קונספט" text="עבודות שבנינו לתיק העבודות כדי לבדוק רעיון עד הסוף. הן לא נעשו עבור לקוח." list={concepts} from={real.length + demos.length} />}
    </div>
  )
}
