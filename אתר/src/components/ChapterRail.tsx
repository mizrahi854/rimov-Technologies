import { useEffect, useState } from 'react'
import { scrollToHash } from './Transition'

const CHAPTERS = [
  { id: 'top', label: 'פתיחה' },
  { id: 'work', label: 'עבודות' },
  { id: 'services', label: 'שירותים' },
  { id: 'crm', label: 'מערכות' },
  { id: 'process', label: 'תהליך' },
  { id: 'about', label: 'אודות' },
  { id: 'contact', label: 'צור קשר' },
]

/** The small vertical bars from the approved hero, extended into a page-chapter rail (desktop only). */
export function ChapterRail() {
  const [active, setActive] = useState('top')
  useEffect(() => {
    const on = () => {
      const y = window.scrollY + window.innerHeight * 0.45
      let cur = 'top'
      for (const c of CHAPTERS.slice(1)) {
        const el = document.getElementById(c.id)
        if (!el) continue
        const top = el.dataset.scrollTop ? Number(el.dataset.scrollTop) : el.getBoundingClientRect().top + window.scrollY
        if (y >= top) cur = c.id
      }
      setActive(cur)
    }
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return (
    <nav className="rail" aria-label="פרקים בעמוד">
      {CHAPTERS.map((c) => (
        <button
          key={c.id}
          type="button"
          className={`rail__bar${active === c.id ? ' is-on' : ''}`}
          aria-label={c.label}
          aria-current={active === c.id ? 'true' : undefined}
          onClick={() => (c.id === 'top' ? window.scrollTo({ top: 0, behavior: 'smooth' }) : scrollToHash(`#${c.id}`))}
        >
          <span className="rail__tip">{c.label}</span>
        </button>
      ))}
    </nav>
  )
}
