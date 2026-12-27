import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal, UsersRound } from 'lucide-react'
import { DEALS, OPEN, pick, STAGES } from '../data'
import { still } from '../motion'
import { Btn, Mate, N, nav, short, Title, Views } from '../ui'

export function Pipeline() {
  const board = useRef<HTMLDivElement>(null)
  const [at, set] = useState(0)
  // phone: the stages are swiped sideways, and the row above says which one is on screen
  useEffect(() => {
    const b = board.current!, on = () => {
      const mid = b.getBoundingClientRect().right
      const d = [...b.children].map((c) => Math.abs(c.getBoundingClientRect().right - mid + 18))
      set(b.scrollWidth > b.clientWidth + 4 && Math.abs(b.scrollLeft) > b.scrollWidth - b.clientWidth - 8 ? d.length - 1 : d.indexOf(Math.min(...d)))
    }
    b.addEventListener('scroll', on, { passive: true })
    return () => b.removeEventListener('scroll', on)
  }, [])
  const go = (i: number) => board.current!.scrollTo({ left: board.current!.scrollLeft + board.current!.children[i].getBoundingClientRect().right - board.current!.getBoundingClientRect().right + 18, behavior: still() ? 'auto' : 'smooth' })
  return (
    <>
      <Title sub={<><N>{OPEN.deals}</N> עסקאות פתוחות בשווי {short(OPEN.value)}</>} actions={<><Views at="pipeline" /><Btn icon={UsersRound}>כל הצוות</Btn><Btn icon={SlidersHorizontal}>סינון</Btn></>}>עסקאות</Title>
      <div className="v-steps" data-sub>{STAGES.slice(0, 4).map((s, i) => <button key={s.name} type="button" aria-pressed={i === at} onClick={() => go(i)}><i />{s.name.replace(' חדש', '').replace('הצעת ', '')}</button>)}</div>
      <div className="v-kanban" ref={board}>
        {DEALS.map((deals, c) => (
          <section key={c} className="v-col" data-card>
            <header><h2>{STAGES[c].name}</h2><span><N>{STAGES[c].deals}</N></span><strong>{short(STAGES[c].value)}</strong></header>
            <div className="v-line"><i data-grow style={{ width: `${(STAGES[c].value / STAGES[0].value) * 100}%` }} /></div>
            {deals.slice(0, 3).map((d) => (
              <article key={d.org + d.title} onClick={() => { pick.deal = d; nav('deal') }} data-row className={`v-card ${d.hot ? 'v-card--deep' : 'v-card--white'} v-deal`}>
                <h3><button type="button">{d.org}</button></h3><p>{d.title}</p><strong>{short(d.value)}</strong><footer><Mate id={d.who} size={30} /><span>{d.note}</span></footer>
              </article>
            ))}
            <button type="button" className="v-more" onClick={() => nav('deals')}>עוד <N>{STAGES[c].deals - 3}</N> עסקאות</button>
          </section>
        ))}
      </div>
    </>
  )
}
