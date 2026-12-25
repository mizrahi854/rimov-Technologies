import { useRef, type CSSProperties } from 'react'
import { App, drawLines, Hd, I, Stage, Typed, useScroll, type Pick } from './kit'

/*
  Automations: one enquiry goes through the whole process on a dark board. The board holds still and the visitor's scroll
  builds it from right to left, then sends the enquiry through it. On phones the same steps stack and light up in turn.
*/
const LINKS = [
  'M1077 225C1040 225 1056 169 1019 169',
  'M1077 225h-8q-21 0-21 21v245q0 21-21 21h-29',
  'M713 169h-8q-23 0-23 23v72q0 23-23 23h-17',
  'M387 285h-14q-30 0-30-30v-99q0-35-42-35', 'M387 285h-86', 'M387 285h-14q-30 0-30 30v98q0 34-42 34',
]
const ENDS: [number, number, string][] = [[1077, 225, '#fff'], [1019, 169, '#ff6800'], [998, 512, '#a893ff'], [713, 169, '#fff'], [642, 287, '#ff6800'], [387, 285, '#fff'], [301, 121, '#fff'], [301, 285, '#fff'], [301, 447, '#fff']]
const OUTS = [['slack', 'Slack', 'הודעה לצוות'], ['sheets', 'Google Sheets', 'שורה חדשה בטבלה'], ['star', 'כרטיס לקוח', 'ליד חדש במערכת']] as const
const Dots = () => <s className="nd__dots"><u /><u /><u /></s>

export function Flow() {
  const root = useRef<HTMLElement>(null)
  useScroll(root, (reel, $, film) => {
    if (innerWidth < 761) {
      $('.nd').forEach((n) => film(n, (tl) => { tl.from(n, { y: 44, opacity: 0 }, 0).fromTo([...n.querySelectorAll('.y-ch')], { opacity: 0 }, { opacity: 1, duration: 0.04, stagger: 0.012, ease: 'none' }, 0.3).from([...n.querySelectorAll('.nd__ok')], { scale: 0, ease: 'back.out(2.4)' }, 0.45) }, { at: 0.25 }))
      return
    }
    const track = $('.y-track')[0]
    reel(track, 'top 100%', 'top top').from($('.fb'), { scale: 0.8, rotateX: 24, y: 60, duration: 1, ease: 'none' })
    const tl = reel(track, 'top 30%', 'bottom 104%')
    build(tl, $)
  })
  return (
    <section className="y-flow" ref={root} aria-labelledby="y-flow-t">
      <div className="wrap"><Hd id="y-flow-t" chip="אוטומציות" icon="bolt" lines={['פנייה נכנסת.', 'המערכת כבר מטפלת.']} text="היא מבינה במה מדובר, מכינה תשובה ומעבירה למי שצריך. לכם נשאר רק לאשר." cta="רוצה אוטומציה כזאת" /></div>
      <div className="y-track" style={{ '--len': 2.2 } as CSSProperties}>
        <div className="y-hold">
          <div className="fb">
            <Stage w={1391} h={640} className="fb__map">
              <svg className="y-wires" width="1391" height="640">
                {LINKS.map((d, i) => <path key={i} className="l" d={d} pathLength={1} />)}{LINKS.map((d, i) => <path key={i} className="g" d={d} pathLength={100} />)}
                {ENDS.map(([x, y, c]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="5" fill={c} />)}
              </svg>
              <div className="nd nd--t" dir="rtl"><header><I n="bolt" /><b>פנייה חדשה</b><Dots /></header><p className="f"><App n="gmail" />התקבל מייל חדש</p><small>תנאים</small><p className="f">הנושא מכיל</p><p className="f o">הצעת מחיר</p></div>
              <div className="nd nd--a" dir="rtl"><header><I n="spark" /><b>סוכן AI</b><em className="run">הפעלה <I n="arrow" /></em></header><div className="ta"><Typed>לקרוא את הפנייה,</Typed><br /><Typed>להבין מה הלקוח צריך</Typed><br /><Typed>ולסווג לקטגוריה.</Typed></div><p className="ch"><span>שירות</span><span>מכירות</span><span>שיתוף פעולה</span></p></div>
              <div className="nd nd--p" dir="rtl"><header><I n="send" /><b>תשובה</b><Dots /></header><small>טיוטה שמחכה לאישור</small><div className="ta"><Typed>תודה שפניתם! קיבלנו את</Typed><br /><Typed>הבקשה, ונחזור אליכם עם</Typed><br /><Typed>הצעה מסודרת.</Typed></div></div>
              <div className="nd nd--r" dir="rtl"><header><I n="branch" /><b>ניתוב</b><Dots /></header><small>לפי סוג הפנייה</small>{['שירות', 'מכירות', 'שיתוף פעולה'].map((t, i) => <p key={t} className={`f rt--${i}`}><u />{t}</p>)}</div>
              {OUTS.map(([a, t, s], i) => <div key={a} className={`nd nd--o nd--o${i}`} dir="rtl"><App n={a} /><span><b>{t}</b><small>{s}</small></span><em className="nd__ok"><I n="check" s={2.6} /></em></div>)}
            </Stage>
          </div>
        </div>
      </div>
    </section>
  )
}

function build(tl: gsap.core.Timeline, $: Pick) {
  const node = (s: string, at: number) => tl.from($(s), { opacity: 0, scale: 0.7, y: 70, rotate: -5, duration: 0.7, ease: 'back.out(1.5)' }, at)
  const typed = (s: string, at: number) => tl.fromTo($(`${s} .y-ch`), { opacity: 0 }, { opacity: 1, duration: 0.03, stagger: 0.012, ease: 'none' }, at)
  const l = $('.y-flow .l'), g = $('.y-flow .g')
  const send = (els: Element[], at: number) => tl.fromTo(els, { strokeDashoffset: 14, opacity: 1 }, { strokeDashoffset: -100, duration: 0.6, ease: 'none' }, at)
  tl.from($('.y-flow circle'), { scale: 0, transformOrigin: '50% 50%', duration: 0.3, stagger: 0.2 }, 0.3)
  node('.nd--t', 0)
  drawLines(tl, l.slice(0, 2), 0.5, 0.5, 0.05); send(g.slice(0, 2), 0.6)
  node('.nd--a', 0.8); node('.nd--p', 1); typed('.nd--a', 1.2); typed('.nd--p', 1.4)
  tl.fromTo($('.run'), { backgroundColor: '#4a4a50' }, { backgroundColor: '#ff6800', duration: 0.2 }, 1.8)
  drawLines(tl, [l[2]], 1.9, 0.5); send([g[2]], 2); node('.nd--r', 2.2)
  tl.to($('.rt--1'), { backgroundColor: '#ff6800', borderColor: '#ff6800', color: '#fff', duration: 0.2 }, 2.8)
  drawLines(tl, l.slice(3), 2.8, 0.5, 0.06); send(g.slice(3), 2.9)
  ;[0, 1, 2].forEach((i) => { node(`.nd--o${i}`, 3 + i * 0.16); tl.from($(`.nd--o${i} .nd__ok`), { scale: 0, duration: 0.3, ease: 'back.out(2.4)' }, 3.6 + i * 0.16) })
  tl.to({}, { duration: 0.35 })
}
