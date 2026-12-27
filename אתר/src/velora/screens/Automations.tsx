import { useState } from 'react'
import { Bell, CalendarCheck, Clock3, GitFork, MessageCircle, type LucideIcon } from 'lucide-react'
import { FLOWS } from '../data'
import { Card, N, Title } from '../ui'

const ICONS: LucideIcon[] = [Bell, Clock3, GitFork, CalendarCheck, MessageCircle]
export function Automations() {
  const [at, set] = useState(0), [off, setOff] = useState(FLOWS.map((f) => !f.on))
  const f = FLOWS[at]
  const node = (i: number) => { const I = ICONS[i]; return <div className={`v-node v-node--${i}`} data-row><i><I size={21} strokeWidth={1.4} /></i><div><h3>{f.steps[i][0]}</h3><p>{f.steps[i][1]}</p></div></div> }
  return (
    <>
      <Title sub={<><N>{FLOWS.reduce((a, x) => a + x.runs, 0)}</N> הפעלות החודש, בלי נגיעת יד</>}>אוטומציות</Title>
      <div className="v-grid v-grid--auto">
        <Card className="v-flows"><ul>{FLOWS.map((x, i) => <li key={x.name} className={i === at ? 'is-on' : ''} data-row><button type="button" aria-pressed={i === at} onClick={() => set(i)}><b>{x.name}</b><small>{x.when}, <N>{x.runs}</N> הפעלות</small></button><button type="button" role="switch" className="v-switch" aria-checked={!off[i]} aria-label={x.name} onClick={() => setOff(off.map((o, k) => (k === i ? !o : o)))}><i /></button></li>)}</ul></Card>
        <Card className={`v-map${off[at] ? ' is-off' : ''}`}>
          <header><h2>{f.name}</h2><p>{off[at] ? 'מושהה' : 'פעיל'}</p></header>
          <div key={at} className="v-map__in">{node(0)}<u />{node(1)}<u />{node(2)}<div className="v-fork"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 0V38C50 50 75 45 75 62V100M50 38C50 50 25 45 25 62V100" /></svg><span>כן</span><span>לא</span></div><div className="v-ends">{node(3)}{node(4)}</div></div>
        </Card>
      </div>
    </>
  )
}
