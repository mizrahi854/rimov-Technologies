import { useEffect, useRef, useState, type FormEvent } from 'react'
import { TLink } from '../components/Transition'
import { site } from '../config/site'
import { usePageMeta } from '../lib/meta'
import '../styles/reviews-page.css'

/*
  /reviews: every published review with its true source, and one short form.
  Three ways to write: Google, Bezeq B144 (only once the owner has saved the address of the profile) and here.
  Everyone gets the same three ways, whatever the rating. Nothing is ever posted elsewhere for the client:
  the words are copied, and they post them themselves. Data: /app/api/site/reviews (admin → ביקורות).
*/
type Source = 'google' | 'b144' | 'direct' | 'other'
type Item = { id: string; source: Source; sourceLabel: string | null; name: string; business: string | null; stars: number | null; text: string; day: string; photo: string | null }
type Data = { b144Url: string; rating: number | null; total: number; reviews: Item[] }
const API = '/app/api/site/reviews'
const FROM: Record<Source, string> = { google: 'Google', b144: 'בזק B144', direct: 'נכתב כאן', other: '' }
const STAR = ['לא טוב', 'פחות טוב', 'בסדר', 'טוב', 'מעולה']
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const post = (body: object) => fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: !('photo' in body) })

/** A small square copy of the picture, made on the phone. The original never leaves it, nor does its location. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image(); img.src = url; await img.decode()
    const s = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 320
    const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, 320, 320)
    x.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 320, 320)
    return c.toDataURL('image/jpeg', .82)
  } finally { URL.revokeObjectURL(url) }
}

export default function ReviewsPage() {
  usePageMeta('ביקורות על רימוב טכנולוגיה | RIMOV Technologies', 'מה לקוחות כותבים על העבודה עם רימוב טכנולוגיה, עם המקור של כל ביקורת. עבדתם איתנו? אפשר לכתוב כאן או ב-Google.')
  const [data, setData] = useState<Data | null>(null)
  const [token, setToken] = useState('')
  const [who, setWho] = useState<{ name: string; done: boolean } | null>(null)
  const [f, setF] = useState({ name: '', business: '', text: '', stars: 0, photo: '', consent: false, site: '' })
  const [state, setState] = useState<'idle' | 'busy' | 'live' | 'waiting'>('idle')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const form = useRef<HTMLFormElement>(null), done = useRef<HTMLHeadingElement>(null)
  const sent = state === 'live' || state === 'waiting'

  const load = () => fetch(API).then((r) => (r.ok ? r.json() : null)).then((d: (Data & { ok: boolean }) | null) => { if (d?.ok) setData(d) }).catch(() => {})
  useEffect(() => {
    void load()
    const t = new URLSearchParams(location.search).get('t') ?? ''
    if (!/^[0-9a-f]{32}$/.test(t)) return
    // the private link is used once and leaves the address bar
    history.replaceState(history.state, '', location.pathname)
    fetch(`${API}?t=${t}`).then((r) => (r.ok ? r.json() : null)).then((d: { who?: { name: string; done: boolean } | null } | null) => {
      if (!d?.who) return
      setToken(t); setWho(d.who)
    }).catch(() => {})
  }, [])
  useEffect(() => { if (sent) done.current?.focus() }, [sent])

  const copy = async () => { try { await navigator.clipboard.writeText(f.text.trim()); setCopied(true) } catch { setCopied(false) } }
  const leave = (to: 'google' | 'b144') => { if (f.text.trim()) void copy(); if (token) void post({ event: to, token }) }
  const toForm = () => { form.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); form.current?.querySelector<HTMLInputElement>('input[type=radio]')?.focus({ preventScroll: true }) }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!f.stars) { setError('כמה כוכבים?'); return }
    if (f.name.trim().length < 2 || f.text.trim().length < 5) { setError('צריך שם וכמה מילים על העבודה'); return }
    if (!f.consent) { setError('צריך לאשר שהביקורת יכולה להופיע באתר'); return }
    setError(''); setState('busy')
    try {
      const r = await post({ ...f, token }), d = (await r.json().catch(() => null)) as { ok?: boolean; live?: boolean } | null
      if (r.ok && d?.ok) { setState(d.live ? 'live' : 'waiting'); if (d.live) void load(); return }
      setError(r.status === 429 ? 'נשלחו הרבה ביקורות ברצף. אפשר לנסות שוב בעוד דקה.' : 'השליחה לא הצליחה. המילים שלכם עדיין כאן, אפשר לנסות שוב.')
    } catch { setError('אין חיבור לאינטרנט. המילים שלכם עדיין כאן.') }
    setState('idle')
  }
  const ways = (here: boolean) => (
    <div className="rvp-ways">
      <a className="rvp-way" href={site.googleReview} target="_blank" rel="noopener noreferrer" onClick={() => leave('google')}>ביקורת ב־Google</a>
      {data?.b144Url ? <a className="rvp-way" href={data.b144Url} target="_blank" rel="noopener noreferrer" onClick={() => leave('b144')}>ביקורת בבזק B144</a> : null}
      {here ? <button type="button" className="rvp-way rvp-way--main" onClick={toForm}>לכתוב כאן</button> : null}
    </div>
  )

  return (
    <div className="rvp">
      <header className="rvp-head">
        <img src="/brand/rimov-logo-ink.webp" width={664} height={161} alt="RIMOV Technologies" />
        <h1>{who?.name ? `${who.name}, איך היה לעבוד איתנו?` : 'איך היה לעבוד איתנו?'}</h1>
        {data?.rating ? <p className="rvp-score"><b>{data.rating.toFixed(1)}</b><i aria-hidden="true">★</i><span>{data.total === 1 ? 'מביקורת אחת' : `ממוצע של ${data.total} ביקורות`}</span></p> : null}
        {ways(true)}
      </header>

      <section className="rvp-box" aria-label="כתיבת ביקורת">
        {sent || who?.done ? (
          <div className="rvp-done">
            <h2 ref={done} tabIndex={-1}>{sent ? 'תודה, זה חשוב לנו.' : 'כבר קיבלנו את הביקורת שלכם. תודה!'}</h2>
            {sent ? <p>{state === 'live' ? 'הביקורת כבר מופיעה כאן למטה.' : 'הביקורת התקבלה ותופיע כאן אחרי שנעבור עליה.'}</p> : null}
            <p>רוצים לפרסם אותה גם במקום אחר? {sent ? 'המילים שלכם יועתקו, ונשאר רק להדביק.' : ''}</p>
            {ways(false)}
            {sent ? <button type="button" className="rvp-link" onClick={copy}>{copied ? 'הטקסט הועתק' : 'להעתיק את הטקסט'}</button> : null}
          </div>
        ) : (
          <form ref={form} onSubmit={submit} noValidate>
            <fieldset className="rvp-stars"><legend>הדירוג שלכם</legend>
              <div>{[1, 2, 3, 4, 5].map((n) => <label key={n} data-on={n <= f.stars}><input type="radio" name="stars" value={n} checked={f.stars === n} onChange={() => setF({ ...f, stars: n })} /><span aria-hidden="true">★</span><span className="sr-only">{n} כוכבים, {STAR[n - 1]}</span></label>)}</div>
              <p aria-hidden="true">{f.stars ? STAR[f.stars - 1] : ''}</p>
            </fieldset>
            <label className="rvp-f"><span>מה תרצו לספר?</span><textarea rows={5} maxLength={2000} value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} /></label>
            <div className="rvp-two"><label className="rvp-f"><span>שם</span><input autoComplete="name" maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label><label className="rvp-f"><span>שם העסק <small>לא חובה</small></span><input autoComplete="organization" maxLength={100} value={f.business} onChange={(e) => setF({ ...f, business: e.target.value })} /></label></div>
            <div className="rvp-photo">{f.photo ? <img src={f.photo} alt="התמונה שבחרתם" width={64} height={64} /> : null}<label><input type="file" accept="image/*" onChange={async (e) => { const x = e.target.files?.[0]; e.target.value = ''; if (!x) return; try { const photo = await shrink(x); setF((v) => ({ ...v, photo })); setError('') } catch { setError('התמונה לא נפתחה. אפשר לנסות תמונה אחרת.') } }} /><span>{f.photo ? 'להחליף תמונה' : 'להוסיף תמונה (לא חובה)'}</span></label>{f.photo ? <button type="button" className="rvp-link" onClick={() => setF({ ...f, photo: '' })}>להסיר</button> : null}</div>
            <label className="rvp-hp" aria-hidden="true">אתר<input tabIndex={-1} autoComplete="off" value={f.site} onChange={(e) => setF({ ...f, site: e.target.value })} /></label>
            <label className="rvp-ok"><input type="checkbox" checked={f.consent} onChange={(e) => setF({ ...f, consent: e.target.checked })} /><span>אפשר להציג באתר את השם, המילים והתמונה שלי. <TLink to="/privacy">מדיניות פרטיות</TLink></span></label>
            <p className="rvp-err" role="alert">{error}</p>
            <button className="rvp-send" type="submit" disabled={state === 'busy'}>{state === 'busy' ? 'שולח…' : 'שליחת הביקורת'}</button>
          </form>
        )}
      </section>

      {data?.reviews.length ? (
        <section className="rvp-list" aria-labelledby="rvp-t"><h2 id="rvp-t">מה כתבו לנו</h2>
          <ul>{data.reviews.map((r) => (
            <li key={r.id}><figure>
              <p className="rvp-rate">{r.stars ? <span role="img" aria-label={`${r.stars} מתוך 5 כוכבים`}>{'★'.repeat(r.stars)}<i>{'★'.repeat(5 - r.stars)}</i></span> : null}</p>
              <blockquote>{r.text}</blockquote>
              <figcaption>{r.photo ? <img src={r.photo} alt="" width={48} height={48} loading="lazy" /> : null}<span><strong>{r.name}</strong><small>{[r.business, r.source === 'other' ? r.sourceLabel : FROM[r.source], day(r.day)].filter(Boolean).join(' · ')}</small></span></figcaption>
            </figure></li>))}</ul>
        </section>
      ) : null}
    </div>
  )
}
