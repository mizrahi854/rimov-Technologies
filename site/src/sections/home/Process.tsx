import { useRef, type CSSProperties } from 'react'
import { gsap, MQ_DESKTOP } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'

/*
  1:1 rebuild of reference/04-process-reference.png (968×1410 canvas).
  Desktop: every element is positioned in % of that canvas and sized in cqw, so the
  composition scales exactly. Motion follows the Lazarev process shot: the line draws
  with scroll, branches extend to each step, artwork floats in.
*/

type Box = { l: number; t: number; w: number; h: number }
const at = (b: Box): CSSProperties => ({ left: `${b.l}%`, top: `${b.t}%`, width: `${b.w}%`, height: `${b.h}%` })

function X({ style, className = '' }: { style?: CSSProperties; className?: string }) {
  return <span className={`px ${className}`} style={style}><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0L100 100M100 0L0 100" /></svg></span>
}

function ArtPlanning() {
  return (
    <>
      <div className="pa pa--card pa-brief" style={at({ l: 2.3, t: 5.4, w: 46, h: 70 })}>
        <p className="pa-brief__t en">Brief</p>
        <span className="pa-brief__mark" />
        <i className="pa-bar" style={{ top: '27%', width: '82%' }} /><i className="pa-bar" style={{ top: '35%', width: '82%' }} />
        <span className="pa-brief__chk" style={{ top: '50%', right: '52%' }} /><i className="pa-bar" style={{ top: '50%', right: '60%', left: 'auto', width: '24%' }} />
        <span className="pa-brief__chk" style={{ top: '50%', right: '10%' }} /><i className="pa-bar" style={{ top: '50%', right: '18%', left: 'auto', width: '24%' }} />
        <span className="pa-brief__chk" style={{ top: '57%', right: '52%' }} /><i className="pa-bar" style={{ top: '57%', right: '60%', left: 'auto', width: '24%' }} />
        <span className="pa-brief__chk" style={{ top: '57%', right: '10%' }} /><i className="pa-bar" style={{ top: '57%', right: '18%', left: 'auto', width: '24%' }} />
        <i className="pa-bar" style={{ top: '70%', width: '82%' }} />
        <i className="pa-rule" style={{ top: '78%' }} /><i className="pa-rule" style={{ top: '84%' }} /><i className="pa-rule" style={{ top: '90%' }} />
      </div>
      <div className="pa pa-wf" style={at({ l: 53, t: 13, w: 20, h: 27 })}><X style={{ height: '72%' }} /><i className="pa-bar" style={{ top: '80%', left: 0, width: '85%' }} /><i className="pa-bar" style={{ top: '90%', left: 0, width: '55%' }} /></div>
      <div className="pa pa-wf" style={at({ l: 76.5, t: 22, w: 20, h: 27 })}><X style={{ height: '72%' }} /><i className="pa-bar" style={{ top: '80%', left: 0, width: '85%' }} /><i className="pa-bar" style={{ top: '90%', left: 0, width: '55%' }} /></div>
      <div className="pa" style={at({ l: 20, t: 79, w: 11, h: 10 })}><X style={{ height: '100%' }} /></div>
      <div className="pa pa--card pa-gantt" style={at({ l: 36.5, t: 52, w: 54, h: 44 })}>
        <i className="pa-gantt__ax" /><i className="pa-gantt__v" style={{ left: '43%' }} /><i className="pa-gantt__v" style={{ left: '76%' }} /><i className="pa-gantt__base" />
        <span className="pa-gantt__s en" style={{ left: '7%', top: '72%', width: '33%' }}>step 1</span>
        <span className="pa-gantt__s en" style={{ left: '33%', top: '50%', width: '26%' }}>step 2</span>
        <span className="pa-gantt__s en" style={{ left: '50%', top: '28%', width: '35%' }}>step 3</span>
        <span className="pa-gantt__s pa-gantt__s--final en" style={{ left: '74%', top: '13%', width: '24%' }}>Final</span>
      </div>
    </>
  )
}

