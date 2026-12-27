import { useState } from 'react'
import { CalendarRange, Download } from 'lucide-react'
import { MONTHS, ON_TARGET, QUARTER as Q, TEAM, YTD } from '../data'
import { useCompact } from '../motion'
import { Btn, Card, Count, Face, Head, N, short, Title } from '../ui'

const MAX = 860
export function Reports() {
  const [on, set] = useState(10)
  const edge = useCompact() ? 31 : 12
  const m = MONTHS[on], gap = (m.won / m.target - 1) * 100
  const high = Math.max(m.won, m.target, MONTHS[Math.min(11, on + 1)].target, MONTHS[Math.max(0, on - 1)].target)
  return (
    <>
      <Title sub="הביצועים של כל הצוות מתחילת השנה" actions={<><Btn icon={CalendarRange}>שנת 2026</Btn><Btn icon={Download}>ייצוא</Btn></>}>דוחות</Title>
      <div className="v-grid v-grid--rep">
        <div className="v-swipe">
        <Card kind="deep" className="v-num"><h2>הכנסות מתחילת השנה</h2><strong><Count to={YTD / 1000} dec={2} pre="₪" post="M" /></strong><p><N>{MONTHS.reduce((a, x) => a + x.deals, 0)}</N> עסקאות נסגרו</p></Card>
        <Card kind="white" className="v-num"><h2>החודש החזק</h2><strong><Count to={641} pre="₪" post="K" /></strong><p>נובמבר</p></Card>
        <Card className="v-num"><h2>חודשים ביעד</h2><strong><Count to={ON_TARGET} /><small> מתוך <N>11</N></small></strong><p>ינואר עד נובמבר</p></Card>
        <Card className="v-num"><h2>תחזית לסוף הרבעון</h2><strong><Count to={Q.forecast / 1000} dec={2} pre="₪" post="M" /></strong><p><N>103%</N> מהיעד</p></Card>
        </div>

        <Card area="bars" className="v-months">
          <Head title="הכנסות מול יעד" sub="לפי חודש"><span className="v-key"><i />הכנסות</span><span className="v-key v-key--t"><i />יעד</span></Head>
          <div className="v-bars" dir="ltr" onPointerLeave={(e) => e.pointerType === 'mouse' && set(10)}>
            {MONTHS.map((x, i) => <div key={x.m} className={`v-bar${i === on ? ' is-on' : ''}${i === 11 ? ' is-part' : ''}`} onPointerEnter={() => set(i)}><div><i data-bar style={{ height: `${(x.won / MAX) * 100}%` }} /><u data-soft style={{ bottom: `${(x.target / MAX) * 100}%` }} /></div><span>{x.m}</span></div>)}
            <div className="v-tag v-tip" dir="rtl" data-pop style={{ left: `${Math.min(100 - edge, Math.max(edge, ((on + 0.5) / 12) * 100))}%`, bottom: `calc((100% - 34px) * ${high / MAX} + 48px)` }}><span>{m.full}</span>{short(m.won)}<em>{on === 11 ? 'בתהליך' : <N>{gap > 0 ? '+' : '−'}{Math.abs(gap).toFixed(1)}%</N>}</em></div>
          </div>
        </Card>
        <Card area="team" className="v-team">
          <Head title="הצוות מול היעד" sub="רבעון רביעי" />
          <ol>{TEAM.map((t) => { const p = t.won / t.quota; return <li key={t.id} data-row><Face src={t.pic} name="" size={44} /><div><h3>{t.name}<span>{short(t.won)}</span></h3><div className="v-line"><i data-grow style={{ width: `${Math.min(1, p) * 100}%` }} /></div></div><b><N>{Math.floor(p * 100)}%</N></b></li> })}</ol>
        </Card>
      </div>
    </>
  )
}
