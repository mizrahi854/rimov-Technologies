import { useState } from 'react'
import { CLOSING, NEXT, QUARTER as Q } from '../data'
import { Card, Count, Head, N, short, Title } from '../ui'

const CASES = [['זהירה', 1780, 'רק עסקאות שכמעט נסגרו'], ['סבירה', Q.forecast, 'לפי הסיכוי של כל עסקה'], ['אופטימית', 2040, 'כל העסקאות בשלב מתקדם']] as const
const MAX = 860, rest = Q.forecast - Q.won - CLOSING.reduce((a, [, v, p]) => a + (v * p) / 100, 0)
export function Forecasts() {
  const [on, set] = useState(1)
  const v = CASES[on][1]
  return (
    <>
      <Title sub="מה צפוי להיסגר, ומה חסר כדי להגיע ליעד">תחזיות</Title>
      <div className="v-grid v-grid--fore">
        <Card kind="deep" area="sum" className="v-sum"><Head title={`תחזית ${CASES[on][0]} לסוף הרבעון`} /><strong><Count key={v} to={v * 1000} pre="₪" /></strong><div className="v-line"><i style={{ width: `${Math.min(100, (v / 2100) * 100)}%`, transition: 'width .5s cubic-bezier(.2,.8,.2,1)' }} /><u style={{ insetInlineStart: `${(Q.target / 2100) * 100}%` }} /></div><footer><span>{v >= Q.target ? 'מעל היעד ב־' : 'חסרים ליעד '}{short(Math.abs(v - Q.target))}</span><span>יעד {short(Q.target)}</span></footer></Card>
        <Card area="cases" className="v-cases"><Head title="שלושה תרחישים" /><div>{CASES.map(([n, val, t], i) => <button key={n} type="button" aria-pressed={i === on} onClick={() => set(i)}><span><b>{n}</b><small>{t}</small></span><strong>{short(val)}</strong></button>)}</div></Card>
        <Card area="next" className="v-next"><Head title="ששת החודשים הבאים" sub="הטווח הצפוי בכל חודש" /><div dir="ltr">{NEXT.map(([m, mid, lo, hi], i) => <div key={m}><div><i data-bar style={{ bottom: `${((lo - 350) / (MAX - 350)) * 100}%`, height: `${((hi - lo) / (MAX - 350)) * 100}%` }} className={i === 0 ? 'on' : ''} /><b data-pop style={{ bottom: `${((mid - 350) / (MAX - 350)) * 100}%` }}>{short(mid)}</b></div><span>{m}</span></div>)}</div></Card>
        <Card area="close" kind="white" className="v-close"><Head title="מה סוגר את הפער" sub="עד 31 בדצמבר" /><ul>{CLOSING.map(([o, val, p]) => <li key={o} data-row><span><b>{o}</b><small>{short(val)} בסיכוי <N>{p}%</N></small></span><div className="v-line"><i data-grow style={{ width: `${p}%` }} /></div><strong>{short(Math.round((val * p) / 100))}</strong></li>)}<li data-row><span><b>שאר העסקאות</b><small>לפי ממוצע הסגירה</small></span><div /><strong>{short(Math.round(rest))}</strong></li></ul></Card>
      </div>
    </>
  )
}
