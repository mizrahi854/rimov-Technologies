import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ScrollTrigger } from '../../lib/gsap'
import { site } from '../../config/site'
import { useCopy } from '../../data/live-copy'
import { Hd, I, useScroll } from '../sys3/kit'
import '../../styles/reviews.css'

/*
  Reviews, after the owner's reference (Outcrowd, "Words of Appreciation"): an envelope rises, the first review slides out
  of it and straightens, the envelope sinks away and blank cards open at both sides. All of that follows the scroll; the
  arrows, a swipe or a click on a side card bring the next review. The owner picks the reviews in ניהול האתר → המלצות;
  with none picked they come from the business's Google profile (/api/reviews) and are shown as they were written. Until there are any, the public site shows no section at all;
  previews show marked samples of the design.
*/
type Review = { name: string; url: string; stars: number; text: string; when: string; photo?: string; google?: boolean }
type Data = { rating: number | null; total: number; reviews: Review[]; sample?: boolean; picked?: boolean; test?: boolean }

/** Made-up people and businesses, only for looking at the design: the production build drops them (see __STORY_TEMPLATES__). */
const SAMPLE: Data | null = __STORY_TEMPLATES__ ? {
  rating: 4.9, total: 27, sample: true,
  reviews: [
    ['נועה ארבל, סטודיו קו נקי', 5, 'לפני שבועיים', 'הגעתי אחרי שני אתרים שלא החזיקו שנה. פה התחילו בכלל בשאלות על העסק, לא על צבעים. אחרי שהאתר עלה לקוחות פשוט מגיעים לשיחה כשהם כבר מבינים מה אני עושה. הבדל של שמיים וארץ.'],
    ['איתי רוזן, רוזן מיזוג', 5, 'לפני חודש', 'היינו עם אקסל, פתקים ושלוש קבוצות וואטסאפ. היום כל קריאה נכנסת למערכת אחת ואני רואה בטלפון מי הטכנאי ומה הסטטוס. לקח לצוות יומיים להתרגל.'],
    ['מאיה לביא, לביא אירועים', 5, 'לפני חודש', 'עונים. זה אולי נשמע קטן, אבל מי שעבד עם ספקים יודע. ביקשתי תיקון בערב ובבוקר הוא כבר חיכה לי. והאתר? כולם שואלים מי בנה.'],
    ['דניאל שקד, שקד ושות׳', 4, 'לפני חודשיים', 'תהליך מסודר עם לוח זמנים ברור. האפיון לקח קצת יותר ממה שחשבתי, ובדיעבד זה מה שחסך לנו סיבובי תיקונים. ממליץ.'],
    ['שירה גל, מאפיית גרעין', 5, 'לפני 3 חודשים', 'ההזמנות לשישי היו סיוט של טלפונים. עכשיו הלקוחות מזמינים לבד, ואני מגיעה בבוקר לרשימה מוכנה.'],
    ['עומר דגן, דגן נגרות', 5, 'לפני 4 חודשים', 'לא מבין כלום במחשבים והסבירו לי הכול בגובה העיניים. יצא אתר שאני גאה לשלוח ללקוחות.'],
  ].map(([name, stars, when, text]) => ({ name, stars, when, text, url: '' }) as Review),
} : null
/** On the owner's own computer the samples stand without the notice, to judge the design as visitors will see it. */
const LOCAL = typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)

const G = () => <svg viewBox="0 0 24 24" className="rw-g" aria-hidden="true"><path fill="#4285f4" d="M21.6 12.2c0-.7-.1-1.400-.2-2H12v3.900h5.400a4.600 4.600 0 0 1-2 3v2.500h3.200c1.900-1.700 3-4.300 3-7.400z" /><path fill="#34a853" d="M12 22c2.700 0 5-.9 6.600-2.400l-3.200-2.500c-.9.600-2 1-3.400 1a5.900 5.900 0 0 1-5.500-4.100H3.200v2.600A10 10 0 0 0 12 22z" /><path fill="#fbbc05" d="M6.500 14a6 6 0 0 1 0-3.900V7.500H3.200a10 10 0 0 0 0 9z" /><path fill="#ea4335" d="M12 5.900c1.500 0 2.800.5 3.900 1.500l2.800-2.800A10 10 0 0 0 3.200 7.500l3.300 2.600A5.900 5.900 0 0 1 12 5.900z" /></svg>
const Stars = ({ n }: { n: number }) => <span className="rw-stars" role="img" aria-label={`${n} מתוך 5 כוכבים`}>{[1, 2, 3, 4, 5].map((k) => <svg key={k} viewBox="0 0 24 24" className={k <= n ? 'on' : ''}><path d="m12 3 2.700 5.800 6.300.800-4.600 4.300 1.200 6.200L12 17l-5.600 3.100 1.200-6.200L3 9.600l6.300-.800z" /></svg>)}</span>

