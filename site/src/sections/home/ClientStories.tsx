import { useEffect, useRef, useState } from 'react'
import { RMark } from '../../components/RMark'
import { Close } from '../../components/Icons'
import { SectionHead } from './SectionHead'
import { STORIES, type Story } from '../../data/client-stories'

/*
  Client stories: three rows of 9:16 posts on the outside of a slow drum, seen from the front.
  Middle cards face you, the ones toward the edges turn away and fade into white. Rows turn in alternating
  directions; hovering a row slows the whole gallery; a card opens full size. Each row is a full 360° ring,
  so the loop never jumps. Off screen the rings stop; with reduced motion they stand still.
*/

const VARIANTS = ['ink', 'paper', 'smoke', 'accent', 'paper-2', 'ink-2'] as const
const TEMPLATE_COUNT = 24

type Card = { kind: 'story'; story: Story } | { kind: 'template'; n: number }

function cardsFor(row: number, per: number): Card[] {
  if (STORIES.length) return Array.from({ length: per }, (_, i) => ({ kind: 'story', story: STORIES[(i + row * 5) % STORIES.length] }))
  return Array.from({ length: per }, (_, i) => ({ kind: 'template', n: (i * 7 + row * 11) % TEMPLATE_COUNT }))
}

/** A branded 9:16 template with slots for a headline and a testimonial screenshot. Clearly marked as a template. */
function Template({ n }: { n: number }) {
  const v = VARIANTS[n % VARIANTS.length]
  const shape = n % 4
  return (
    <span className={`cst cst--${v} cst--s${shape}`}>
      <span className="cst__top"><RMark /><span className="en">RIMOV</span></span>
      <span className="cst__head"><i /><i /></span>
      <span className="cst__shot">
        <span className="cst__bubble cst__bubble--in"><i /><i /></span>
        <span className="cst__bubble cst__bubble--out"><i /></span>
        <span className="cst__bubble cst__bubble--in"><i /><i /><i /></span>
        <span className="cst__slot">צילום מסך של המלצה</span>
      </span>
      <span className="cst__tag">תבנית</span>
    </span>
  )
}

function CardFace({ c }: { c: Card }) {
  if (c.kind === 'template') return <Template n={c.n} />
  return (
    <span className="cst cst--photo">
      <img src={c.story.src} alt="" loading="lazy" decoding="async" />
      {c.story.title && <span className="cst__title">{c.story.title}</span>}
    </span>
  )
}

export function ClientStories() {
  const show = STORIES.length > 0 || __STORY_TEMPLATES__
  const root = useRef<HTMLElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState<Card | null>(null)
  const [per, setPer] = useState(36)

  useEffect(() => {
    const fit = () => setPer(innerWidth < 700 ? 22 : 36)
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])

  useEffect(() => {
    const el = root.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => el.classList.toggle('is-live', e.isIntersecting), { rootMargin: '10% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [show])

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  if (!show) return null
  const templates = STORIES.length === 0

  return (
    <section className="h2s cs3" id="stories" ref={root} aria-labelledby="cs3-title" data-noflow>
      <div className="wrap">
        <SectionHead id="cs3-title" center eyebrow="Client stories" title={<>העבודה שלנו, <strong>דרך העיניים של הלקוחות.</strong></>} />
        {templates && <p className="cs3__flag"><i aria-hidden="true" />תבניות להמחשה בלבד. כאן יוצגו צילומי מסך של המלצות אמיתיות מלקוחות.</p>}
      </div>
      <div className="cs3__drum" style={{ ['--per' as string]: per }}>
        {[0, 1, 2].map((row) => (
          <div key={row} className={`cs3__row cs3__row--${row}`}>
            <ul className="cs3__ring">
              {cardsFor(row, per).map((c, i) => (
                <li key={i} className="cs3__cell" style={{ ['--i' as string]: i }}>
                  <button type="button" className="cs3__card" onClick={() => setOpen(c)} tabIndex={i < 4 ? 0 : -1} aria-label={c.kind === 'story' ? `פתיחת ההמלצה: ${c.story.alt}` : 'פתיחת תבנית המלצה בגודל מלא'}>
                    <CardFace c={c} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <dialog className="cs3__dialog" ref={dialog} onClose={() => setOpen(null)} onClick={(e) => { if (e.target === dialog.current) setOpen(null) }} aria-label="תצוגה מלאה">
        {open && (
          <div className="cs3__big">
            <CardFace c={open} />
            {open.kind === 'template' && <p className="cs3__big-note">תבנית ממותגת. במקום הזה ייכנס צילום מסך של המלצה אמיתית ומאושרת.</p>}
            {open.kind === 'story' && <p className="sr-only">{open.story.alt}</p>}
          </div>
        )}
        <button type="button" className="cs3__close" onClick={() => setOpen(null)}><Close /><span className="sr-only">סגירה</span></button>
      </dialog>
    </section>
  )
}
