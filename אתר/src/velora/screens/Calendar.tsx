import { useState } from 'react'
import { ChevronLeft, ChevronRight, Check } from 'lucide-react'
import { DAY, NOW, TEAM } from '../data'
import { useCompact } from '../motion'
import { Card, Face, N, Title } from '../ui'

const FROM = 9, TO = 18
/** The day runs from right to left, like the text. */
const x = (h: number) => `${((h - FROM) / (TO - FROM)) * 100}%`
const clock = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`
const WEEK = [['ראשון', 13, 46], ['שני', 14, 72], ['שלישי', 15, 58], ['רביעי', 16, 84], ['חמישי', 17, 38]] as const

/** Phone: one person at a time, and the day runs from top to bottom. */
function DayDown() {
  const [who, set] = useState('maayan')
  const y = (h: number) => `${((h - FROM) / (TO - FROM)) * 100}%`
  return (
    <>
      <div className="v-people" data-sub>{TEAM.map((t) => <button key={t.id} type="button" aria-pressed={t.id === who} onClick={() => set(t.id)}><Face src={t.pic} name="" size={52} /><span>{t.name.split(' ')[0]}</span></button>)}</div>
      <Card className="v-down-day">
        <div className="v-hours">
          {Array.from({ length: TO - FROM }, (_, i) => <u key={i} style={{ top: y(FROM + i) }}><N>{clock(FROM + i)}</N></u>)}
          <div key={who} className="v-hours__in">
            {DAY[who].map((e) => (
              <button key={e.from} type="button" className={`v-slot v-slot--${e.kind}`} style={{ top: y(e.from), height: `calc(${((e.to - e.from) / (TO - FROM)) * 100}% - 4px)` }}>
                <b>{e.title}</b><span><N>{clock(e.from)}–{clock(e.to)}</N></span>{e.kind === 'done' && <Check size={18} strokeWidth={1.6} />}
              </button>
            ))}
          </div>
          <div className="v-hours__now" style={{ top: y(NOW) }} data-soft><b><N>{clock(NOW)}</N></b></div>
        </div>
      </Card>
    </>
  )
}

export function Calendar() {
  const phone = useCompact()
  return (
    <>
      <Title sub="יום רביעי, 13 פגישות ומשימות לצוות" actions={
        <div className="v-week"><button type="button" aria-label="השבוע הקודם"><ChevronRight size={18} strokeWidth={1.4} /></button>
          {WEEK.map(([d, n, load]) => <button key={d} type="button" aria-current={n === 16 ? 'date' : undefined}><span>{d}</span><b><N>{n}</N></b><i><u style={{ width: `${load}%` }} /></i></button>)}
          <button type="button" aria-label="השבוע הבא"><ChevronLeft size={18} strokeWidth={1.4} /></button></div>
      }>יומן הצוות</Title>
      {phone ? <DayDown /> : <Card className="v-time">
        <div className="v-time__hours"><span />{<div>{Array.from({ length: TO - FROM }, (_, i) => <em key={i} style={{ insetInlineStart: x(FROM + i) }}><N>{clock(FROM + i)}</N></em>)}</div>}</div>
        {TEAM.map((t) => (
          <div key={t.id} className="v-lane" data-row>
            <div className="v-lane__who"><Face src={t.pic} name="" size={44} /><div><h3>{t.name}</h3><p><N>{DAY[t.id].length}</N> ביומן</p></div></div>
            <div className="v-lane__day">
              {Array.from({ length: TO - FROM }, (_, i) => <u key={i} style={{ insetInlineStart: x(FROM + i) }} />)}
              {DAY[t.id].map((e) => (
                <button key={e.from} type="button" className={`v-slot v-slot--${e.kind}`} data-grow style={{ insetInlineStart: x(e.from), width: `${((e.to - e.from) / (TO - FROM)) * 100}%` }}>
                  {e.kind === 'done' ? <Check size={18} strokeWidth={1.6} /> : <><b>{e.title}</b><span><N>{clock(e.from)}–{clock(e.to)}</N></span></>}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="v-now" data-soft><span style={{ insetInlineStart: x(NOW) }}><b><N>{clock(NOW)}</N></b></span></div>
      </Card>}
    </>
  )
}
