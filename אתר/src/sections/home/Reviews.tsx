import { useEffect, useState } from 'react'
import { scrollToHash } from '../../components/Transition'
import { site } from '../../config/site'
import { useCopy } from '../../data/live-copy'
import '../../styles/reviews.css'

/*
  Reviews, one to one after the owner's reference (Framify, "Testimonial section", dribbble.com/shots/27066444): the
  heading, a line in two tones and a button on one side, two columns of cards on the other, the second a little lower.
  Every card is a grey box holding a white sheet (rating at the top, the words at the bottom) with the writer under it.
  The owner picks the reviews in ניהול האתר → המלצות; with none picked they come from the business's Google profile
  (/api/reviews), as they were written. Words are never made up: with fewer than four, one card invites the next writer.
  Until there are any reviews, the site shows no section at all.
*/
type Review = { name: string; url: string; stars: number; text: string; when: string; photo?: string; google?: boolean }
type Data = { rating: number | null; total: number; reviews: Review[]; picked?: boolean }

const G = () => <svg viewBox="0 0 24 24" className="rw-g" aria-hidden="true"><path fill="#4285f4" d="M21.6 12.2c0-.7-.1-1.400-.2-2H12v3.900h5.400a4.600 4.600 0 0 1-2 3v2.500h3.200c1.900-1.700 3-4.300 3-7.400z" /><path fill="#34a853" d="M12 22c2.700 0 5-.9 6.600-2.400l-3.200-2.500c-.9.600-2 1-3.400 1a5.900 5.900 0 0 1-5.500-4.100H3.200v2.600A10 10 0 0 0 12 22z" /><path fill="#fbbc05" d="M6.500 14a6 6 0 0 1 0-3.900V7.500H3.200a10 10 0 0 0 0 9z" /><path fill="#ea4335" d="M12 5.900c1.500 0 2.800.5 3.900 1.500l2.800-2.800A10 10 0 0 0 3.200 7.500l3.300 2.600A5.900 5.900 0 0 1 12 5.900z" /></svg>
export function Reviews() {
  const [data, setData] = useState<Data | null>(null)
  useEffect(() => {
    let live = true
    fetch('/api/reviews').then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null)).then((d: Data | null) => {
      if (live && d?.reviews?.length) setData(d)
    }).catch(() => {})
    return () => { live = false }
  }, [])
  const { reviews } = useCopy()
  // the owner's choice comes first; the live rating of the profile wins over the one in the loaded file
  if (reviews.list.length) return <Wall data={{ rating: data?.rating ?? reviews.rating, total: data?.total || reviews.total, reviews: reviews.list, picked: true }} />
  return data ? <Wall data={data} /> : null
}

function Wall({ data }: { data: Data }) {
  const cards: (Review | null)[] = data.reviews.length < 4 ? [...data.reviews, null] : data.reviews
  return (
    <section className="rw" id="reviews" aria-labelledby="rw-t">
      <div className="wrap rw__grid">
        <div className="rw__side">
          <p className="rw__pill" data-rv="text">המלצות</p>
          <h2 className="rw__title" id="rw-t" data-rv="title">מה הלקוחות שלנו מספרים</h2>
          <p className="rw__lead" data-rv="text"><strong>הסיפורים של הלקוחות שלנו,</strong> {data.picked ? 'בדיוק במילים שלהם.' : 'ישר מהפרופיל שלנו ב-Google, בדיוק במילים שלהם.'}</p>
          <a className="rw__btn" data-rv="text" href="#contact" onClick={(e) => { e.preventDefault(); scrollToHash('#contact') }}>בואו נדבר</a>
          <div className="rw__foot" data-rv="text">
            {data.rating ? <p><span>הדירוג שלנו </span><strong>ב-Google:</strong></p> : null}
            <p className="rw__score">
              {data.rating ? <><G /><b>{data.rating.toFixed(1)}</b><i aria-hidden="true">★★★★★</i><span>{data.total === 1 ? 'ביקורת אחת' : `${data.total} ביקורות`}</span></> : null}
              <a href={site.googleReview} target="_blank" rel="noopener noreferrer">עבדתם איתנו? כתבו ביקורת</a>
            </p>
          </div>
        </div>
        <ul className={`rw__cards${cards.length === 1 ? ' rw__cards--one' : ''}`}>
          {cards.map((r, i) => (
            <li key={r ? `${r.name}${i}` : 'next'} data-rv="item" data-rv-delay={(i % 2) * 0.08}>
              {r ? (
                <figure className="rw-card">
                  <div className="rw-card__sheet">
                    <p className="rw-card__rate">{r.stars > 0 ? <><b>{r.stars.toFixed(1)}</b><i aria-hidden="true">★</i><span>דירוג</span></> : <span>המלצה מלקוח</span>}</p>
                    <blockquote>"{r.text}"</blockquote>
                  </div>
                  <figcaption>
                    {r.photo ? <img className="rw-face" src={r.photo} alt="" width={44} height={44} /> : <i className="rw-face" aria-hidden="true">{r.name.trim()[0]}</i>}
                    <span><strong>{r.name}</strong><small>{[r.google !== false ? 'Google' : '', r.when].filter(Boolean).join(' · ')}</small></span>
                  </figcaption>
                </figure>
              ) : (
                <a className="rw-card rw-card--next" href={site.googleReview} target="_blank" rel="noopener noreferrer">
                  <div className="rw-card__sheet">
                    <p className="rw-card__rate"><i aria-hidden="true">★</i><span>הכרטיס הבא</span></p>
                    <p className="rw-card__ask">עבדתם איתנו? המקום הזה מחכה למילים שלכם.</p>
                  </div>
                  <span className="rw-card__cta"><i className="rw-face" aria-hidden="true"><G /></i><span><strong>כתיבת ביקורת</strong><small>בפרופיל שלנו ב-Google</small></span></span>
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
