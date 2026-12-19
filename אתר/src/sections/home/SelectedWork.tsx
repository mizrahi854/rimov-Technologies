import { useEffect, useRef } from 'react'
import { TLink } from '../../components/Transition'
import { ArrowUpLeft, ArrowLeft } from '../../components/Icons'
import { gsap, ScrollTrigger } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { RMark } from '../../components/RMark'
import { GlassFolder, type Sheet } from '../../components/glass/GlassFolder'
import { SectionHead } from './SectionHead'
import { type WorkItem } from '../../data/home'
import { photo, useHomeWork } from '../../data/live-work'

function Project({ p }: { p: WorkItem }) {
  const sheets = [0, 1, 2].map((k): Sheet => (p.shots[k]
    // the admin's mockups are wide scenes: frame the devices, not the empty table beside them
    ? { ...photo(p.shots[k]), pos: p.wide ? (k === 2 ? '40% 50%' : '50% 50%') : undefined }
    : { node: <span className={`gf-blank gf-blank--${'abc'[k]}`}><RMark /></span> })) as [Sheet, Sheet, Sheet]
  const folder = (
    <GlassFolder tint={p.tint} sheets={sheets}>
      <div className="gf-text">
        <h3>{p.name}</h3>
        <p>{p.blurb}</p>
      </div>
      <div className="gf-foot">
        <span className="gf-kind">{p.concept && <i className="gf-flag">קונספט</i>}{p.kind}{p.year && <span className="en">{p.year}</span>}</span>
        <span className="gf-go" aria-hidden="true"><ArrowUpLeft /></span>
      </div>
    </GlassFolder>
  )
  return (
    <li className="sw2__item">
      {/* a project never sends the visitor to the client's own domain: it opens the projects page, which is under construction */}
      <TLink to={p.external ? '/work' : p.href} className="sw2__link">{folder}</TLink>
    </li>
  )
}

/*
  Selected work. When the folders fit beside each other they simply stand there; when there are more than fit (phones,
  or three projects and up) the section holds still and the scroll rolls the row sideways. Folders open on hover or tap
  only, never by themselves. Reduced motion: no hold, the row scrolls sideways by hand.
*/
export function SelectedWork() {
  const root = useRef<HTMLElement>(null)
  const work = useHomeWork()
  const n = work?.length ?? 2
  // the admin's work can arrive after the row was measured: measure again
  useEffect(() => { if (work) requestAnimationFrame(() => ScrollTrigger.refresh()) }, [work])

  useGsap(root, () => {
    if (!work) return
    const q = gsap.utils.selector(root)
    const row = q('.sw2__row')[0] as HTMLElement
    const mm = gsap.matchMedia()
    mm.add(`(prefers-reduced-motion: no-preference)${n < 3 ? ' and (max-width: 760px)' : ''}`, () => {
      // how far the row has to travel so its last element (the button) ends inside the screen
      const travel = () => Math.max(0, row.scrollWidth - row.clientWidth)
      // The stage sticks with the row in view and holds for a beat before the scroll starts rolling it sideways
      // (position: sticky, so nothing is swapped in the layout when it starts or ends).
      // RTL: the row starts on the right and runs off to the left, so it rolls to the right.
      const HOLD = 0.35
      const sec = root.current!, stage = q('.sw2__stage')[0] as HTMLElement
      const top = () => Math.round((window.innerHeight - stage.offsetHeight) / 2)
      const length = () => Math.round(travel() * 1.15 * (1 + HOLD))
      const fit = () => { stage.style.position = 'sticky'; stage.style.top = `${top()}px`; sec.style.height = `${stage.offsetHeight + length()}px` }
      fit()
      ScrollTrigger.addEventListener('refreshInit', fit)
      gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: sec, start: () => `top ${top()}px`, end: () => `+=${length()}`, scrub: 0.6, invalidateOnRefresh: true },
      })
        .to({}, { duration: HOLD })
        .fromTo(q('.sw2__rail'), { x: 0 }, { x: () => travel(), duration: 1 })
      return () => {
        ScrollTrigger.removeEventListener('refreshInit', fit)
        stage.style.position = stage.style.top = sec.style.height = ''
      }
    })
  }, [work])

  return (
    <section className={`h2s sw2${n < 3 ? ' sw2--pair' : ''}`} id="work" ref={root} aria-labelledby="sw2-title" data-noflow>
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
            <ul className="sw2__grid" aria-busy={!work}>
              {work
                ? work.map((p) => <Project key={p.id} p={p} />)
                : [0, 1].map((k) => <li key={k} className="sw2__item" aria-hidden="true"><div className="gf gf--wait" /></li>)}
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
