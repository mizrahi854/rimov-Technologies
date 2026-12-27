import { useState } from 'react'
import { Check, FileText, Mail, Phone } from 'lucide-react'
import { chanceOf, contactOf, historyOf, pick, picOf, STAGES, stageOf } from '../data'
import { Back, Btn, Card, Count, Face, Head, Mate, mate, Mono, N, nav, Sec, Title } from '../ui'

const TODO = [['שיחת מעקב ללקוח', 'היום'], ['לעדכן את לוח הזמנים', 'מחר'], ['לשלוח סיכום פגישה', '18 בדצמבר'], ['לתאם פגישת הנהלה', '20 בדצמבר']]
export function Deal() {
  const d = pick.deal, s = stageOf(d), who = contactOf(d.org)
  const [done, set] = useState([2])
  return (
    <>
      <Title back={<Back to="pipeline">עסקאות</Back>} sub={d.title} actions={<><Btn icon={Phone} onClick={() => nav('messages')}>יצירת קשר</Btn><Btn ink icon={FileText} onClick={() => nav('quote')}>הצעת מחיר</Btn></>}>{d.org}</Title>
      <ol className="v-road" data-sub>{STAGES.map((x, i) => <li key={x.name} className={i < s ? 'is-done' : i === s ? 'is-on' : ''}>{i < s && <Check size={16} strokeWidth={1.8} />}{i === 4 ? 'נסגרה' : x.name}</li>)}</ol>
      <div className="v-grid v-grid--deal">
        <Card kind="deep" className="v-sum" area="sum"><Head title="שווי העסקה" /><strong><Count to={d.value * 1000} pre="₪" /></strong><div className="v-line"><i data-grow style={{ width: `${chanceOf(d)}%` }} /></div><footer><span>סיכוי לסגירה <N>{chanceOf(d)}%</N></span><span>סגירה צפויה <N>30.12</N></span></footer></Card>
        <Card kind="white" area="who" className="v-person"><Head title="איש קשר" /><div>{picOf(d.org) ? <Face src={picOf(d.org)!} name="" size={64} /> : <Mono name={who} size={64} />}<div><h3>{who}</h3><p>{d.org}</p></div></div><dl><div><dt><Phone size={17} strokeWidth={1.4} />טלפון</dt><dd><Sec><N>050-000-0142</N></Sec></dd></div><div><dt><Mail size={17} strokeWidth={1.4} />אימייל</dt><dd><Sec><N>office@client.example</N></Sec></dd></div><div><dt>ערוץ מועדף</dt><dd>וואטסאפ</dd></div><div><dt>שיחה אחרונה</dt><dd>אתמול, <N>12:08</N> דקות</dd></div><div><dt>אחראי</dt><dd className="v-own"><Mate id={d.who} size={28} />{mate(d.who).name}</dd></div></dl></Card>
        <Card area="log" className="v-log"><Head title="מה קרה עד עכשיו" sub={d.note} /><ol>{historyOf(s).map((e) => <li key={e.title} data-row><i /><div><h3>{e.title}</h3><p>{e.sub}</p></div><time>{e.at}</time></li>)}</ol></Card>
        <Card area="todo" className="v-todo"><Head title="הצעדים הבאים" sub={<><N>{done.length}</N> מתוך <N>{TODO.length}</N></>} /><ul>{TODO.map(([t, w], i) => <li key={t}><button type="button" role="checkbox" aria-checked={done.includes(i)} onClick={() => set(done.includes(i) ? done.filter((x) => x !== i) : [...done, i])}><i><Check size={15} strokeWidth={2} /></i><span>{t}</span><small>{w}</small></button></li>)}</ul></Card>
      </div>
    </>
  )
}
