import { useState } from 'react'
import { ArrowDown, Download } from 'lucide-react'
import { chanceOf, contactOf, DEALS, OPEN, pick, STAGES } from '../data'
import { Btn, Card, Mate, N, nav, short, Title, Views } from '../ui'

export function Deals() {
  const [stage, set] = useState(-1)
  const rows = DEALS.flatMap((ds, s) => ds.map((d) => ({ d, s }))).filter((r) => stage < 0 || r.s === stage).sort((a, b) => b.d.value - a.d.value)
  return (
    <>
      <Title sub={<><N>{OPEN.deals}</N> עסקאות פתוחות, מוצגות הגדולות</>} actions={<><Views at="deals" /><Btn icon={Download}>ייצוא</Btn></>}>כל העסקאות</Title>
      <div className="v-chips" data-sub>{['הכול', ...STAGES.slice(0, 4).map((s) => s.name)].map((n, i) => <button key={n} type="button" aria-pressed={i - 1 === stage} onClick={() => set(i - 1)}>{n}</button>)}</div>
      <Card className="v-table v-deals">
        <div className="v-tr v-tr--head"><span>לקוח</span><span>איש קשר</span><span>שלב</span><span>סיכוי</span><span>שווי <ArrowDown size={13} strokeWidth={1.6} /></span><span>אחראי</span></div>
        <div className="v-rows">{rows.map(({ d, s }) => (
          <button key={d.org + d.title} type="button" className="v-tr" data-row onClick={() => { pick.deal = d; nav('deal') }}>
            <span><b>{d.org}</b><small>{d.title}</small></span><span>{contactOf(d.org)}</span><span>{STAGES[s].name}</span>
            <span className="v-odds"><N>{chanceOf(d)}%</N><i className="v-line"><i style={{ width: `${chanceOf(d)}%` }} /></i></span><span>{short(d.value)}</span><span><Mate id={d.who} /></span>
          </button>))}</div>
      </Card>
    </>
  )
}
