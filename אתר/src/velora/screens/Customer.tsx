import { CalendarPlus, MessageCircle } from 'lucide-react'
import { CUSTOMERS, DEALS, historyOf, pick, STAGES, stageOf } from '../data'
import { Back, Btn, Card, Count, Head, mate, Mono, N, nav, Sec, short, State, Title } from '../ui'

const PAST = ['אבחון ארגוני', 'סדנת הנהלה', 'ליווי שנתי', 'בקרת תהליכים'], PART = [0.2, 0.27, 0.22, 0.31]
export function Customer() {
  const c = CUSTOMERS[pick.customer], open = DEALS.flat().filter((d) => d.org === c.org)
  const parts = PART.map((p) => Math.round(c.year * p)), top = Math.max(...parts)
  return (
    <>
      <Title back={<Back to="customers">לקוחות</Back>} sub={<>{c.field}, לקוח משנת <N>{c.since}</N></>} actions={<><Btn icon={MessageCircle} onClick={() => nav('messages')}>הודעה</Btn><Btn ink icon={CalendarPlus} onClick={() => nav('calendar')}>קביעת פגישה</Btn></>}>{c.org}</Title>
      <div className="v-grid v-grid--cust">
        <Card kind="deep" area="id" className="v-id"><div className="v-id__top"><Mono name={c.org} size={76} /><State tone={c.tone}>{c.state}</State></div><p>שווי שנתי</p><strong><Count to={c.year} pre="₪" post="K" /></strong>
          <dl><div><dt>איש קשר</dt><dd>{c.contact}</dd></div><div><dt>טלפון</dt><dd><Sec><N>050-000-0117</N></Sec></dd></div><div><dt>אימייל</dt><dd><Sec><N>office@client.example</N></Sec></dd></div><div><dt>כתובת</dt><dd><Sec>דרך ההדגמה 12, קומה 3</Sec></dd></div><div><dt>ח״פ</dt><dd><Sec><N>000000000</N></Sec></dd></div><div><dt>אחראי</dt><dd>{mate(c.who).name}</dd></div></dl></Card>
        <Card area="log" className="v-log"><Head title="היסטוריית פעילות" sub={<>המפגש הבא: {c.next}</>} /><ol>{historyOf(open[0] ? stageOf(open[0]) : 3).slice(0, 7).map((e) => <li key={e.title} data-row><i /><div><h3>{e.title}</h3><p>{e.sub}</p></div><time>{e.at}</time></li>)}</ol></Card>
        <Card area="year" kind="white" className="v-year"><Head title="הכנסות לפי רבעון" sub="2026" /><div dir="ltr">{parts.map((p, i) => <div key={i}><b>{short(p)}</b><i data-bar className={i === 3 ? 'on' : ''} style={{ height: `${(p / top) * 68}%` }} /><span dir="rtl">רבעון <N>{i + 1}</N></span></div>)}</div></Card>
        <Card area="deals" className="v-mini"><Head title="עסקאות" sub={<N>{c.deals}</N>} /><ul>
          {open.map((d) => <li key={d.title}><button type="button" onClick={() => { pick.deal = d; nav('deal') }}><span><b>{d.title}</b><small>{STAGES[stageOf(d)].name}</small></span>{short(d.value)}</button></li>)}
          {PAST.slice(0, Math.min(3, c.deals) - open.length).map((t) => <li key={t}><div><span><b>{t}</b><small>הושלמה</small></span></div></li>)}</ul></Card>
      </div>
    </>
  )
}