function Persona({ name, img, box, big }: { name: string; img: string; box: Box; big?: boolean }) {
  return (
    <div className={`pa pa--card pa-per${big ? ' pa-per--big' : ''}`} style={at(box)}>
      <img className="pa-per__img" src={img} alt="" width={48} height={48} loading="lazy" />
      <p className="pa-per__n en">{name}<small>{big ? '35 y.o.' : '30 y.o.'}</small></p>
      <dl className="pa-per__rows en">
        <dt>Country</dt><dd style={{ width: '88%' }} /><dt>Job</dt><dd style={{ width: '40%' }} /><dt>Hobbies</dt><dd style={{ width: '62%' }} /><dt /><dd style={{ width: '76%' }} /><dt /><dd style={{ width: '52%' }} />
      </dl>
    </div>
  )
}

function ArtResearch() {
  const rows: [string, string, string][] = [['Usability', '-', '+'], ['Trends', '-', '-'], ['Content', '+', '-'], ['Simple', '-', '+']]
  return (
    <>
      <Persona name="Rob Daynes" img="/media/process/rob.webp" box={{ l: 27.5, t: 4, w: 27.6, h: 35 }} />
      <Persona name="Mary Tompson" img="/media/process/mary.webp" box={{ l: 2.4, t: 34, w: 35.8, h: 47 }} big />
      <div className="pa pa--card pa-tbl en" style={at({ l: 47, t: 30, w: 49, h: 65 })}>
        <span /><span>Competitor 1</span><span>Competitor 2</span>
        {rows.map(([k, a, b]) => (<>
          <span key={k}>{k}</span><span className={a === '+' ? 'is-p' : 'is-m'}>{a}</span><span className={b === '+' ? 'is-p' : 'is-m'}>{b}</span>
        </>))}
      </div>
    </>
  )
}

function Browser({ box, children, className = '' }: { box: Box; children: React.ReactNode; className?: string }) {
  return (
    <div className={`pa pa--card pa-win ${className}`} style={at(box)}>
      <div className="pa-win__bar"><i /><b>•••</b></div>
      {children}
    </div>
  )
}

function ArtPrototype() {
  return (
    <>
      <svg className="pa pa-spark" style={at({ l: 2, t: 4, w: 8, h: 12 })} viewBox="0 0 30 30" aria-hidden="true">
        <path d="M2 2l16 18M24 0l3 12M0 26l12 2" />
      </svg>
      <Browser box={{ l: 8.7, t: 13, w: 43.6, h: 49 }} className="pa-win--a">
        <X style={{ left: '5%', top: '18%', width: '90%', height: '42%' }} className="abs" />
        <i className="pa-bar" style={{ top: '66%', left: '5%', width: '42%', height: '6%', background: '#b5b5b5' }} />
        <X style={{ left: '5%', top: '76%', width: '28%', height: '18%' }} className="abs" /><X style={{ left: '36%', top: '76%', width: '28%', height: '18%' }} className="abs" /><X style={{ left: '67%', top: '76%', width: '28%', height: '18%' }} className="abs" />
      </Browser>
      <Browser box={{ l: 46, t: 38, w: 52, h: 60 }} className="pa-win--b">
        <X style={{ left: '5%', top: '17%', width: '42%', height: '39%' }} className="abs" />
        <i className="pa-bar" style={{ top: '19%', left: '52%', width: '42%', height: '7%', background: '#b5b5b5' }} />
        <i className="pa-bar" style={{ top: '31%', left: '52%', width: '28%' }} /><i className="pa-bar" style={{ top: '35%', left: '52%', width: '21%' }} />
        <i className="pa-bar" style={{ top: '41%', left: '52%', width: '6%', height: '2.6%' }} />
        <span className="pa-buy en" style={{ top: '47%', left: '52%', width: '31%' }}>Buy</span>
        <X style={{ left: '5%', top: '66%', width: '28%', height: '22%' }} className="abs" /><X style={{ left: '36%', top: '66%', width: '28%', height: '22%' }} className="abs" /><X style={{ left: '67%', top: '66%', width: '28%', height: '22%' }} className="abs" />
      </Browser>
      <svg className="pa pa-squig" style={at({ l: 34, t: 81, w: 12, h: 6 })} viewBox="0 0 60 14" aria-hidden="true">
        <path d="M1 11c8 1 14-1 20-3 4-2 4-7 0-6-4 2-3 9 4 9 5 0 7-4 9-7 2-2 4 0 2 3-2 4 2 5 6 4 6-2 10-6 17-6" />
      </svg>
    </>
  )
}

