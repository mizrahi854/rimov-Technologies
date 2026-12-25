import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ScrollTrigger } from '../../lib/gsap'
import { TLink } from '../../components/Transition'
import { App, goTo, I, quad, R, useScroll, type AppName } from './kit'

/* What we build: the scroll walks down the list, and each line has its own drawing that moves with it (--p, 0 to 1). */
const BUILD = [
  { t: 'מערכת ניהול לעסק', s: 'CRM, משימות, עובדים, תשלומים ופורטל ללקוחות, במסך אחד שבנוי סביבכם.', to: '/services/crm', Art: Laptop },
  { t: 'סוכן AI שעונה', s: 'תשובה ראשונה בוואטסאפ ובאתר, ואתם ממשיכים משם.', to: '/services/automations', Art: Windows },
  { t: 'אוטומציות וחיבורים', s: 'פעולה אחת מפעילה את כל השאר לפי הסדר, לבד.', to: '/services/automations', Art: Switches },
  { t: 'אפליקציה לצוות', s: 'אותה מערכת בטלפון, למי שעובד מחוץ למשרד.', to: '/services/apps', Art: Hand },
]
const N = BUILD.length

export function Builds() {
  const root = useRef<HTMLElement>(null)
  const show = useRef<HTMLDivElement>(null)
  const [on, setOn] = useState(0)
  useScroll(root, (_, $) => {
    const scenes = $('.y-scene'), fill = $('.bl-fill')[0], last: string[] = []
    const st = ScrollTrigger.create({
      trigger: $('.y-track')[0], start: 'top top', end: 'bottom bottom', scrub: true,
      onUpdate: ({ progress }) => {
        const x = Math.min(N - 0.0001, progress * N), k = Math.floor(x)
        setOn(k)
        // only what changed is written: every write makes the browser restyle a whole drawing
        scenes.forEach((s, i) => { const p = Math.max(0, Math.min(1, x - i)).toFixed(3); if (last[i] !== p) s.style.setProperty('--p', last[i] = p) })
        fill.style.setProperty('--go', progress.toFixed(4))
      },
    })
    scenes.forEach((s) => s.style.setProperty('--p', '0'))
    return () => { st.kill(); scenes.forEach((s) => s.style.removeProperty('--p')); fill.style.removeProperty('--go') }
  })
  // the drawings are made at 480×623 and cover the frame they get
  useEffect(() => {
    const el = show.current!
    const fit = () => el.style.setProperty('--fit', String(Math.max(el.clientWidth / 480, el.clientHeight / 623)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const pick = (i: number) => {
    const track = root.current!.querySelector<HTMLElement>('.y-track')!
    if (track.offsetHeight > innerHeight * 1.5) goTo(track, (i + 0.55) / N)
    else setOn(i)
  }
  return (
    <section className="y-build" id="builds" ref={root} aria-labelledby="bl-t">
      <div className="y-track" style={{ '--len': 2.8 } as CSSProperties}>
        <div className="y-hold">
          <div className="bl">
            <div className="y-show" ref={show} data-on={on} aria-hidden="true"><div className="y-show__in">{BUILD.map(({ t, Art }) => <div key={t} className="y-scene"><Art /></div>)}</div></div>
            <div className="bl-side">
              <p className="op-chip"><I n="box" s={1.7} />מה אנחנו בונים</p>
              <h2 id="bl-t" className="hd__t">מערכות שנבנות סביב העסק שלכם.</h2>
              <div className="bl-list">
                <span className="bl-rail" aria-hidden="true"><i className="bl-fill" /></span>
                {BUILD.map((b, i) => (
                  <div key={b.t} className={`bl-row${on === i ? ' is-on' : ''}`}>
                    <button type="button" aria-expanded={on === i} aria-controls={`bl-${i}`} onClick={() => pick(i)}><small className="en">{`0${i + 1}`}</small>{b.t}</button>
                    <div className="bl-more" id={`bl-${i}`} inert={on !== i}><div><p>{b.s}</p><TLink to={b.to}>עוד על זה<I n="arrow" s={1.8} /></TLink></div></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => <g transform={`translate(${x} ${y}) scale(${s})`}><path className="y-cloud" d="M0 18c4-6 9-7 13-4 3-9 14-12 20-5 6-7 17-4 18 4 6-2 11 0 14 5z" /></g>
const Curves = ({ h = 74 }: { h?: number }) => (
  <svg viewBox="0 0 200 74" height={h} preserveAspectRatio="none"><g className="y-curves"><path d="M2 60C40 20 70 6 104 26s60 40 94 16" /><path d="M2 66c40 0 60-16 90-34S150 6 198 40" /><path d="M2 40c30 26 60 30 92 14s60-46 104-44" /></g></svg>
)

/** One client, held in the hand: the card fans out of its stack and fills in. */
/** The screen shown on the laptop, laid onto its tilted display. */
function Laptop() {
  const deck: [number, number][] = [[86, 389], [416, 283], [590, 398], [276, 546]]
  return (
    <>
      <svg viewBox="0 0 480 623">
        <defs>
          <filter id="y-grain"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" /><feColorMatrix values="0 0 0 0 .55 0 0 0 0 .55 0 0 0 0 .55 0 0 0 .75 -.32" /></filter>
          <linearGradient id="y-desk" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#000" /><stop offset=".78" stopColor="#0b0b0b" /><stop offset="1" stopColor="#4a4a4c" /></linearGradient>
        </defs>
        <Cloud x={84} y={62} s={0.42} /><Cloud x={0} y={106} s={1.1} /><Cloud x={428} y={104} s={0.7} />
        <path d="M0 352 480 200V623H0z" fill="url(#y-desk)" /><path d="M0 352 480 200V623H0z" filter="url(#y-grain)" opacity=".5" style={{ clipPath: 'polygon(0 57%,100% 32%,100% 100%,0 100%)' }} />
        <path d="M86 390 274 548q8 6 18 3L620 438V400L420 282z" fill="#fff" stroke="#111" strokeWidth="1.2" /><path d="M86 390v8L272 556q9 7 20 4l330-110" fill="none" stroke="#111" strokeWidth="1.2" />
        <path d="M63 150q-1-10 9-13L390 38q12-3 13 9l16 232q1 8-7 11L92 387q-9 3-10-7z" fill="#0a0a0a" stroke="#0a0a0a" strokeWidth="3" /><path d="M59 153 77 382q1 8 9 7" fill="none" stroke="#111" />
      </svg>
      <div className="y-deck" style={{ transform: quad(660, 330, deck) }}><div>{Array.from({ length: 60 }, (_, i) => <i key={i} className={i % 15 > 12 ? 'd' : ''} />)}</div><b /></div>
      <div className="y-screen" style={{ transform: quad(900, 620, [[71, 146], [395, 45], [411, 277], [89, 381]]) }}>
        <header><R /><nav><b>לידים</b><span>לקוחות</span><span>משימות</span><span>דוחות</span></nav><i /></header>
        <div className="y-screen__g">
          <div className="p big"><small>היום</small><strong>שלושה לידים חדשים ממתינים לתשובה</strong><em>דחוף</em></div>
          <div className="p wide"><small>פניות</small><Curves h={118} /></div>
          <div className="p bars"><small>עסקאות</small><span><b style={{ height: 62 }} /><b className="o" style={{ height: 84 }} /><b className="e" style={{ height: 46 }} /></span></div>
          <div className="p"><small>חדשים</small><strong>12</strong></div><div className="p"><small>בשיחה</small><strong>18</strong></div>
          <div className="p list">{['אתר ומערכת הזמנות', 'מערכת לניהול פרויקטים', 'חיבור לוואטסאפ', 'אפליקציה לצוות'].map((t, i) => <p key={t} className={i === 1 ? 'on' : ''}><i />{t}</p>)}</div>
          <div className="p donut"><small>יעד חודשי</small><svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="22" /><circle className="v" cx="30" cy="30" r="22" pathLength={100} /></svg></div>
          <div className="p"><small>הצעות</small><strong>16</strong></div><div className="p"><small>נסגרו</small><strong>9</strong></div>
        </div>
      </div>
    </>
  )
}

/** The agent looking in through the windows of the apps where customers write. */
function Windows() {
  return (
    <>
      <svg viewBox="0 0 480 623"><Cloud x={40} y={150} s={0.9} /><Cloud x={360} y={96} s={1.1} /><Cloud x={300} y={470} s={0.8} /></svg>
      {(['whatsapp', null, 'gmail'] as const).map((a, i) => <div key={i} className={`y-port y-port--${i}`}><span><b>{a && <App n={a} />}</b></span></div>)}
      <div className="y-bot"><svg viewBox="0 0 150 130"><path d="M75 28V12" /><circle cx="75" cy="8" r="6" className="k" /><path className="ear" d="M14 62h-8v26h8M136 62h8v26h-8" /><rect x="14" y="26" width="122" height="94" rx="46" className="w" /><rect x="26" y="52" width="98" height="38" rx="19" className="k" /><g className="eyes"><circle cx="55" cy="71" r="8" /><circle cx="95" cy="71" r="8" /></g><path d="M62 104q13 8 26 0" /></svg></div>
      <div className="y-said">היי, אפשר לקבוע תור למחר?</div>
      <div className="y-typing"><i /><i /><i /></div>
      <div className="y-ans">בטח! 10:30 מתאים?</div>
    </>
  )
}

/** Three switches on one line: the scroll turns them on one after the other. */
function Switches() {
  const apps: AppName[] = ['whatsapp', 'calendar', 'gmail']
  return (
    <>
      <svg viewBox="0 0 480 623">
        <Cloud x={26} y={92} s={0.9} /><Cloud x={384} y={60} s={1} /><Cloud x={398} y={520} s={0.9} />
        <path className="sw-pipe" d="M-10 172H60M372 172h40q34 0 34 34v72q0 32-34 32H398M110 310H66q-34 0-34 34v70q0 34 34 34h20M398 448h92" /><path className="sw-run" pathLength={100} d="M-10 172H412q34 0 34 34v72q0 32-34 32H66q-34 0-34 34v70q0 34 34 34H490" />
      </svg>
      {apps.map((a, i) => <div key={a} className="swt" style={{ '--i': i } as CSSProperties}><span><b /></span><i><App n={a} /></i></div>)}
      <div className="y-ping y-ping--b"><I n="check" s={2.4} />שלוש פעולות, בלי לגעת</div>
    </>
  )
}

/** The same system on a phone, held in a line-drawn hand. */
function Hand() {
  return (
    <>
      <svg viewBox="0 0 480 623">
        <Cloud x={226} y={96} s={0.7} /><Cloud x={316} y={186} s={0.95} /><Cloud x={16} y={274} s={1.1} />
        <g className="y-hand">
          <path d="M92 196c-8 10-8 34 2 62 6 14 18 26 34 28l30-60z" />
          <path d="M262 168c12-14 28-8 38 14 14 32 34 60 66 74 44 18 84 52 96 92 5 18 6 34 18 48v230h-30c-20-34-50-56-92-70-50-14-96-34-134-66-30-26-52-52-46-88l96-90z" />
          <path className="soft" d="M300 240c18 26 50 34 84 28-24-8-46-22-62-40z" /><path className="soft" d="M380 470c30 2 56-6 80-16l20 60v90c-20-50-52-96-100-134z" />
          <path className="ink" d="M480 520v90l-50-46c24-8 40-22 50-44z" />
        </g>
      </svg>
      <div className="y-ph" style={{ transform: quad(300, 640, [[79, 103], [205, 97], [383, 387], [249, 434]]) }}>
        <div className="y-ph__in">
          <header><R /><b>היום שלי</b><i /></header>
          <div className="c"><small>המשימה הבאה</small><strong>פגישת אפיון בשעה 10:30</strong><em>בדרך</em></div>
          <div className="c"><small>פניות</small><Curves h={96} /></div>
          <div className="c bars"><small>השבוע</small><span><b style={{ height: 70 }} /><b className="o" style={{ height: 96 }} /><b className="e" style={{ height: 50 }} /></span></div>
        </div>
      </div>
      <svg viewBox="0 0 480 623" className="y-fingers">
        <path className="side" d="M79 103q-10 1-8 12l170 330q6 10 20 7l118-44q14-6 8-18" />
        <g className="y-hand">
          <path d="M112 292c-12-20-6-42 18-44 16-2 34-4 46 0 16 6 16 30 4 40-10 9-24 12-34 18-14 8-26 0-34-14z" />
          <path d="M128 366c-14-20-8-46 16-52 26-6 58-12 82-10 20 2 30 24 18 38-10 12-32 12-48 18-20 8-52 26-68 6z" />
          <path d="M166 432c-16-18-12-42 10-52 24-10 58-18 82-14 20 4 26 26 12 38-12 10-32 14-46 22-18 10-42 22-58 6z" />
          <path className="nail" d="M122 262c-6 8-6 18-2 26M140 330c-7 9-7 20-2 30M176 396c-7 8-7 18-2 26" />
        </g>
      </svg>
      <div className="y-ping"><I n="check" s={2.4} />המשימה הושלמה</div>
    </>
  )
}
