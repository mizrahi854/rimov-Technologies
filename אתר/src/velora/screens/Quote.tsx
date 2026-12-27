import { useState } from 'react'
import { Check, Send } from 'lucide-react'
import { contactOf, pick, stageOf } from '../data'
import { Back, Btn, Card, fmt, Head, mate, N, Sec, Symbol, Title } from '../ui'

const LINES = [['אבחון ומיפוי', 'ראיונות, איסוף נתונים ומפת תהליכים', 0.3], ['תכנית עבודה', 'יעדים, לוח זמנים ומדדי הצלחה', 0.45], ['ליווי והטמעה', 'שמונה מפגשים עם צוות ההנהלה', 0.25]] as const
export function Quote() {
  const d = pick.deal, sum = d.value * 1000, vat = sum * 0.18
  const before = stageOf(d) >= 2, [sent, send] = useState(before)
  const S = ({ v }: { v: number }) => <N>₪{fmt(v)}</N>
  const track = [['נוצרה', '14 בדצמבר', true], ['נשלחה ללקוח', sent ? (before ? 'אתמול, 16:40' : 'עכשיו') : 'טרם נשלחה', sent], ['נפתחה', d.hot ? '4 פעמים' : 'ממתין', !!d.hot], ['אושרה', 'ממתין', false]] as const
  return (
    <>
      <Title back={<Back to="deal">{d.org}</Back>} sub={d.title} actions={sent ? <Btn icon={Check}>נשלחה</Btn> : <Btn ink icon={Send} onClick={() => send(true)}>שליחה ללקוח</Btn>}>הצעת מחיר</Title>
      <div className="v-grid v-grid--quote">
        <Card kind="white" className="v-paper">
          <header><div className="v-brand"><Symbol size={28} /><b dir="ltr">VELORA GROUP</b></div><dl><div><dt>מספר</dt><dd><Sec><N>VL-0193</N></Sec></dd></div><div><dt>תאריך</dt><dd><N>16.12.2026</N></dd></div><div><dt>בתוקף עד</dt><dd><N>15.01.2027</N></dd></div></dl></header>
          <div className="v-paper__to"><p>לכבוד</p><h2>{contactOf(d.org)}</h2><p>{d.org}, <Sec>ח״פ <N>000000000</N></Sec></p></div>
          <table><thead><tr><th>שירות</th><th>סכום</th></tr></thead><tbody>{LINES.map(([t, s, p]) => <tr key={t} data-row><td><b>{t}</b><small>{s}</small></td><td><S v={sum * p} /></td></tr>)}</tbody></table>
          <div className="v-paper__sum"><p><span>סכום ביניים</span><S v={sum} /></p><p><span>מע״מ <N>18%</N></span><S v={vat} /></p><p><span>סך הכול</span><S v={sum + vat} /></p></div>
        </Card>
        <div className="v-side">
          <Card kind="deep" className="v-track"><Head title="מצב ההצעה" /><ol>{track.map(([t, w, ok]) => <li key={t} className={ok ? 'is-ok' : ''}><i>{ok && <Check size={15} strokeWidth={2} />}</i><b>{t}</b><span>{w}</span></li>)}</ol></Card>
          <Card className="v-pay"><Head title="תנאי תשלום" /><ul>{[['בחתימה', 0.4], ['בסיום התכנית', 0.3], ['בסיום הליווי', 0.3]].map(([t, p]) => <li key={t}><span>{t}<small><N>{Math.round(+p * 100)}%</N></small></span><S v={sum * +p} /></li>)}</ul><p>העברה בנקאית: <Sec>חשבון <N>000-000000</N></Sec></p><p>אחראי: {mate(d.who).name}</p></Card>
        </div>
      </div>
    </>
  )
}
