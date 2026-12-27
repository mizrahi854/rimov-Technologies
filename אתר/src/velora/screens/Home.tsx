import { CalendarRange, Download, Video } from 'lucide-react'
import { AGENDA, ME, OPEN, QUARTER as Q, TODAY } from '../data'
import { Btn, Card, Count, fmt, Go, Head, Mate, N, short, Title } from '../ui'

const TOP = 2000
const X = (d: number) => ((d - 1) / (Q.days - 1)) * 1000
const Y = (v: number) => 300 - (v / TOP) * 300
function line(p: number[][]) {
  const s = p.map(([d, v]) => [X(d), Y(v)])
  const m = s.map((_, i) => { const a = s[Math.max(0, i - 1)], b = s[Math.min(s.length - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]) })
  return s.map(([x, y], i) => {
    if (!i) return `M${x} ${y}`
    const [px, py] = s[i - 1], h = (x - px) / 3
    return `C${px + h} ${py + m[i - 1] * h} ${x - h} ${y - m[i] * h} ${x} ${y}`
  }).join('')
}
const actual = line(Q.actual)
const at = (d: number, v: number) => ({ left: `${X(d) / 10}%`, top: `${Y(v) / 3}%` })
const PIPE = [30, 36, 33, 41, 46, 43, 52, 49, 58, 63, 60, 71, 76, 73, 84, 92]
const pct = (Q.won / Q.target) * 100

export function Home() {
  return (
    <>
      <Title sub={<>נותרו <N>{TODAY.daysLeft}</N> ימים לסוף הרבעון</>} actions={<><Btn icon={CalendarRange}>רבעון נוכחי</Btn><Btn icon={Download}>ייצוא</Btn></>}>בוקר טוב, {ME.first}</Title>
      <div className="v-grid v-grid--home">
        <Card kind="deep" area="hero" className="v-sum">
          <Head title="הכנסות ברבעון"><Go label="פתיחת דוח ההכנסות" to="reports" /></Head>
          <strong><Count to={Q.won * 1000} pre="₪" /></strong>
          <div className="v-line"><i data-grow style={{ width: `${pct}%` }} /></div>
          <footer><span><N>{pct.toFixed(1)}%</N> מהיעד</span><span>יעד <N>₪{fmt(Q.target * 1000)}</N></span></footer>
        </Card>
        <div className="v-swipe">
        <Card kind="white" className="v-stat"><Head title="עסקאות פתוחות"><Go label="לעסקאות" to="deals" /></Head>
          <div className="v-spark" dir="ltr">{PIPE.map((h, i) => <i key={i} data-bar style={{ height: `${h}%` }} className={i === 15 ? 'on' : ''} />)}</div>
          <footer><strong><Count to={OPEN.value / 1000} dec={2} pre="₪" post="M" /></strong><span><N>{OPEN.deals}</N> עסקאות</span></footer></Card>
        <Card className="v-stat"><Head title="אחוז סגירה"><Go label="לתחזיות" to="forecasts" /></Head>
          <div className="v-spark v-spark--ticks" dir="ltr">{Array.from({ length: 44 }, (_, i) => <i key={i} data-bar className={i < 15 ? 'on' : ''} />)}</div>
          <footer><strong><Count to={34.2} dec={1} post="%" /></strong><span><N>+2.8</N> נק׳ ברבעון</span></footer></Card>
        <Card className="v-stat"><Head title="לקוחות פעילים"><Go label="ללקוחות" to="customers" /></Head>
          <div className="v-spark v-spark--dots" dir="ltr">{Array.from({ length: 48 }, (_, i) => <i key={i} className={i > 44 ? 'new' : 'on'} />)}</div>
          <footer><strong><Count to={186} /></strong><span><N>+12</N> ברבעון</span></footer></Card>
        </div>

        <Card area="chart" className="v-rev">
          <Head title="הדרך ליעד" sub="הכנסות מצטברות, אוקטובר עד דצמבר"><span className="v-key"><i />השנה</span><span className="v-key v-key--soft"><i />הרבעון הקודם</span></Head>
          <div className="v-plot" dir="ltr">
            {[0, 1000, 2000].map((v) => <span key={v} className="v-rule" style={{ top: `${Y(v) / 3}%` }}><em>{v ? `₪${v / 1000}M` : '0'}</em></span>)}
            <svg viewBox="0 0 1000 300" preserveAspectRatio="none" role="img" aria-label="הכנסות מצטברות ברבעון מול הרבעון הקודם ומול היעד">
              <defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#7a5cf0" stopOpacity=".34" /><stop offset="1" stopColor="#7a5cf0" stopOpacity="0" /></linearGradient><clipPath id="wipe"><rect data-wipe width="1000" height="300" /></clipPath></defs>
              <path d={line(Q.previous)} className="v-l v-l--prev" data-soft /><path d={`M0 ${Y(Q.target)}H1000`} className="v-l v-l--goal" data-soft />
              <g clipPath="url(#wipe)"><path d={`${actual}V300H0z`} fill="url(#area)" /><path d={actual} className="v-l" /></g>
              <path d={`M${X(77)} ${Y(1542)}C${X(82)} ${Y(1660)} ${X(87)} ${Y(1800)} 1000 ${Y(Q.forecast)}`} className="v-l v-l--fore" data-soft />
            </svg>
            <i className="v-stem" style={{ left: `${X(77) / 10}%`, top: `${Y(1542) / 3}%` }} data-soft />
            <i className="v-dot" style={at(77, 1542)} data-pop />
            <span className="v-tag" style={at(77, 1542)} data-pop dir="rtl">היום {short(1542)}</span>
            <span className="v-note" style={{ left: 0, top: `${Y(Q.target) / 3}%` }} data-soft dir="rtl">יעד {short(Q.target)}</span>
          </div>
          <div className="v-axis" dir="ltr"><span style={{ left: 0 }}>אוקטובר</span><span style={{ left: `${X(32) / 10}%` }}>נובמבר</span><span style={{ left: `${X(62) / 10}%` }}>דצמבר</span><span style={{ right: 0 }}>31.12</span></div>
        </Card>
        <Card area="day" className="v-day">
          <Head title="היום" sub="16 בדצמבר"><Go label="ליומן" to="calendar" /></Head>
          <ol>{AGENDA.slice(1).map((e) => (
            <li key={e.at} data-row className={e.state === 'now' ? 'is-now' : ''}><time><N>{e.at}</N></time><div><h3>{e.title}</h3><p>{e.sub}</p></div>{e.state === 'now' ? <button type="button" className="v-btn v-btn--ink"><Video size={16} strokeWidth={1.5} />הצטרפות</button> : <Mate id={e.who[0]} />}</li>
          ))}</ol>
        </Card>
      </div>
    </>
  )
}
