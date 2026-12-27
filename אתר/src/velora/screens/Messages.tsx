import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Phone, PhoneIncoming, PhoneOutgoing, SendHorizontal } from 'lucide-react'
import { CALLS, CHATS } from '../data'
import { Card, Face, Head, Mono, N, Sec, Title } from '../ui'

export function Messages() {
  const [at, set] = useState(0), [open, setOpen] = useState(false), [text, setText] = useState(''), [mine, add] = useState<Record<number, string[]>>({})
  const c = CHATS[at], end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current!.scrollTop = end.current!.scrollHeight }, [at, mine])
  const send = (e: React.FormEvent) => { e.preventDefault(); if (!text.trim()) return; add({ ...mine, [at]: [...(mine[at] ?? []), text.trim()] }); setText('') }
  return (
    <>
      <Title sub="וואטסאפ, אימייל ושיחות במקום אחד">הודעות ושיחות</Title>
      <div className={`v-grid v-grid--msg${open ? ' is-open' : ''}`}>
        <Card className="v-chats"><ul>{CHATS.map((x, i) => <li key={x.who} data-row><button type="button" aria-pressed={i === at} onClick={() => { set(i); setOpen(true) }}>{x.pic ? <Face src={x.pic} name="" size={50} /> : <Mono name={x.who} size={50} />}<span><b>{x.who}</b><small>{mine[i]?.at(-1) ?? x.lines.at(-1)![1]}</small></span><em>{x.at}{x.fresh && i !== at ? <u><N>{x.fresh}</N></u> : null}</em></button></li>)}</ul></Card>
        <Card kind="white" className="v-talk">
          <header><button type="button" className="v-go v-talk__back" aria-label="חזרה לרשימה" onClick={() => setOpen(false)}><ArrowRight size={19} strokeWidth={1.4} /></button>{c.pic ? <Face src={c.pic} name="" size={50} /> : <Mono name={c.who} size={50} />}<div><h2>{c.who}</h2><p>{c.org}, {c.via}</p></div></header>
          <div className="v-talk__lines" ref={end}>{c.lines.map(([me, t, w]) => <p key={t} className={me ? 'is-me' : ''}>{t}<small>{w}</small></p>)}{mine[at]?.map((t, i) => <p key={i} className="is-me">{t}<small>עכשיו</small></p>)}</div>
          <form onSubmit={send}><input id="v-msg" value={text} onChange={(e) => setText(e.target.value)} placeholder={`הודעה אל ${c.who}`} aria-label="הודעה חדשה" /><button className="v-round v-send" aria-label="שליחה"><SendHorizontal size={19} strokeWidth={1.5} /></button></form>
        </Card>
        <div className="v-side">
          <Card kind="deep" className="v-dial"><Head title="שיחה מהירה" /><h3>{c.who}</h3><p><Sec><N>050-000-0142</N></Sec></p><div className="v-wave" aria-hidden="true" dir="ltr">{Array.from({ length: 34 }, (_, i) => <i key={i} data-bar style={{ height: `${18 + Math.abs(Math.sin(i * 0.9) * Math.cos(i * 0.31)) * 82}%` }} />)}</div><p>השיחה האחרונה: אתמול, <N>12:08</N> דקות</p></Card>
          <Card className="v-calls"><Head title="שיחות היום" /><ul>{CALLS.map((x) => <li key={x.who} data-row>{x.len ? x.out ? <PhoneOutgoing size={19} strokeWidth={1.4} /> : <PhoneIncoming size={19} strokeWidth={1.4} /> : <Phone size={19} strokeWidth={1.4} />}<div><h3>{x.who}</h3><p>{x.note}</p></div><time><N>{x.len || x.at}</N></time></li>)}</ul></Card>
        </div>
      </div>
    </>
  )
}
