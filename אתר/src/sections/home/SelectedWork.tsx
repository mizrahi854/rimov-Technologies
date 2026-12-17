import { useRef } from 'react'
import { TLink } from '../../components/Transition'
import { ArrowUpLeft, ArrowLeft } from '../../components/Icons'
import { gsap, ScrollTrigger } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { RMark } from '../../components/RMark'
import { GlassFolder, useGlassLight } from '../../components/glass/GlassFolder'
type Sheet = Parameters<typeof GlassFolder>[0]['sheets'][number]
import { SectionHead } from './SectionHead'
import { type WorkItem } from '../../data/home'
import { homeWork, useLiveProjects } from '../../data/live-work'
import { useEffect } from 'react'

function Project({ p }: { p: WorkItem }) {
  const ref = useGlassLight<HTMLLIElement>()
  const body = (
    <>
      <div className="gf-text">
        <h3>{p.name}</h3>
        <p>{p.blurb}</p>
      </div>
      <div className="gf-foot">
        <span className="gf-kind">{p.concept && <i className="gf-flag">קונספט</i>}{p.kind}{p.year && <span className="en"> · {p.year}</span>}</span>
        <span className="gf-go" aria-hidden="true"><ArrowUpLeft /></span>
      </div>
    </>
  )
  const folder = (
    <GlassFolder className={p.wide ? 'gf--wide' : ''} tint={p.tint} sheets={[0, 1, 2].map((k) => (p.shots[k] ? { src: p.shots[k] } : { node: <span className={`gf-blank gf-blank--${'abc'[k]}`}><RMark /></span> })) as [Sheet, Sheet, Sheet]}>
      {body}
    </GlassFolder>
  )
  return (
    <li className="sw2__item" ref={ref}>
      {p.external
        ? <a href={p.href} className="sw2__link" target="_blank" rel="noopener noreferrer">{folder}</a>
        : <TLink to={p.href} className="sw2__link">{folder}</TLink>}
    </li>
  )
}

/** The fourth folder is the visitor's: empty sheets waiting for their project. */
function NextProject({ wide }: { wide?: boolean }) {
  const ref = useGlassLight<HTMLLIElement>()
  const blank = (k: string) => ({ node: <span className={`gf-blank gf-blank--${k}`}><RMark /></span> })
  return (
    <li className="sw2__item sw2__item--next" ref={ref}>
      <TLink to="#contact" className="sw2__link">
        <GlassFolder className={wide ? 'gf--wide' : ''} tint="rgba(255, 104, 0, .34)" sheets={[blank('a'), blank('b'), blank('c')]}>
          <div className="gf-text">
            <h3>הפרויקט הבא שלכם</h3>
            <p>ספרו לנו מה אתם רוצים לבנות, ונתחיל מהמחקר.</p>
          </div>
          <div className="gf-foot">
            <span className="gf-kind">שיחת היכרות</span>
            <span className="gf-go gf-go--accent" aria-hidden="true"><ArrowUpLeft /></span>
          </div>
        </GlassFolder>
      </TLink>
    </li>
  )
}

/*
  Selected work. The section holds still on screen while you scroll, and the scroll rolls the four folders sideways,
  one after another; each folder opens as it reaches the middle of the screen. The button to all the work comes last.
  Same on phones and desktop. Reduced motion: no hold, the row simply scrolls sideways by hand.
*/
export function SelectedWork() {
  const root = useRef<HTMLElement>(null)
  const live = useLiveProjects()
  const work = homeWork(live)
  // the admin's work can arrive after the row was measured: measure again
  useEffect(() => { requestAnimationFrame(() => ScrollTrigger.refresh()) }, [work])

  useGsap(root, () => {
    const q = gsap.utils.selector(root)
    const stage = q('.sw2__stage')[0] as HTMLElement
    const row = q('.sw2__row')[0] as HTMLElement
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      // how far the row has to travel so its last element (the button) ends inside the screen
      const travel = () => Math.max(0, row.scrollWidth - row.clientWidth)
      // only the folder nearest the middle of the screen is open: one fan at a time, like hovering in the reference
      const open = () => {
        const mid = innerWidth / 2
        const all = q('.sw2__item') as HTMLElement[]
        let best: HTMLElement | null = null
        let bestD = Infinity
        all.forEach((el) => {
          const r = el.getBoundingClientRect()
          const d = Math.abs(r.left + r.width / 2 - mid)
          if (d < bestD) { bestD = d; best = el }
        })
        all.forEach((el) => el.classList.toggle('is-open', el === best))
      }
      // The section pins with every folder in view and holds for a beat (the visitor takes in the whole
      // row, with room under the folders) before the scroll starts rolling it sideways.
      // RTL: the row starts on the right and runs off to the left, so it rolls to the right.
      const HOLD = 0.35 // share of the move, as a pause at the start
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: stage, start: 'center center', end: () => `+=${travel() * 1.15 * (1 + HOLD)}`, pin: true, scrub: 0.6,
          invalidateOnRefresh: true, anticipatePin: 1, onUpdate: open, onRefresh: open,
        },
      })
      tl.to({}, { duration: HOLD })
      tl.fromTo(q('.sw2__rail'), { x: 0 }, { x: () => travel(), duration: 1 })
    })
  })

  return (
    <section className="h2s sw2" id="work" ref={root} aria-labelledby="sw2-title" data-noflow>
      <div className="sw2__stage">
        <div className="wrap">
          <SectionHead
            id="sw2-title"
            eyebrow="Selected work"
            title={<>כל פרויקט <strong>מתחיל ברעיון.</strong></>}
            text="עיצוב, פיתוח וטכנולוגיה שמתחברים לחוויה דיגיטלית אחת, שנבנתה סביב הצרכים הייחודיים של כל עסק."
          />
        </div>
        <div className="sw2__row">
          <div className="sw2__rail">
            <ul className="sw2__grid">
              {work.map((p) => <Project key={p.id} p={p} />)}
              <NextProject wide={work.some((p) => p.wide)} />
            </ul>
            <div className="sw2__end">
              <TLink to="/work" className="sw2__all"><span>לכל העבודות</span><i aria-hidden="true"><ArrowLeft /></i></TLink>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
