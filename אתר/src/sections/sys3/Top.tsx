import { useRef, type CSSProperties, type ReactNode } from 'react'
import { Wordmark } from '../../components/Wordmark'
import { App, APPS, drawLines, Hd, I, R, useScroll, type AppName, type IconName } from './kit'

const face = (n: string) => `/media/${n}.webp`
export const FACES = ['demo/noa', 'demo/dani', 'crm/debbie', 'demo/yuval', 'demo/hila', 'crm/alex', 'demo/maayan', 'demo/oren', 'demo/naama', 'crm/alejandro'].map(face)

/* ═════════ 2. The RIMOV capsule: tools on the sides, three modules below ═════════ */

const CAP_TOOLS: AppName[] = ['whatsapp', 'gmail', 'calendar', 'sheets']

export function Capsule() {
  const root = useRef<HTMLElement>(null)
  useScroll(root, (reel, $) => {
    const phone = innerWidth < 760
    const tl = reel($('.y-cap__map')[0], 'top 88%', 'bottom 42%')
    tl.from($('.y-pill'), { scale: phone ? 1.12 : 2.1, y: phone ? 0 : 40, duration: 1.2, ease: 'power2.inOut' }, 0)
    drawLines(tl, $('.y-cap .y-wire'), 0.8, 0.8, 0.06)
    tl.from($('.y-cap .y-tool'), { opacity: 0, scale: 0.8, x: (i) => (phone ? 0 : i < 2 ? -70 : 70), duration: 0.7, stagger: 0.1 }, 0.7)
      .fromTo($('.y-ring__run'), { strokeDashoffset: 0 }, { strokeDashoffset: -170, duration: 2.6, ease: 'none' }, 0)
      .fromTo($('.y-dust circle'), { x: 0, y: 0 }, { x: (i) => -14 - (i % 4) * 9, y: (i) => 10 + (i % 5) * 7, duration: 2.6, ease: 'none' }, 0)
    $('.y-mod').forEach((m, i) => {
      const q = (x: string) => [...m.querySelectorAll(x)]
      const t = reel(m, `top ${96 - (phone ? 0 : i * 5)}%`, 'top 36%')
      t.from(m, { y: 90, duration: 0.8 }, 0).from(q('.y-mod__in'), { y: 90, duration: 1 }, 0.1)
        .from(q('.y-mod__pop'), { y: 80, scale: 0.86, opacity: 0, duration: 0.8 }, 0.4)
        .from(q('.y-prog b, .y-seg b'), { scaleX: 0, duration: 0.6, stagger: 0.12, ease: 'none' }, 0.6)
    })
  })
  return (
    <section className="y-cap" ref={root} aria-labelledby="y-cap-t">
      <div className="wrap"><Hd id="y-cap-t" chip="חיבור לכלים שלכם" icon="branch" lines={['הכלים נשארים אצלכם.', 'העבודה עוברת למקום אחד.']} text="ממשיכים לעבוד עם מה שהצוות מכיר, והכול מתעדכן ברקע במערכת אחת. את החיבורים קובעים באפיון, לפי מה שכל כלי מאפשר." /></div>
      <div className="y-cap__map" aria-hidden="true">
        <svg className="y-wires y-d" width="1092" height="286" viewBox="0 0 1092 286">
          <path className="y-wire" pathLength={1} d="M392 101H283V71a40 40 0 0 0-40-40H209" />
          <path className="y-wire" pathLength={1} d="M392 101H283v24a40 40 0 0 1-40 40H209" />
          <path className="y-wire" pathLength={1} d="M700 101H809V71a40 40 0 0 1 40-40H883" />
          <path className="y-wire" pathLength={1} d="M700 101H809v24a40 40 0 0 0 40 40H883" />
          <path className="y-wire" pathLength={1} d="M546 140V285" />
          <path className="y-wire" pathLength={1} d="M546 239H205a35 35 0 0 0-35 35v11" />
          <path className="y-wire" pathLength={1} d="M546 239H887a35 35 0 0 1 35 35v11" />
        </svg>
        <svg className="y-wires y-m" width="350" height="250" viewBox="0 0 350 250">
          <path className="y-wire" pathLength={1} d="M80 52v25a22 22 0 0 0 22 22h146a22 22 0 0 0 22-22V52M175 99v80M80 198v-25a22 22 0 0 1 22-22h146a22 22 0 0 1 22 22v25" />
        </svg>
        {CAP_TOOLS.map((a, i) => <div key={a} className={`y-tool y-tool--${i}`}><App n={a} /><b>{APPS[a].name}</b></div>)}
        <div className="y-pill">
          <R className="y-pill__r" /><Wordmark className="y-pill__w" title={null} />
          <svg className="y-ring" viewBox="0 0 340 150">
            <defs><linearGradient id="y-rg" x1="0" x2="1"><stop stopColor="#fff" stopOpacity=".75" /><stop offset=".5" stopColor="#fff" stopOpacity=".12" /><stop offset="1" stopColor="#fff" stopOpacity=".9" /></linearGradient></defs>
            <g transform="rotate(-24 170 75)"><ellipse cx="170" cy="75" rx="128" ry="15" stroke="url(#y-rg)" /><ellipse className="y-ring__run" pathLength={100} cx="170" cy="75" rx="128" ry="15" /></g>
            <g className="y-dust">{Array.from({ length: 12 }, (_, i) => <circle key={i} cx={62 + (i % 4) * 7} cy={122 + (i % 3) * 3} r={0.7 + (i % 3) * 0.45} />)}</g>
          </svg>
        </div>
      </div>
      <div className="y-mods">
        <Mod icon="user" tint="peach" title="פורטל לקוחות" text="הלקוח נכנס, רואה מה קורה ולא צריך להתקשר כדי לשאול.">
          <div className="y-mod__in y-win" style={{ insetInlineStart: 110, top: 0, width: 290, height: 260 }}>
            <p className="y-win__h">שלום, לקוח לדוגמה!</p>
            <div className="y-stat" style={{ insetInlineStart: 128, top: 46 }}><small>מסמכים</small><strong>12</strong></div>
            <p className="y-win__h" style={{ position: 'absolute', top: 176, insetInlineStart: 26 }}>פניות אחרונות</p>
            <div className="y-rowline" style={{ top: 206 }}><span>החלפת לוגו באתר</span><em className="t-blue">בטיפול</em></div>
          </div>
          <div className="y-mod__pop y-stat" style={{ insetInlineStart: 66, top: 46, width: 172 }}><small>יתרה לתשלום</small><strong>₪840</strong><u className="t-orange">לתשלום עד סוף החודש</u></div>
        </Mod>
        <Mod icon="check" tint="blue" title="משימות לצוות" text="לכל פנייה יש אחראי, מועד ומצב. שום דבר לא נופל בין הכיסאות.">
          <div className="y-mod__in y-tablebg">
            {['דחוף', 'רגיל', 'רגיל'].map((p, i) => <div key={i} className="y-rowline" style={{ top: 100 + i * 43 }}><span><b className={i ? 'f-blue' : 'f-red'} />{p}</span><img loading="lazy" src={FACES[i + 2]} alt="" /><em className={['t-violet', 't-blue', 't-violet'][i]}>{['בעיצוב', 'אצל הלקוח', 'בבדיקה'][i]}</em></div>)}
          </div>
          <div className="y-mod__pop y-stat y-prog" style={{ insetInlineStart: 80, top: -18, width: 190 }}>
            <p className="y-win__h">מצב המשימות</p>
            {([['לביצוע', 5, 55, '#ff9a55'], ['בטיפול', 12, 76, '#8d8e98'], ['אצל הלקוח', 10, 68, '#ff8a3d'], ['הושלם', 5, 36, '#ffb27d']] as const).map(([t, n, w, c]) => (
              <div key={t}><small>{t}</small><span><b style={{ width: `${w}%`, background: c }} /></span><small>{n}</small></div>
            ))}
          </div>
        </Mod>
        <Mod icon="chart" tint="violet" title="תמונת מצב אחת" text="כמה לידים נכנסו, איפה הם עומדים ומי מחכה לתשובה.">
          <div className="y-mod__in y-win" style={{ insetInlineStart: 34, top: 26, width: 340, height: 164 }}>
            <p className="y-win__h">לידים החודש</p>
            <div className="y-seg">{[['16%', '#ff8a3d'], ['26%', '#c4c5cd'], ['38%', '#ffa66b'], ['20%', '#ffc9a3']].map(([w, c]) => <b key={c} style={{ width: w, background: c }} />)}</div>
            <div className="y-nums">{[['8', 'חדשים'], ['15', 'בשיחה'], ['23', 'הצעת מחיר'], ['12', 'נסגרו']].map(([n, t]) => <span key={t}><strong>{n}</strong><small>{t}</small></span>)}</div>
          </div>
          <div className="y-mod__pop y-stat" style={{ insetInlineStart: 150, top: -20, width: 162 }}><small>סך הכול</small><strong>58</strong><u>מאז תחילת החודש</u></div>
        </Mod>
      </div>
      <p className="y-note">המסכים בעמוד הם הדמיה עם נתוני דוגמה.</p>
    </section>
  )
}

