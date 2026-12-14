import { useState } from 'react'
import { ils } from './crm'

/* One generated list of sample leads; every number and chart below is derived from it. */
const SOURCES = ['אתר', 'הפניה', 'וואטסאפ'] as const
const STATUS = ['חדש', 'בטיפול', 'הצעה', 'נסגר'] as const
const LEADS = Array.from({ length: 90 }, (_, day) => {
  // a gentle upward trend with a weekly wave, so the line has something to say
  const n = Math.max(0, Math.round(4.6 - day / 26 + 1.8 * Math.sin(day / 3.6) + (((day * 13) % 5) - 2) * 0.5))
  return Array.from({ length: n }, (_, i) => {
    const h = (day * 31 + i * 17) % 97
    const status = day < 3 ? h % 2 : h % 4
    return { day, source: h % 10 < 5 ? 0 : h % 10 < 8 ? 2 : 1, status, value: status === 3 ? 900 + (h % 12) * 250 : 0 }
  })
}).flat()
const RANGES = [{ d: 7, t: '7 ימים', step: 1 }, { d: 30, t: '30 יום', step: 5 }, { d: 90, t: '90 יום', step: 15 }]

export function DataDemo({ reset }: { reset: number }) {
  return <DataInner key={reset} />
}
function DataInner() {
  const [r, setR] = useState(1)
  const [hover, setHover] = useState<number | null>(null)
  const { d, step } = RANGES[r]
  const rows = LEADS.filter((l) => l.day < d) // day 0 = today
  const count = d / step
  // oldest first; drawn right → left, the reading direction
  const points = Array.from({ length: count }, (_, i) => {
    const lo = d - (i + 1) * step
    return { v: rows.filter((l) => l.day >= lo && l.day < lo + step).length, label: step === 1 ? `לפני ${lo} ימים` : `לפני ${lo}–${lo + step} ימים` }
  })
  points[points.length - 1].label = step === 1 ? 'היום' : `${step} הימים האחרונים`
  const top = Math.ceil((Math.max(...points.map((p) => p.v)) * 1.15) / 5) * 5
  const X = (i: number) => 590 - (i * 580) / (count - 1)
  const Y = (v: number) => 118 - (v / top) * 104
  const bySource = SOURCES.map((t, i) => ({ t, v: rows.filter((l) => l.source === i).length }))
  const byStatus = STATUS.map((t, i) => ({ t, v: rows.filter((l) => l.status === i).length }))
  const closed = byStatus[3].v
  const revenue = rows.reduce((a, l) => a + l.value, 0)
  const at = hover ?? count - 1
  let acc = 0

  return (
    <div className="dx dx--data">
      <div className="dx-seg" role="group" aria-label="טווח תאריכים">
        {RANGES.map((x, i) => <button type="button" key={x.d} aria-pressed={i === r} onClick={() => { setR(i); setHover(null) }}>{x.t}</button>)}
      </div>
      <dl className="dx-kpis" aria-live="polite">
        <div><dt>לידים</dt><dd className="en">{rows.length}</dd></div>
        <div><dt>נסגרו</dt><dd className="en">{closed}</dd></div>
        <div><dt>הכנסות</dt><dd className="en">{ils(revenue)}</dd></div>
      </dl>
      <figure className="dx-chart dx-chart--line">
        <figcaption><b>לידים לאורך זמן</b><span>{points[at].label}: <b className="en">{points[at].v}</b></span></figcaption>
        <svg viewBox="0 0 600 128" role="img" aria-label={`מגמת לידים: ${points.map((p) => `${p.label} ${p.v}`).join(', ')}`} onPointerLeave={() => setHover(null)}>
          {[0, 0.5, 1].map((g) => <line key={g} x1="0" x2="600" y1={Y(top * g)} y2={Y(top * g)} className="dx-grid" />)}
          <polyline points={points.map((p, i) => `${X(i)},${Y(p.v)}`).join(' ')} className="dx-line" />
          <circle cx={X(at)} cy={Y(points[at].v)} r="5" className="dx-dot" />
          {points.map((_, i) => <rect key={i} x={X(i) - 290 / (count - 1)} y="0" width={580 / (count - 1)} height="128" fill="transparent" onPointerEnter={() => setHover(i)} />)}
        </svg>
      </figure>
      <figure className="dx-chart">
        <figcaption><b>לפי מקור</b></figcaption>
        {bySource.map((s) => (
          <div className="dx-bars__row" key={s.t}>
            <span>{s.t}</span>
            <i className="dx-bars__b"><i style={{ transform: `scaleX(${s.v / Math.max(...bySource.map((x) => x.v))})` }} /></i>
            <b className="en">{s.v}</b>
          </div>
        ))}
      </figure>
      <figure className="dx-chart">
        <figcaption><b>לפי סטטוס</b></figcaption>
        <div className="dx-donut">
          <svg viewBox="0 0 42 42" aria-hidden="true">
            {byStatus.map((s, i) => {
              const len = (s.v / rows.length) * 100
              const el = <circle key={s.t} cx="21" cy="21" r="15.915" className={`dx-arc dx-arc--${i}`} strokeDasharray={`${Math.max(0, len - 1)} ${100 - len + 1}`} strokeDashoffset={25 - acc} />
              acc += len
              return el
            })}
          </svg>
          <ul>{byStatus.map((s, i) => <li key={s.t}><i className={`dx-key--${i}`} /><span>{s.t}</span><b className="en">{s.v}</b></li>)}</ul>
        </div>
      </figure>
    </div>
  )
}