function ArtTesting() {
  return (
    <>
      <Browser box={{ l: 20, t: 22, w: 49, h: 66 }} className="pa-heat">
        <i className="pa-bar" style={{ top: '22%', left: '50%', width: '42%', height: '9%', background: '#2a2a2a' }} />
        <i className="pa-bar" style={{ top: '36%', left: '50%', width: '36%', height: '1.5%' }} /><i className="pa-bar" style={{ top: '40%', left: '50%', width: '30%', height: '1.5%' }} />
        <i className="pa-bar" style={{ top: '55%', left: '62%', width: '20%', height: '7%', background: '#1d3a73' }} />
        <div className="pa-heat__map" aria-hidden="true">
          {[[22, 14, 16], [42, 30, 12], [41, 52, 22], [56, 58, 17], [64, 72, 13], [10, 58, 13], [20, 82, 14], [38, 86, 13]].map(([x, y, s], k) => (
            <span key={k} style={{ left: `${x}%`, top: `${y}%`, width: `${s}%` }} />
          ))}
        </div>
      </Browser>
      <div className="pa pa--card pa-resp en" style={at({ l: 5, t: 4, w: 49, h: 21 })}><small>Respondent #1</small><p>Completed the task <em>successfully</em></p></div>
      <div className="pa pa--card pa-resp en" style={at({ l: 62, t: 58, w: 37, h: 16 })}><small>Respondent #2</small><p>Completed the task <em>successfully</em></p></div>
      <div className="pa pa--card pa-resp en" style={at({ l: 1.3, t: 81, w: 36, h: 15 })}><small>Respondent #3</small><p><em className="y">Small problems</em> when ordering</p></div>
    </>
  )
}

type Step = { side: 'r' | 'l'; title: string; tag: string; body: string; y: number; dot: number; copy: Box; art: Box; Art: () => React.JSX.Element }
// side 'r' = copy right of the line (steps 1, 3), 'l' = copy left of the line (steps 2, 4)
const STEPS: Step[] = [
  { side: 'r', title: 'אפיון', tag: 'Planning', y: 73, dot: 675, copy: { l: 59.5, t: 4.3, w: 27.3, h: 9 }, art: { l: 15.5, t: 4.3, w: 32, h: 17 }, Art: ArtPlanning,
    body: 'אפיון חוויית משתמש הם חלק בלתי נפרד מתהליך היצירה של כל ממשק דיגיטלי, בתהליך האפיון אנו יוצרים הדמיה אינטרקטיבית על מנת לתכנן את פונקציונאל האתר וליצור מוצר יעיל ונוח.' },
  { side: 'l', title: 'מחקר', tag: 'Research', y: 410, dot: 414, copy: { l: 13.8, t: 28.2, w: 27, h: 9 }, art: { l: 54.8, t: 23.8, w: 34.1, h: 13.5 }, Art: ArtResearch,
    body: 'המחקר נועד לוודא שהמוצר מפותח בצורה נכונה ולקהל היעד הנכון. כל זאת על מנת להבין את הצרכים, ההתנהגות וההעדפות של המשתמשים והיעדים העסקיים של הארגון.' },
  { side: 'r', title: 'בניית אב טיפוס', tag: 'Prototyping', y: 777, dot: 625, copy: { l: 59.5, t: 54.3, w: 27.3, h: 9 }, art: { l: 9.3, t: 46.5, w: 40.3, h: 18.8 }, Art: ArtPrototype,
    body: 'בניית פרוטוטייפ היא סקירה ויזואלית של האתר לפני שלב הפיתוח, מה שמאפשר קבלת פידבק ממשתמשים פוטנציאליים והארגון עצמו. שלב זה חוסך בממוצע עד 50% בזמני ועלויות הפיתוח.' },
  { side: 'l', title: 'בדיקות שמישות', tag: 'Usability Testing', y: 1198, dot: 415, copy: { l: 15.8, t: 84.2, w: 25, h: 9 }, art: { l: 53.7, t: 76.2, w: 39.3, h: 15.2 }, Art: ArtTesting,
    body: 'מבחן מעבדה התנהגותי בו אנו בונים תסריטי שימוש ומפגישים את הממשק עם משתמשים שמייצגים את קהל היעד על מנת לבחון איך הם מתנהגים ומתמודדים עם ממשק האתר.' },
]
const W = 968, H = 1410, LINE_X = 492

