import { AppLogo, Av, Chk, Ic, MONTHS, Num, Typed, type AppName, type Face } from './ui'

/* The three windows that leave the main one. Each is a window of its own with its own running work. */

// June 2026 starts on a Monday; weeks start on Sunday and read right to left
const DAYS = [...Array(1).fill(0), ...Array.from({ length: 30 }, (_, i) => i + 1)]
const EVENTS: [string, string, Face, string, number, number][] = [['09:00', 'פגישת לקוח', 'daniel', 'blue', 4, 70], ['11:00', 'סינון לידים', 'michal', 'green', 0, 58], ['14:00', 'עדכון עסקה', 'ofir', 'orange', 12, 74], ['16:00', 'ישיבת צוות', 'me', 'violet', 2, 52]]

export function TasksWindow() {
  return (
    <div className="nv-win nv-tasks" data-win="tasks">
      <header className="nv-win__h"><span><b>משימות ויומן צוות</b><small>משימות, פגישות ופעילות לפי צוות</small></span><span className="nv-btn"><Ic n="plus" />יצירת משימה</span></header>
      <div className="nv-tasks__g">
        <section className="nv-card nv-agenda">
          <h4>פעילות צוות</h4>
          {EVENTS.map(([h, t, f, c, r, w], i) => <p key={h}><time>{h}</time><span><i className="nv-gbar" data-ev={i} style={{ marginInlineStart: `${r}%`, width: `${w}%` }}><i className={`nv-dot c-${c}`} />{t}<span className="nv-faces"><Av who={f} /></span></i></span></p>)}
        </section>
        <section className="nv-card nv-cal">
          <h4>יוני 2026<span><Ic n="chev" /><Ic n="chev" /></span></h4>
          <div>{['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map((d) => <small key={d}>{d}</small>)}{DAYS.map((d, i) => <span key={i} className={d === 15 ? 'is-now' : d === 18 ? 'is-new' : ''} data-flag={d === 18 ? 'calNew' : undefined}>{d || ''}</span>)}</div>
        </section>
        <section className="nv-card nv-open">
          <h4>משימות פתוחות</h4>
          <div className="nv-roll"><ul className="nv-roll__in" data-roll="open">
            <li className="nv-new"><Chk />שיחת מעקב · נועה רז</li>
            <li data-flag="open1"><Chk />הצעת מחיר</li>
            <li data-flag="open2"><Chk />תיאום פגישה</li>
            <li><Chk />מעקב אחר ליד</li>
          </ul></div>
          <div className="nv-chat"><Av who="michal" /><span><small>מיכל <AppLogo n="slack" /></small><span className="nv-chat__t"><Typed id="chat">שולחת לנועה את ההצעה</Typed></span></span></div>
        </section>
      </div>
    </div>
  )
}

const SOURCES: [AppName, string, string, number, string][] = [['whatsapp', 'WhatsApp', 's1', 14, 'green'], ['site', 'טופס אתר', 's2', 10, 'blue'], ['instagram', 'Instagram', 's3', 6, 'violet'], ['gmail', 'Gmail', 's4', 4, 'orange']]
const PROFIT = [[58, 34], [44, 26], [72, 41], [61, 37], [80, 46], [94, 55]]
export function ReportsWindow() {
  return (
    <div className="nv-win nv-reports" data-win="reports">
      <header className="nv-win__h"><span><b>דוחות עסקיים</b><small>ביצועים ורווחיות</small></span><em className="nv-tag c-green nv-live"><i className="nv-dot" />מתעדכן</em></header>
      <div className="nv-reports__g">
        <section className="nv-card nv-rk"><small>הכנסות החודש</small><b><bdi dir="ltr">₪342,800</bdi></b><em className="c-green"><bdi dir="ltr">+14.2%</bdi> לעומת החודש הקודם</em></section>
        <section className="nv-card nv-src"><h4>לידים לפי מקור<b><Num id="srcT">34</Num></b></h4>
          {SOURCES.map(([a, t, id, v, c]) => <p key={id}><AppLogo n={a} /><span>{t}</span><b><Num id={id}>{String(v)}</Num></b><i><i className={`nv-srcb b-${c}`} data-src={id} style={{ width: `${v * 6}%` }} /></i></p>)}
        </section>
        <section className="nv-card nv-rq"><small>הצעות שהופקו</small><b><Num id="quotes">18</Num></b><em className="nv-tag c-violet" data-el="qNew">חדש</em></section>
        <section className="nv-card nv-fun"><h4>התפלגות עסקאות</h4>{[['₪450K', 'blue'], ['₪300K', 'violet'], ['₪180K', 'orange'], ['₪90K', 'green']].map(([v, c], i) => <p key={v}><i className={`b-${c}`} style={{ width: `${100 - i * 17}%` }} /><bdi dir="ltr">{v}</bdi></p>)}</section>
        <section className="nv-card nv-prof"><h4>רווחיות עסקית</h4><div>{PROFIT.map(([a, b], i) => <span key={i}><i className="nv-pb" data-pb={i} style={{ height: `${a}%` }} /><i className={`nv-pb${i === 5 ? ' is-now' : ' is-soft'}`} style={{ height: `${b}%` }} /><small>{MONTHS[i]}</small></span>)}</div></section>
      </div>
    </div>
  )
}

const OPS = ['כרטיס הלקוח עודכן', 'הצעת המחיר הוכנה', 'משימת מעקב נוצרה', 'אוטומציה חדשה הופעלה']
export function AiWindow() {
  return (
    <div className="nv-win nv-ai" data-win="ai">
      <header><Ic n="spark" /><span><b dir="ltr">NEVO AI</b><small>עוזר עסקי</small></span><em className="nv-tag nv-tag--glass"><i className="nv-dot c-green" />מחובר</em><Ic n="close" /></header>
      <div className="nv-ai__log">
        <p className="nv-ai__q" data-el="aiQ">נתח את העסקה והכן את הפעולות הבאות</p>
        <div className="nv-swap nv-ai__a">
          <p className="nv-think" data-el="think"><span><i /><i /><i /></span>מנתח את העסקה של קבוצת נקסוס</p>
          <p data-el="aiR"><Typed id="reply">סיימתי. אלה הפעולות שביצעתי:</Typed></p>
        </div>
        <ul>{OPS.map((o, i) => <li key={o} data-op={i}><Chk /><Typed id={`op${i}`}>{o}</Typed></li>)}</ul>
      </div>
      <div className="nv-ai__in"><span className="nv-swap"><span className="nv-ph" data-el="ph">שאל את NEVO</span><span className="nv-ai__typing"><Typed id="ask">נתח את העסקה והכן את הפעולות הבאות</Typed></span></span><i data-el="send"><Ic n="send" /></i></div>
      <i className="nv-sheen" />
    </div>
  )
}
