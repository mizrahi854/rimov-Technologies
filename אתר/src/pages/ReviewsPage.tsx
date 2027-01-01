import { useEffect, useRef, useState } from 'react'
import { site } from '../config/site'
import { usePageMeta } from '../lib/meta'
import '../styles/reviews-page.css'

/*
  /reviews: the way to every place that takes reviews about the business, and what is already published, each with its true source.
  Nothing is written or kept here. A client may type the words once: each button copies them and opens the place, and the
  client pastes and posts from their own account (no place lets anyone post for somebody else).
  Everyone gets the same places, whatever they think of us. Places and reviews: /app/api/site/reviews (admin → ביקורות).
*/
type Item = { id: string; source: 'google' | 'b144' | 'direct' | 'other'; sourceLabel: string | null; name: string; business: string | null; stars: number | null; text: string; day: string; photo: string | null }
type Data = { b144Url: string; links?: { label: string; url: string }[]; rating: number | null; total: number; reviews: Item[] }
type Place = { id: string; event: 'google' | 'b144' | 'other'; label: string; url: string }
const API = '/app/api/site/reviews'
const FROM: Record<Item['source'], string> = { google: 'Google', b144: 'בזק B144', direct: 'נכתב לנו ישירות', other: '' }
const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' })

function Mark({ place }: { place: Place }) {
  if (place.event === 'google') return <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285f4" d="M21.6 12.2c0-.7-.1-1.400-.2-2H12v3.900h5.400a4.600 4.600 0 0 1-2 3v2.500h3.200c1.900-1.700 3-4.300 3-7.400z" /><path fill="#34a853" d="M12 22c2.700 0 5-.9 6.600-2.400l-3.200-2.500c-.9.600-2 1-3.400 1a5.900 5.900 0 0 1-5.500-4.100H3.200v2.600A10 10 0 0 0 12 22z" /><path fill="#fbbc05" d="M6.500 14a6 6 0 0 1 0-3.900V7.500H3.200a10 10 0 0 0 0 9z" /><path fill="#ea4335" d="M12 5.900c1.500 0 2.800.5 3.900 1.500l2.800-2.800A10 10 0 0 0 3.200 7.500l3.300 2.600A5.900 5.900 0 0 1 12 5.900z" /></svg>
  return <b aria-hidden="true">{place.event === 'b144' ? '144' : /facebook\.com/.test(place.url) ? 'f' : place.label[0]}</b>
}

export default function ReviewsPage() {
  usePageMeta('ביקורות על רימוב טכנולוגיה | RIMOV Technologies', 'מה לקוחות כותבים על העבודה עם רימוב טכנולוגיה, עם המקור של כל ביקורת, וקישור לכל מקום שבו אפשר לכתוב עלינו.')
  const [data, setData] = useState<Data | null>(null)
  const [name, setName] = useState('')
  const [text, setText] = useState('')
  const [went, setWent] = useState<string[]>([])
  const [note, setNote] = useState('')
  const token = useRef('')

  useEffect(() => {
    fetch(API).then((r) => (r.ok ? r.json() : null)).then((d: (Data & { ok: boolean }) | null) => { if (d?.ok) setData(d) }).catch(() => {})
    const t = new URLSearchParams(location.search).get('t') ?? ''
    if (!/^[0-9a-f]{32}$/.test(t)) return
    // the private link leaves the address bar
    history.replaceState(history.state, '', location.pathname)
    fetch(`${API}?t=${t}`).then((r) => (r.ok ? r.json() : null)).then((d: { who?: { name: string } | null } | null) => {
      if (!d?.who) return
      token.current = t; setName(d.who.name)
    }).catch(() => {})
  }, [])

  const places: Place[] = [
    { id: 'google', event: 'google', label: 'Google', url: site.googleReview },
    ...(data?.b144Url ? [{ id: 'b144', event: 'b144' as const, label: 'בזק B144', url: `${data.b144Url.split('#')[0]}#opinionsDiv` }] : []),
    ...(data?.links ?? []).map((l) => ({ id: l.url, event: 'other' as const, label: l.label, url: l.url })),
  ]
  const leave = (p: Place) => {
    setWent((w) => (w.includes(p.id) ? w : [...w, p.id]))
    if (token.current) void fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ event: p.event, token: token.current }), keepalive: true }).catch(() => {})
    const words = text.trim()
    if (!words) { setNote(''); return }
    const failed = () => setNote('ההעתקה לא הצליחה. אפשר לסמן את הטקסט ולהעתיק ביד.')
    if (!navigator.clipboard) { failed(); return }
    navigator.clipboard.writeText(words).then(() => setNote(`הטקסט הועתק. ב־${p.label} נשאר להדביק, לדרג ולפרסם.`), failed)
  }

  return (
    <div className="rvp">
      <header className="rvp-head">
        <img src="/brand/rimov-logo-ink.webp" width={664} height={161} alt="RIMOV Technologies" />
        <h1>{name ? `${name}, איך היה לעבוד איתנו?` : 'איך היה לעבוד איתנו?'}</h1>
        {data?.rating ? <p className="rvp-score"><b>{data.rating.toFixed(1)}</b><i aria-hidden="true">★</i><span>{data.total === 1 ? 'מביקורת אחת' : `ממוצע של ${data.total} ביקורות`}</span></p> : null}
      </header>

      <section className="rvp-box" aria-labelledby="rvp-w">
        <h2 id="rvp-w">איפה תרצו לכתוב?</h2>
        <label className="rvp-f"><span>כותבים פעם אחת <small>לא חובה</small></span><textarea rows={4} maxLength={2000} value={text} onChange={(e) => { setText(e.target.value); setNote('') }} /></label>
        <p className="rvp-hint">כל כפתור מעתיק את הטקסט ופותח את המקום. שם מדביקים ומפרסמים.</p>
        <ul className="rvp-places">{places.map((p) => (
          <li key={p.id}><a href={p.url} target="_blank" rel="noopener noreferrer" onClick={() => leave(p)}>
            <i className="rvp-mark" data-at={p.event === 'other' && /facebook\.com/.test(p.url) ? 'facebook' : p.event}><Mark place={p} /></i>
            <span>{p.label}</span>
            <small>{went.includes(p.id) ? 'נפתח' : text.trim() ? 'להעתיק ולפתוח' : 'לכתיבת ביקורת'}</small>
          </a></li>))}</ul>
        <p className="rvp-note" role="status">{note}</p>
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