export function Process() {
  const root = useRef<HTMLElement>(null)

  useGsap(root, () => {
    const mm = gsap.matchMedia()
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const stage = root.current!.querySelector('.prc__stage')!
      gsap.fromTo('.prc__spine i', { scaleY: 0 }, {
        scaleY: 1, ease: 'none',
        scrollTrigger: { trigger: stage, start: 'top 60%', end: 'bottom 70%', scrub: 0.5 },
      })
      gsap.utils.toArray<HTMLElement>('.prc__step').forEach((s) => {
        const tl = gsap.timeline({ scrollTrigger: { trigger: s.querySelector('.prc__copy'), start: 'top 72%', once: true } })
        tl.fromTo(s.querySelector('.prc__branch'), { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: 'power3.inOut' })
          .fromTo(s.querySelector('.prc__dot'), { scale: 0 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' }, '-=0.15')
          .from(s.querySelectorAll('.prc__copy > *'), { y: 24, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out' }, '-=0.3')
          .from(s.querySelectorAll('.prc__art > .pa'), { y: 50, opacity: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out' }, 0.2)
      })
    })
    mm.add(MQ_DESKTOP, () => {
      // Lazarev-style drift: artwork layers move at slightly different rates
      gsap.utils.toArray<HTMLElement>('.prc__art').forEach((a) => {
        gsap.fromTo(a, { y: 60 }, { y: -60, ease: 'none', scrollTrigger: { trigger: a, start: 'top bottom', end: 'bottom top', scrub: true } })
      })
    })
  })

  return (
    <section className="prc on-dark" id="process" ref={root} aria-labelledby="proc-title">
      <h2 className="sr-only" id="proc-title">תהליך העבודה</h2>
      <div className="prc__stage" style={{ ['--ar' as string]: `${W} / ${H}` }}>
        <span className="prc__spine" aria-hidden="true" style={{ left: `${(LINE_X / W) * 100}%`, top: `${(73 / H) * 100}%`, height: `${((1198 - 73) / H) * 100}%` }}><i /></span>
        <ol className="prc__list">
          {STEPS.map((s) => {
            const from = Math.min(s.dot, LINE_X), to = Math.max(s.dot, LINE_X)
            return (
              <li key={s.tag} className={`prc__step prc__step--${s.side}`}>
                <span className="prc__branch" aria-hidden="true" style={{ left: `${(from / W) * 100}%`, width: `${((to - from) / W) * 100}%`, top: `${(s.y / H) * 100}%` }} />
                <span className="prc__dot" aria-hidden="true" style={{ left: `${(s.dot / W) * 100}%`, top: `${(s.y / H) * 100}%` }} />
                <div className="prc__copy" style={{ left: `${s.copy.l}%`, top: `${s.copy.t}%`, width: `${s.copy.w}%` }}>
                  <h3 className="prc__t">{s.title}</h3>
                  <span className="prc__tag en">{s.tag}</span>
                  <p className="prc__d">{s.body}</p>
                </div>
                <div className="prc__art" aria-hidden="true" style={{ ...at(s.art), ['--bar' as string]: `${s.art.w / s.art.h}` }}><s.Art /></div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