export function Reviews() {
  const [data, setData] = useState<Data | null>(SAMPLE)
  useEffect(() => {
    let live = true
    fetch('/api/reviews').then((r) => (r.ok && r.headers.get('content-type')?.includes('json') ? r.json() : null)).then((d: Data | null) => {
      if (live && d?.reviews?.length) setData(d)
    }).catch(() => {})
    return () => { live = false }
  }, [])
  const { reviews } = useCopy()
  const [test, setTest] = useState(false)
  useEffect(() => {
    // whoever opened the test link sees the samples on the plain address too, in that browser only; ?reviews=off ends it
    const q = new URLSearchParams(location.search).get('reviews'), KEY = 'rimov-reviews-test'
    try {
      if (q === 'demo') localStorage.setItem(KEY, '1')
      if (q === 'off') localStorage.removeItem(KEY)
      setTest(localStorage.getItem(KEY) === '1')
    } catch { setTest(q === 'demo') }
  }, [])
  // the test link from ניהול האתר → המלצות: made-up reviews, always under a notice, never shown to ordinary visitors
  if (test && reviews.demo.length) return <Deck key={`t${reviews.demo.length}`} data={{ rating: null, total: 0, reviews: reviews.demo, sample: true, test: true }} />
  // the owner's choice comes first; the live rating of the profile wins over the one in the loaded file
  const live = data && !data.sample ? data : null
  if (reviews.list.length) return <Deck key={`p${reviews.list.length}`} data={{ rating: live?.rating ?? reviews.rating, total: live?.total || reviews.total, reviews: reviews.list, picked: true }} />
  return data ? <Deck key={data.sample ? 's' : 'g'} data={data} /> : null
}

