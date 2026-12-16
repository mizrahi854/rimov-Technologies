import { TLink } from '../../components/Transition'
import { ArrowUpLeft } from '../../components/Icons'
import { RMark } from '../../components/RMark'
import { GlassFolder, useGlassLight } from '../../components/glass/GlassFolder'
import { SectionHead } from './SectionHead'
import { WORK, type WorkItem } from '../../data/home'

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
  return (
    <li className="sw2__item" ref={ref}>
      <TLink to={p.href} className="sw2__link" aria-label={`${p.name}: ${p.kind}`}>
        <GlassFolder tint={p.tint} sheets={[{ src: p.shots[0] }, { src: p.shots[1] }, { src: p.shots[2] }]}>
          {body}
        </GlassFolder>
      </TLink>
    </li>
  )
}

/** The fourth folder is the visitor's: empty sheets waiting for their project. */
function NextProject() {
  const ref = useGlassLight<HTMLLIElement>()
  const blank = (k: string) => ({ node: <span className={`gf-blank gf-blank--${k}`}><RMark /></span> })
  return (
    <li className="sw2__item sw2__item--next" ref={ref}>
      <TLink to="#contact" className="sw2__link">
        <GlassFolder tint="rgba(255, 104, 0, .34)" sheets={[blank('a'), blank('b'), blank('c')]}>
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

export function SelectedWork() {
  return (
    <section className="h2s sw2" id="work" aria-labelledby="sw2-title" data-noflow>
      <div className="wrap">
        <SectionHead
          id="sw2-title"
          eyebrow="Selected work"
          title={<>כל פרויקט <strong>מתחיל ברעיון.</strong></>}
          text="עיצוב, פיתוח וטכנולוגיה שמתחברים לחוויה דיגיטלית אחת, שנבנתה סביב הצרכים הייחודיים של כל עסק."
          link={{ to: '/work', label: 'לכל העבודות' }}
        />
        <ul className="sw2__grid">
          {WORK.map((p) => <Project key={p.id} p={p} />)}
          <NextProject />
        </ul>
      </div>
    </section>
  )
}
