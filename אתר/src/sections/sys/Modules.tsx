import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Chip } from '../../components/Studio'
import { Bell, Bolt, Calendar, Check, Form, Mail, Users } from '../../components/Icons'

/* What goes into a system: the text scrolls, the screen beside it stays and changes. On phones each text has its own screen. */

const Tag = ({ c, children }: { c: 'o' | 'b' | 'g' | 'v'; children: ReactNode }) => <i className={`mt mt--${c}`}>{children}</i>
const Win = ({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) => (
  <div className="mw"><div className="mw__top"><b>{title}</b>{right}</div>{children}</div>
)

const Leads = () => (
  <Win title="לקוחות" right={<span className="mw__btn">לקוח חדש</span>}>
    <div className="ml">
      <div className="ml__r ml__r--h"><span>שם</span><span>מקור</span><span>שלב</span><span>קשר אחרון</span></div>
      {([['נועה רז', 'האתר', 'b', 'ליד חדש', 'עכשיו'], ['סטודיו גל', 'המלצה', 'v', 'בבדיקה', 'אתמול'], ['אורן ושות׳', 'טלפון', 'o', 'נשלחה הצעה', 'לפני יומיים'], ['קפה שחר', 'האתר', 'g', 'לקוח פעיל', 'לפני שבוע'], ['דנה לוין', 'וואטסאפ', 'o', 'נשלחה הצעה', 'לפני שבוע']] as const).map(([n, s, c, t, d], i) => (
        <div className={`ml__r${i === 0 ? ' is-new' : ''}`} key={n}><span><i className="av">{n[0]}</i>{n}</span><span>{s}</span><span><Tag c={c}>{t}</Tag></span><span>{d}</span></div>
      ))}
    </div>
    <div className="ml-card"><i className="av">נ</i><p><b>נועה רז</b><small>השאירה פרטים בטופס באתר</small></p><span className="ml-ok"><Check /></span></div>
  </Win>
)
const Deals = () => (
  <Win title="משפך מכירות" right={<small>חמש עסקאות פתוחות</small>}>
    <div className="mk">
      {([['ליד חדש', 'b', [['אתר לסטודיו', '₪12,000'], ['מערכת הזמנות', '₪28,000']]], ['הצעת מחיר', 'o', [['מערכת למרפאה', '₪36,000']]], ['לקראת סגירה', 'g', [['חנות אונליין', '₪19,000'], ['פורטל לקוחות', '₪31,000']]]] as const).map(([t, c, cards], k) => (
        <div className="mk__c" key={t}><p><i className={`dot dot--${c}`} />{t}</p>{cards.map(([n, v]) => <div className="mk__d" key={n}><b>{n}</b><span>{v}</span></div>)}{k === 1 && <div className="mk__d mk__d--move"><b>מערכת הזמנות</b><span>₪28,000</span></div>}</div>
      ))}
    </div>
  </Win>
)
const Tasks = () => (
  <Win title="השבוע" right={<span className="mw__seg"><b>צוות</b><i>שלי</i></span>}>
    <div className="mc">
      {['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳'].map((d, i) => <div className="mc__h" key={d}>{d}<b>{14 + i}</b></div>)}
      {([[1, 1, 2, 'b', 'פגישת היכרות'], [2, 2, 3, 'o', 'הצעה לאורן'], [3, 1, 1, 'v', 'שיחת צוות'], [4, 3, 2, 'g', 'מסירה ללקוח'], [1, 4, 1, 'v', 'מעקב לידים'], [5, 1, 2, 'b', 'אפיון מסכים'], [3, 3, 2, 'o', 'חזרה לדנה']] as const).map(([c, r, h, k, t]) => (
        <div key={t} className={`mc__e mc__e--${k}`} style={{ gridColumn: c, gridRow: `${r + 1} / span ${h}` }}>{t}</div>
      ))}
    </div>
  </Win>
)
const Auto = () => (
  <Win title="אוטומציה: ליד מהאתר" right={<span className="mw__on">פעילה</span>}>
    <div className="ma">
      <div className="ma__n ma__n--s"><i><Form /></i><p><b>טופס נשלח באתר</b><small>הפעולה שמתחילה הכול</small></p></div>
      <div className="ma__l" />
      <div className="ma__n"><i><Users /></i><p><b>נפתח כרטיס לקוח</b><small>עם כל מה שמולא בטופס</small></p></div>
      <div className="ma__l ma__l--split" />
      <div className="ma__row">
        <div className="ma__n"><i><Bell /></i><p><b>התראה לצוות</b><small>מי שפנוי מקבל</small></p></div>
        <div className="ma__n"><i><Calendar /></i><p><b>משימת חזרה</b><small>להיום</small></p></div>
        <div className="ma__n"><i><Mail /></i><p><b>אישור ללקוח</b><small>הפנייה התקבלה</small></p></div>
      </div>
    </div>
  </Win>
)
const BARS = [38, 52, 46, 64, 58, 81]
const Reports = () => (
  <Win title="דוח חודשי" right={<small>חצי שנה אחרונה</small>}>
    <div className="mr">
      <div className="mr__k"><span>פניות החודש</span><b>48</b></div>
      <div className="mr__k"><span>הצעות שנשלחו</span><b>21</b></div>
      <div className="mr__k"><span>עסקאות שנסגרו</span><b>9</b></div>
      <div className="mr__c">{BARS.map((h, i) => <span key={i}><i style={{ ['--h' as string]: `${h}%` }} /><small>{['יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'][i]}</small></span>)}</div>
    </div>
  </Win>
)

const ITEMS: { t: string; d: string; list: string[]; view: ReactNode; icon: ReactNode }[] = [
  { t: 'כל לקוח בכרטיס אחד', d: 'פנייה מהאתר, שיחה, הצעה ומסמך נשמרים באותו מקום. מי שעונה לטלפון רואה את כל ההיסטוריה.', list: ['לידים מהאתר נכנסים לבד', 'תיעוד שיחות ומסמכים', 'חיפוש וסינון לפי כל שדה'], view: <Leads />, icon: <Users /> },
  { t: 'רואים איפה כל עסקה עומדת', d: 'גוררים עסקה משלב לשלב, והמערכת זוכרת למי צריך לחזור. את השלבים קובעים יחד באפיון.', list: ['שלבים לפי תהליך המכירה שלכם', 'הצעות מחיר מתוך העסקה', 'תזכורת כשלקוח לא ענה'], view: <Deals />, icon: <Form /> },
  { t: 'הצוות יודע מה קורה היום', d: 'משימות, פגישות ומועדי מסירה ביומן משותף. כל אחד רואה את שלו, והמנהל רואה את כולם.', list: ['משימה מחוברת ללקוח', 'תצוגה אישית ותצוגת צוות', 'הרשאות לפי תפקיד'], view: <Tasks />, icon: <Calendar /> },
  { t: 'מה שחוזר על עצמו קורה לבד', d: 'ליד חדש יכול לפתוח כרטיס, להתריע לצוות ולקבוע משימה, בלי שמישהו יעתיק פרטים.', list: ['התראות ותזכורות', 'מסמכים שנוצרים מתבנית', 'חיבור למערכות קיימות לפי בדיקה'], view: <Auto />, icon: <Bolt /> },
  { t: 'מחליטים לפי מספרים', d: 'כמה פניות נכנסו, מאיפה הגיעו וכמה מהן נסגרו. הדוח נבנה מהעבודה היומיומית, בלי לאסוף נתונים ידנית.', list: ['מסך פתיחה עם המדדים שבחרתם', 'השוואה בין תקופות', 'ייצוא לאקסל'], view: <Reports />, icon: <Check /> },
]

export function Modules() {
  const [on, setOn] = useState(0)
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setOn(Number((e.target as HTMLElement).dataset.i)) }), { rootMargin: '-48% 0px -48% 0px' })
    list.current!.querySelectorAll('.md-i').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return (
    <section className="md" aria-labelledby="md-title" data-noflow>
      <div className="wrap">
        <header className="md-head">
          <Chip>מה נכנס פנימה</Chip>
          <h2 className="st-h" id="md-title" data-rv="title">חמישה חלקים. <strong>לוקחים רק את מה שצריך.</strong></h2>
        </header>
        <div className="md-g">
          <ol className="md-list" ref={list}>
            {ITEMS.map((m, i) => (
              <li key={m.t} className={`md-i${on === i ? ' is-on' : ''}`} data-i={i}>
                <h3>{m.t}</h3>
                <p>{m.d}</p>
                <ul>{m.list.map((l) => <li key={l}><Check />{l}</li>)}</ul>
                <div className="md-own" aria-hidden="true"><div className={`md-v is-on md-v--${i}`}>{m.view}</div></div>
              </li>
            ))}
          </ol>
          <div className="md-pin" aria-hidden="true">
            <div className="md-scr">
              {ITEMS.map((m, i) => <div key={m.t} className={`md-v md-v--${i}${on === i ? ' is-on' : ''}${i < on ? ' is-past' : ''}`}>{m.view}</div>)}
              <div className="md-dock">{ITEMS.map((m, i) => <i key={m.t} className={on === i ? 'is-on' : ''}>{m.icon}</i>)}</div>
            </div>
          </div>
        </div>
        <p className="md-note">המסכים להמחשה, עם נתונים לדוגמה.</p>
      </div>
    </section>
  )
}