function Deck({ data }: { data: Data }) {
  const root = useRef<HTMLElement>(null)
  const real = data.reviews.length
  // a few reviews still fill the whole fan: the same ones come round again, only the middle card is ever read
  const n = real >= 5 ? real : real * Math.ceil(5 / real)
  const [on, setOn] = useState(0)
  const from = useRef(0)
  useEffect(() => { ScrollTrigger.refresh() }, [])
  useScroll(root, (reel, $) => {
    const stage = $('.rw-stage')[0], drop = () => stage.offsetHeight
    const tl = reel($('.rw-track')[0], 'top 62%', 'bottom 102%', true)
    tl.fromTo($('.rw-env'), { y: () => drop() * 0.75 }, { y: 0, duration: 0.32 }, 0)
      .fromTo($('.rw-deck'), { y: () => drop() * 1.05, rotate: 9, scale: 0.94 }, { y: () => drop() * 0.3, rotate: 6, scale: 0.94, duration: 0.32 }, 0)
      .to($('.rw-deck'), { y: 0, rotate: 0, scale: 1, duration: 0.36, ease: 'power2.inOut' }, 0.34)
      .to($('.rw-env'), { y: () => drop() * 1.7, duration: 0.42, ease: 'power2.in' }, 0.42)
      .fromTo(stage, { '--in': 0 }, { '--in': 1, duration: 0.34 }, 0.52)
      .fromTo($('.rw-nav, .rw-more'), { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.2, stagger: 0.05 }, 0.78)
  })
  const turn = (d: number) => setOn((k) => (k + d + n) % n)
  return (
    <section className="rw" id="reviews" ref={root} aria-labelledby="rw-t">
      <div className="rw-track"><div className="rw-hold">
        <div className="wrap"><Hd id="rw-t" lines={['מה הלקוחות שלנו מספרים']} text={data.picked ? 'מבחר ביקורות מלקוחות, בדיוק כמו שנכתבו.' : 'הביקורות מגיעות ישר מהפרופיל שלנו ב-Google, בדיוק כמו שנכתבו.'} /></div>
        {data.sample && (data.test || !LOCAL) && <p className="rw-sample">תצוגת בדיקה · ביקורות לדוגמה</p>}
        <div className="rw-stage" onTouchStart={(e) => { from.current = e.touches[0].clientX }} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - from.current; if (Math.abs(dx) > 44) turn(dx > 0 ? 1 : -1) }}>
          <div className="rw-env rw-env--back" aria-hidden="true"><svg viewBox="0 0 620 420"><path d="M9 157 288 10q22-12 44 0l279 147v263H9z" fill="url(#rw-in)" /><defs><linearGradient id="rw-in" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ff8a3d" /><stop offset=".5" stopColor="#ff5414" /></linearGradient></defs></svg></div>
          <div className="rw-deck">
            {Array.from({ length: n }, (_, i) => {
              const r = data.reviews[i % real]
              let d = i - on
              if (d > n / 2) d -= n
              if (d < -n / 2) d += n
              return (
                <div key={i} className="rw-s" style={{ '--d': d, '--a': Math.abs(d) } as CSSProperties}>
                  <article className={`rw-c${d ? '' : ' is-on'}`} aria-hidden={d !== 0} inert={d !== 0}>
                    <div className="rw-c__in">
                      {r.photo ? <img className="rw-face" src={r.photo} alt="" width={64} height={64} /> : <i className="rw-face" aria-hidden="true">{r.name.trim()[0]}</i>}
                      <h3>{r.name}</h3>
                      <small>{r.google !== false && <G />}{r.when}</small>
                      {r.stars > 0 && <p className="rw-rate"><Stars n={r.stars} /><b aria-hidden="true">{r.stars.toFixed(1)}</b></p>}
                      <blockquote data-lenis-prevent={r.text.length > 170 ? '' : undefined}>{r.text}</blockquote>
                      {r.url && <a href={r.url} target="_blank" rel="noopener noreferrer">לביקורת המלאה<I n="arrow" s={1.8} /></a>}
                    </div>
                  </article>
                  {d !== 0 && Math.abs(d) < 2 && <button type="button" className="rw-hit" tabIndex={-1} aria-hidden="true" onClick={() => setOn(i)} />}
                </div>
              )
            })}
          </div>
          <div className="rw-env rw-env--front" aria-hidden="true"><svg viewBox="0 0 620 420">
            <defs><linearGradient id="rw-pa" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#eeeef1" /><stop offset=".12" stopColor="#fff" /><stop offset=".88" stopColor="#fff" /><stop offset="1" stopColor="#eeeef1" /></linearGradient><linearGradient id="rw-pb" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#fff" /><stop offset="1" stopColor="#f6f6f8" /></linearGradient></defs>
            <path d="M4 156 262 330h96L616 156v264H4z" fill="url(#rw-pa)" />
            <path d="M120 420 284 316q26-17 52 0l164 104z" fill="url(#rw-pb)" stroke="#e9e9ee" />
          </svg></div>
        </div>
        {n > 1 && real > 1 && <div className="rw-nav">
          <button type="button" onClick={() => turn(-1)} aria-label="הביקורת הקודמת"><I n="arrow" s={1.8} /></button>
          <span className="sr-only" aria-live="polite">{`ביקורת ${(on % real) + 1} מתוך ${real}`}</span>
          <button type="button" onClick={() => turn(1)} aria-label="הביקורת הבאה"><I n="arrow" s={1.8} /></button>
        </div>}
        <p className="rw-more">{data.rating ? <span><b>{data.rating.toFixed(1)}</b> מתוך {data.total} ביקורות ב-Google</span> : null}<a href={site.googleReview} target="_blank" rel="noopener noreferrer"><G />עבדתם איתנו? כתבו ביקורת</a></p>
      </div></div>
    </section>
  )
}