function Mod({ icon, tint, title, text, children }: { icon: IconName; tint: string; title: string; text: string; children: ReactNode }) {
  return (
    <article className={`y-mod y-mod--${tint}`}>
      <h3><i><I n={icon} s={2} /></i>{title}</h3>
      <p>{text}</p>
      <div className="y-mod__art" aria-hidden="true">{children}</div>
    </article>
  )
}

/* ═════════ 3. For everyone in the business ═════════ */

const STACK: [IconName, string, string][] = [['chart', 'כל המספרים במסך אחד', 'orange'], ['bulb', 'לדעת מי מחכה לתשובה', 'yellow'], ['chat', 'התראה על כל ליד חדש', 'cyan']]
const BARS: [number, number, number][] = [[74, 27, 50], [83, 44, 70], [60, 42, 36]]
const TEAM = ['דניאל, מכירות', 'מיכל, שירות', 'יעל, הנהלת חשבונות']

export function Everyone() {
  const root = useRef<HTMLElement>(null)
  useScroll(root, (reel, $) => {
    $('.y-card').forEach((c, i) => {
      const q = (x: string) => [...c.querySelectorAll<HTMLElement>(x)]
      const tl = reel(c, 'top 98%', 'top 14%')
      tl.from(c, { y: 130 + (i % 3) * 60, rotate: (i % 3 - 1) * 5, scale: 0.88, duration: 0.8 }, 0)
      if (i === 0) tl.from(q('.y-bars b'), { scaleY: 0, duration: 0.7, stagger: 0.12, ease: 'power2.inOut' }, 0.5).from(q('.y-bars u'), { opacity: 0, scale: 0.6, duration: 0.3 }, 1.4)
      if (i === 1) {
        // the notes change places as you go: the front one leaves, the next one steps forward
        const [a, b, d] = q('.y-note3')
        tl.fromTo(q('.y-circles circle'), { scale: 0.8, transformOrigin: '50% 50%' }, { scale: 1.12, transformOrigin: '50% 50%', duration: 2.4, stagger: 0.1, ease: 'none' }, 0)
          .to(a, { y: -40, opacity: 0, duration: 0.5, ease: 'power1.in' }, 1).to(b, { y: 0, scale: 1, duration: 0.6 }, 1.1).to(d, { y: 27, scale: 0.86, opacity: 1, duration: 0.6 }, 1.1)
          .set(a, { zIndex: 0 }, 1.5).fromTo(a, { y: 60, scale: 0.74 }, { y: 46, scale: 0.74, opacity: 0.85, duration: 0.5, immediateRender: false }, 1.55)
      }
      if (i === 2) tl.from(q('.y-fan__a'), { rotate: 0, x: 58, duration: 1, ease: 'power2.inOut' }, 0.4).from(q('.y-fan__b'), { rotate: 0, x: -58, duration: 1, ease: 'power2.inOut' }, 0.4).from(q('.y-fan__c'), { scale: 0, duration: 0.8, ease: 'back.out(1.8)' }, 0.9)
      if (i === 3) {
        const [a, b] = q('.y-duo > div'), w = () => a.offsetWidth + 18
        tl.from(q('.y-hist b'), { scaleY: 0.1, transformOrigin: '50% 100%', duration: 0.8, stagger: 0.05 }, 0.3)
          .fromTo(b, { zIndex: 1 }, { zIndex: 3, duration: 0.01 }, 1.3).to(a, { x: () => -w(), duration: 1, ease: 'power2.inOut' }, 1.3).to(b, { x: () => w(), duration: 1, ease: 'power2.inOut' }, 1.3)
      }
      if (i === 4) tl.fromTo(q('.y-orbit'), { rotate: -70 }, { rotate: 60, duration: 2.4, ease: 'none' }, 0).fromTo(q('.y-orbit > *'), { rotation: '+=70' }, { rotation: '-=130', duration: 2.4, ease: 'none' }, 0)
    })
  })
  return (
    <section className="y-all" ref={root} aria-labelledby="y-all-t">
      <div className="wrap"><Hd id="y-all-t" chip="מסך לכל תפקיד" icon="user" lines={['כל אחד בצוות', 'רואה רק את מה שלו.']} text="איש המכירות נכנס ורואה לידים, המשרד רואה מסמכים, ואתם רואים את כל העסק. אותה מערכת, מסך אחר לכל תפקיד." cta="בואו נתאים לצוות שלכם" /></div>
      <div className="y-cards">
        <article className="y-card">
          <div className="y-card__art" aria-hidden="true">
            <i className="y-ghost y-ghost--a" /><i className="y-ghost y-ghost--b" />
            <div className="y-rep">
              <p><b>דוח פניות</b><em>חודשי</em></p>
              <div className="y-bars">
                <span className="y-bars__l">{['א', 'ב', 'ג', 'ד', 'ה'].map((d) => <small key={d}>{d}</small>)}</span>
                <s />
                {BARS.map(([h, v, o], i) => <span key={i} className="y-bars__g"><b className="v" style={{ height: h, '--v': `${v}%` } as CSSProperties}>{i === 1 && <u>שיא</u>}</b><b className="o" style={{ height: o }} /></span>)}
              </div>
            </div>
          </div>
          <h3>למנהלי מכירות</h3><p>כל הלידים והעסקאות במקום אחד, מהפנייה הראשונה ועד הסגירה.</p>
        </article>
        <article className="y-card">
          <div className="y-card__art" aria-hidden="true">
            <svg className="y-circles" width="320" height="320">{[70, 105, 150].map((r) => <circle key={r} cx="160" cy="160" r={r} />)}</svg>
            {STACK.map(([ic, t, c], i) => <div key={t} className={`y-note3 y-note3--${i}`}><i className={`y-tile--${c}`}><I n={ic} /></i>{t}</div>)}
          </div>
          <h3>לבעלי העסק</h3><p>תמונת מצב מעודכנת, בלי לבקש מאף אחד דוח.</p>
        </article>
        <article className="y-card y-card--rules">
          <div className="y-card__art" aria-hidden="true">
            <div className="y-fan__a y-sheet"><i /><b /><b /></div><div className="y-fan__b y-sheet"><i /><b /><b /></div>
            <div className="y-fan__c y-tile--violet"><I n="shield" s={1.4} /></div>
          </div>
          <h3>למשרד ולמסמכים</h3><p>חוזים, הצעות מחיר וקבלות שמורים ליד הלקוח שאליו הם שייכים.</p>
        </article>
        <article className="y-card y-card--wide">
          <div className="y-card__art" aria-hidden="true">
            <i className="y-badge"><I n="doc" s={1.8} /></i>
            <div className="y-duo">
              <div className="y-mini">
                <p><b>הצוות</b><em>הצג הכול</em></p>
                <p className="y-tabs"><b>מכירות <u>4</u></b><span>שירות <u>3</u></span><span>משרד <u>2</u></span></p>
                {TEAM.map((t, i) => <div key={t} className="y-person"><img loading="lazy" src={FACES[[5, 0, 4][i]]} alt="" /><span><b>{t.split(', ')[0]}</b><small>{t.split(', ')[1]}</small></span><I n="mail" /></div>)}
              </div>
              <div className="y-mini">
                <p><b>משימות שהושלמו</b><em>יומי</em><em>שבועי</em><em className="on">חודשי</em></p>
                <div className="y-hist">{[42, 78, 34, 50, 34, 50, 34, 20, 56, 78].map((h, i) => <b key={i} className={i === 5 ? 'on' : ''} style={{ height: `${h}%` }}>{i === 5 && <u>היום</u>}</b>)}</div>
              </div>
            </div>
          </div>
          <h3>כל המידע במבט אחד</h3><p>אנשי קשר, היסטוריית שיחות, משימות, מסמכים ותשלומים.</p>
        </article>
        <article className="y-card">
          <div className="y-card__art" aria-hidden="true">
            <div className="y-orbit__c"><I n="user" s={1.7} /></div>
            <div className="y-orbit">{FACES.map((f, i) => { const a = (i / FACES.length) * Math.PI * 2; return <img loading="lazy" key={f} src={f} alt="" style={{ left: 107 + Math.cos(a) * 90 - 20, top: 107 + Math.sin(a) * 90 - 20, rotate: `${(i % 3 - 1) * 9}deg` }} /> })}</div>
          </div>
          <h3>לצוות בשטח</h3><p>יודעים מי במשמרת, מה המשימה הבאה ומה השתנה.</p>
        </article>
      </div>
    </section>
  )
}

