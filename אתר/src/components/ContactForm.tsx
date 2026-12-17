import { useState, type FormEvent, type ReactNode } from 'react'
import { site } from '../config/site'

type Field = 'name' | 'phone' | 'email' | 'message'
type Status = { tone: 'ok' | 'warn' | 'err' | 'info'; text: string } | null

const PHONE_RE = /^[+()\d\s-]{9,16}$/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

function validate(v: Record<Field, string>) {
  const e: Partial<Record<Field, string>> = {}
  if (v.name.trim().length < 2) e.name = 'נא לכתוב שם (לפחות 2 תווים).'
  if (!PHONE_RE.test(v.phone.trim()) || v.phone.replace(/\D/g, '').length < 9) e.phone = 'נא לכתוב מספר טלפון תקין.'
  if (v.email.trim() && !EMAIL_RE.test(v.email.trim())) e.email = 'כתובת האימייל לא נראית תקינה.'
  return e
}

export function ContactForm({ idPrefix = 'c', children }: { idPrefix?: string; children?: ReactNode }) {
  const [values, setValues] = useState<Record<Field, string>>({ name: '', phone: '', email: '', message: '' })
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  const [status, setStatus] = useState<Status>(null)
  const [sending, setSending] = useState(false)

  const set = (k: Field) => (e: { target: { value: string } }) => {
    const next = { ...values, [k]: e.target.value }
    setValues(next)
    if (touched[k]) setErrors(validate(next))
  }
  const blur = (k: Field) => () => { setTouched((t) => ({ ...t, [k]: true })); setErrors(validate(values)) }

  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault()
    const e = validate(values)
    setErrors(e)
    setTouched({ name: true, phone: true, email: true, message: true })
    if (Object.keys(e).length) {
      setStatus({ tone: 'err', text: 'יש כמה שדות שצריך לתקן לפני השליחה.' })
      const first = Object.keys(e)[0]
      document.getElementById(`${idPrefix}-${first}`)?.focus()
      return
    }
    if (sending) return
    if (!site.contactEndpoint) {
      setStatus({
        tone: 'warn',
        text: 'הטופס עדיין לא מחובר למערכת שליחה, ולכן הפרטים לא נשלחו. החיבור יוגדר לפני העלייה לאוויר.',
      })
      return
    }
    setSending(true)
    setStatus({ tone: 'info', text: 'שולחים…' })
    try {
      const res = await fetch(site.contactEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...values, website: (document.getElementById(`${idPrefix}-website`) as HTMLInputElement | null)?.value ?? '', source: 'טופס יצירת קשר' }),
      })
      const j = await res.json().catch(() => ({ ok: false }))
      if (!res.ok || !j.ok) throw new Error(String(res.status))
      setStatus({ tone: 'ok', text: 'הפנייה התקבלה. נחזור אליכם בהקדם.' })
      setValues({ name: '', phone: '', email: '', message: '' })
      setTouched({})
    } catch {
      setStatus({ tone: 'err', text: 'השליחה נכשלה, והפרטים נשארו בטופס. אפשר לנסות שוב בעוד רגע.' })
    } finally {
      setSending(false)
    }
  }

  const f = (k: Field) => ({
    id: `${idPrefix}-${k}`,
    name: k,
    value: values[k],
    onChange: set(k),
    onBlur: blur(k),
    'aria-invalid': touched[k] && errors[k] ? true : undefined,
    'aria-describedby': touched[k] && errors[k] ? `${idPrefix}-${k}-err` : undefined,
  })
  const err = (k: Field) =>
    touched[k] && errors[k] ? <span className="field__err" id={`${idPrefix}-${k}-err`}>{errors[k]}</span> : null

  return (
    <form className="form" noValidate onSubmit={submit}>
      <div className="form__col">
        {children}
        <div className="form__fields">
          <div className="field" data-invalid={!!(touched.name && errors.name)}>
            <label htmlFor={`${idPrefix}-name`} className="sr-only">שם</label>
            <input {...f('name')} placeholder="שם" autoComplete="name" required />
            {err('name')}
          </div>
          <div className="field" data-invalid={!!(touched.phone && errors.phone)}>
            <label htmlFor={`${idPrefix}-phone`} className="sr-only">טלפון</label>
            <input {...f('phone')} placeholder="טלפון" type="tel" inputMode="tel" autoComplete="tel" dir="rtl" required />
            {err('phone')}
          </div>
          <div className="field field--full" data-invalid={!!(touched.email && errors.email)}>
            <label htmlFor={`${idPrefix}-email`} className="sr-only">אימייל (לא חובה)</label>
            <input {...f('email')} placeholder="אימייל (לא חובה)" type="email" autoComplete="email" dir="rtl" />
            {err('email')}
          </div>
          <div className="field field--full">
            <label htmlFor={`${idPrefix}-message`} className="sr-only">מה יש לכם? (לא חובה)</label>
            <input {...f('message')} placeholder="מה יש לכם? (לא חובה)" />
          </div>
        </div>
        <input id={`${idPrefix}-website`} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', insetInlineStart: '-9999px', width: 1, height: 1, opacity: 0 }} />
        <div aria-live="polite">
          {status && <p className="form__status" data-tone={status.tone} role={status.tone === 'err' ? 'alert' : 'status'}>{status.text}</p>}
        </div>
        <p className="form__note">הפרטים נשמרים במערכת שלנו ומשמשים רק כדי לחזור אליכם לגבי הפנייה. מסירתם מרצון. <a href="/privacy">מדיניות פרטיות</a></p>
      </div>
      <button type="submit" className="form__submit" disabled={sending} aria-label={sending ? 'שולחים…' : 'שליחת הפרטים'}>
        <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M50 50 14 14M14 42V14h28" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <span className="form__submit-t">{sending ? 'שולחים…' : 'שליחה'}</span>
      </button>
    </form>
  )
}
