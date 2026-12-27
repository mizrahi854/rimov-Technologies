import { useEffect, useRef, useState } from 'react'
import { Download, SlidersHorizontal, X } from 'lucide-react'
import { CUSTOMERS, pick } from '../data'
import { useCompact } from '../motion'
import { Btn, Card, Go, Head, Mate, mate, N, nav, short, State, Title } from '../ui'

const ROW = 102
export function Customers() {
  const [on, set] = useState(pick.customer), [open, setOpen] = useState(false)
  const phone = useCompact(), sheet = useRef<HTMLDivElement>(null), from = useRef(0)
  const c = CUSTOMERS[on]
  useEffect(() => {
    if (!open) return
    const root = document.documentElement.classList, key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    root.add('v-lock'); addEventListener('keydown', key)
    return () => { root.remove('v-lock'); removeEventListener('keydown', key) }
  }, [open])
  // the sheet follows the finger from its handle, and closes when it is pulled far enough
  const card = () => sheet.current!.querySelector<HTMLElement>('.v-who')!
  const down = (e: React.PointerEvent) => { from.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); card().style.transition = 'none' }
  const move = (e: React.PointerEvent) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) card().style.transform = `translateY(${Math.max(0, e.clientY - from.current)}px)` }
  const up = (e: React.PointerEvent) => { card().removeAttribute('style'); if (e.type === 'pointerup' && e.clientY - from.current > 90) setOpen(false) }
  return (
    <>
      <Title sub={<><N>186</N> לקוחות פעילים, <N>12</N> הצטרפו ברבעון</>} actions={<><Btn icon={SlidersHorizontal}>סינון</Btn><Btn icon={Download}>ייצוא</Btn></>}>לקוחות</Title>
      <div className="v-grid v-grid--side">
        <Card className="v-table">
          <div className="v-tr v-tr--head"><span>לקוח</span><span>איש קשר</span><span>מצב</span><span>שווי שנתי</span><span>מפגש הבא</span><span>אחראי</span></div>
          <div className="v-rows">
            <i className="v-rows__on" style={{ transform: `translateY(${on * ROW}px)` }} data-soft />
            {CUSTOMERS.map((x, i) => (
              <button key={x.org} type="button" className="v-tr" aria-pressed={i === on} onClick={() => { set(i); pick.customer = i; setOpen(true) }} data-row>
                <span><b>{x.org}</b><small>{x.field}</small></span><span>{x.contact}</span><span><State tone={x.tone}>{x.state}</State></span><span>{short(x.year)}</span><span>{x.next}</span><span><Mate id={x.who} /></span>
              </button>
            ))}
          </div>
        </Card>
        <div ref={sheet} className={`v-sheet${open ? ' is-open' : ''}`} inert={phone && !open}>
          <div className="v-sheet__veil" onClick={() => setOpen(false)} />
          <Card kind="deep" className="v-who">
            <div className="v-grip" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
            <Head title="לקוח נבחר"><Go label="לכרטיס הלקוח" to="customer" /><button type="button" className="v-go v-sheet__x" aria-label="סגירה" onClick={() => setOpen(false)}><X size={19} strokeWidth={1.4} /></button></Head>
            <div key={c.org} className="v-who__in">
              <span className="v-mono">{c.org.replace('קבוצת ', '')[0]}</span>
              <h3>{c.org}</h3><p>{c.field}, לקוח משנת <N>{c.since}</N></p>
              <strong>{short(c.year)}</strong><p>שווי שנתי</p>
              <dl><div><dt>איש קשר</dt><dd>{c.contact}</dd></div><div><dt>עסקאות</dt><dd><N>{c.deals}</N></dd></div><div><dt>מפגש הבא</dt><dd>{c.next}</dd></div><div><dt>אחראי</dt><dd>{mate(c.who).name}</dd></div></dl>
            </div>
            <button type="button" className="v-btn v-btn--light" onClick={() => nav('customer')}>כרטיס הלקוח המלא</button>
          </Card>
        </div>
      </div>
    </>
  )
}
