import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

/*
  Floating accessibility panel (client package standard 10). Every option changes the site for real,
  shows its state (aria-pressed) and is stored in localStorage only. No external provider.
  Modal: focus trap, Esc closes, focus returns to the opener.
*/
type Prefs = { text: 0 | 1 | 2 | 3; contrast: boolean; links: boolean; calm: boolean }
const KEY = 'rimov_a11y'
const DEFAULT: Prefs = { text: 0, contrast: false, links: false, calm: false }

const read = (): Prefs => {
  try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { return DEFAULT }
}
function apply(p: Prefs) {
  const c = document.documentElement.classList
  c.toggle('a11y-contrast', p.contrast)
  c.toggle('a11y-links', p.links)
  c.toggle('a11y-calm', p.calm)
  ;[1, 2, 3].forEach((n) => c.toggle(`a11y-text-${n}`, p.text === n))
  if (p.calm) (window as unknown as { lenis?: { destroy: () => void } }).lenis?.destroy() // native scroll, no smoothing
}

export function A11yFab() {
  const [open, setOpen] = useState(false)
  const [p, setP] = useState<Prefs>(DEFAULT)
  const btn = useRef<HTMLButtonElement>(null)
  const dlg = useRef<HTMLDivElement>(null)

  useEffect(() => { const v = read(); setP(v); apply(v) }, [])
  const update = useCallback((n: Prefs) => {
    setP(n); apply(n)
    try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* private mode */ }
  }, [])
  const close = useCallback(() => { setOpen(false); btn.current?.focus() }, [])

  useEffect(() => {
    if (!open) return
    const root = dlg.current!
    const items = () => [...root.querySelectorAll<HTMLElement>('button, a[href]')].filter((e) => !e.hasAttribute('disabled'))
    items()[0]?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); return }
      if (e.key !== 'Tab') return
      const f = items(), first = f[0], last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, close])

  const tog = (k: 'contrast' | 'links' | 'calm', label: string) => (
    <button type="button" className="a11y-opt" aria-pressed={p[k]} onClick={() => update({ ...p, [k]: !p[k] })}>
      <span>{label}</span><b aria-hidden="true">{p[k] ? 'פעיל' : 'כבוי'}</b>
    </button>
  )

  return (
    <>
      <button ref={btn} type="button" className="a11y-fab" aria-label="אפשרויות נגישות" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="4.5" r="1.8" /><path d="M5 8.5l7 1.5 7-1.5M12 10v4.5M8.5 20l3.5-5.5 3.5 5.5" />
        </svg>
      </button>
      {open && (
        <div className="a11y-back" onClick={close}>
          <div ref={dlg} className="a11y-panel" role="dialog" aria-modal="true" aria-labelledby="a11y-t" dir="rtl" onClick={(e) => e.stopPropagation()}>
            <h2 id="a11y-t">אפשרויות נגישות</h2>
            <div className="a11y-row" role="group" aria-label="גודל טקסט">
              <span>גודל טקסט</span>
              <div>
                <button type="button" aria-label="הקטנת טקסט" disabled={p.text === 0} onClick={() => update({ ...p, text: Math.max(0, p.text - 1) as Prefs['text'] })}>א−</button>
                <output aria-live="polite">{['רגיל', '+1', '+2', '+3'][p.text]}</output>
                <button type="button" aria-label="הגדלת טקסט" disabled={p.text === 3} onClick={() => update({ ...p, text: Math.min(3, p.text + 1) as Prefs['text'] })}>א+</button>
              </div>
            </div>
            {tog('contrast', 'ניגודיות גבוהה')}
            {tog('links', 'הדגשת קישורים')}
            {tog('calm', 'הפחתת תנועה')}
            <div className="a11y-foot">
              <button type="button" className="a11y-reset" onClick={() => update(DEFAULT)}>איפוס</button>
              <Link to="/accessibility" onClick={() => setOpen(false)}>הצהרת נגישות</Link>
              <button type="button" className="a11y-reset" onClick={close}>סגירה</button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
