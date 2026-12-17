import { useEffect, useId, useRef, type ReactNode } from 'react'
import { actions, useDemo, type Logo } from './data'

/* ───────── icons (24px grid, 1.8 stroke, Lucide-style geometry) ───────── */
const P: Record<string, ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h5v-6h4v6h5V9.5" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><circle cx="17" cy="9" r="2.8" /><path d="M16.5 14.6c2.7.2 4.4 2 5 5.4" /></>,
  file: <><path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z" /><path d="M14 3v5h5" /></>,
  fileText: <><path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z" /><path d="M14 3v5h5M9 13h6M9 17h6M9 9h2" /></>,
  check: <><rect x="3.5" y="3.5" width="17" height="17" rx="2.5" /><path d="m8.5 12 2.5 2.5 5-5" /></>,
  card: <><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19M6.5 15h4" /></>,
  team: <><circle cx="12" cy="7.5" r="3.2" /><path d="M5.5 20c.5-3.6 3.1-5.6 6.5-5.6s6 2 6.5 5.6" /><circle cx="5" cy="10" r="2.2" /><circle cx="19" cy="10" r="2.2" /><path d="M1.8 17.5c.3-1.8 1.4-3 3-3.3M22.2 17.5c-.3-1.8-1.4-3-3-3.3" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>,
  db: <><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v13c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8v-13M4.5 12c0 1.5 3.4 2.8 7.5 2.8s7.5-1.3 7.5-2.8" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></>,
  filter: <path d="M3.5 5h17l-6.5 7.8V19l-4 2v-8.2z" />,
  bell: <><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  more: <><circle cx="12" cy="5" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="12" cy="19" r="1.3" /></>,
  moreH: <><circle cx="5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="19" cy="12" r="1.3" /></>,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  arrowR: <path d="M5 12h14M13 6l6 6-6 6" />,
  arrowL: <path d="M19 12H5M11 6l-6 6 6 6" />,
  chevL: <path d="m14.5 6-6 6 6 6" />,
  chevR: <path d="m9.5 6 6 6-6 6" />,
  chevD: <path d="m6 9.5 6 6 6-6" />,
  chevUD: <path d="m8 9 4-4 4 4M8 15l4 4 4-4" />,
  plus: <path d="M12 5v14M5 12h14" />,
  phone: <path d="M8.2 3.5 5.5 4.2C4.6 4.5 4 5.4 4.1 6.4 4.8 13.6 10.4 19.2 17.6 19.9c1 .1 1.9-.5 2.2-1.4l.7-2.7-3.8-1.8-1.9 1.9a10.6 10.6 0 0 1-5-5l1.9-1.9z" />,
  mail: <><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="m3.5 7 8.5 6.5L20.5 7" /></>,
  mailSlash: <><path d="M3 9.5V17a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 17V7a1.5 1.5 0 0 0-1.5-1.5H8" /><path d="m3.5 7 8.5 6.5L20.5 7M3 3l18 18" /></>,
  msg: <><path d="M4 5.5h16v11H9l-5 4z" /><path d="M8.5 11h.01M12 11h.01M15.5 11h.01" /></>,
  cal: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M8 3v4M16 3v4M3.5 10h17M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" /></>,
  calSm: <><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M8 3v4M16 3v4M3.5 10h17" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  upload: <><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" /><path d="M4 14v4.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V14" /></>,
  download: <><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5" /><path d="M4 16v2.5A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5V16" /></>,
  userPlus: <><circle cx="10" cy="8" r="3.5" /><path d="M3.5 20c.6-3.6 3.2-5.5 6.5-5.5 1.6 0 3 .4 4.1 1.2M18 13v6M15 16h6" /></>,
  user: <><circle cx="12" cy="8" r="3.8" /><path d="M4.5 20.5c.7-4 3.6-6 7.5-6s6.8 2 7.5 6" /></>,
  layers: <><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
  send: <><path d="M21 3 10 14" /><path d="M21 3 14.5 21l-4.5-7-7-4.5z" /></>,
  pencil: <><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>,
  tag: <><path d="M3 12V4.5A1.5 1.5 0 0 1 4.5 3H12l9 9-9 9z" /><circle cx="8" cy="8" r="1.4" /></>,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  star: <path d="m12 3.5 2.6 5.3 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z" />,
  brief: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8.5 7V5.5A1.5 1.5 0 0 1 10 4h4a1.5 1.5 0 0 1 1.5 1.5V7" /></>,
  history: <><path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" /><path d="M3 4v4h4M12 8v4l3 2" /></>,
  bars: <><path d="M5 20V10M10 20V4M15 20v-7M20 20v-4" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  ok: <path d="m5 12.5 4.5 4.5L19 7.5" />,
}

export function Ico({ n, s = 22, className, stroke = 1.8 }: { n: keyof typeof P | string; s?: number; className?: string; stroke?: number }) {
  return (
    <svg className={className} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {P[n]}
    </svg>
  )
}

/* ───────── small pieces ───────── */
export function Avatar({ src, size = 32, alt = '', dot }: { src: string; size?: number; alt?: string; dot?: boolean }) {
  return (
    <span className="dm-av" style={{ width: size, height: size }}>
      <img src={src} alt={alt} width={size} height={size} loading="lazy" decoding="async" />
      {dot && <i className="dm-av__dot" />}
    </span>
  )
}

const LOGO_ICON: Record<string, ReactNode> = {
  leaf: <path d="M6 18c0-7 5-12 13-12 0 8-5 13-12 13M6 18l6-6" />,
  gear: <><circle cx="12" cy="12" r="3.2" /><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" /></>,
  wave: <path d="M3 9c3-2 6 2 9 0s6-2 9 0M3 14c3-2 6 2 9 0s6-2 9 0" />,
  people: <><circle cx="9" cy="9" r="2.6" /><circle cx="15.5" cy="9" r="2.6" /><path d="M4.5 18c.4-2.7 2.2-4.2 4.5-4.2s4.1 1.5 4.5 4.2M12 14.4c.9-.4 2-.6 3.5-.6 2.3 0 4.1 1.5 4.5 4.2" /></>,
  tree: <path d="M12 3v18M12 8l-4-3M12 8l4-3M12 13l-5-3.5M12 13l5-3.5M12 18l-6-4M12 18l6-4" />,
  bread: <><path d="M5 11a3 3 0 0 1 0-6h14a3 3 0 0 1 0 6v8H5z" /><path d="M9 11v8M15 11v8" /></>,
  building: <><rect x="5" y="3.5" width="14" height="17" rx="1.2" /><path d="M9 7.5h2M13 7.5h2M9 11h2M13 11h2M9 14.5h2M13 14.5h2M10.5 20.5v-3h3v3" /></>,
}
export function ClientLogo({ logo, size = 34 }: { logo: Logo; size?: number }) {
  return (
    <span className="dm-logo" style={{ width: size, height: size, background: logo.bg, color: logo.fg }} aria-hidden="true">
      {logo.kind === 'letter'
        ? <b className={logo.serif ? 'is-serif' : ''} style={{ fontSize: logo.serif ? size * 0.78 : logo.ch.length > 1 ? size * 0.36 : size * 0.46 }}>{logo.ch}</b>
        : <svg width={size * 0.58} height={size * 0.58} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{LOGO_ICON[logo.icon]}</svg>}
    </span>
  )
}

export function Pill({ tone, children, dot, className = '' }: { tone: string; children: ReactNode; dot?: boolean; className?: string }) {
  return <span className={`dm-pill dm-pill--${tone} ${className}`}>{dot && <i />}{children}</span>
}

export function Num({ tone, children }: { tone: 'red' | 'grey'; children: ReactNode }) {
  return <span className={`dm-num dm-num--${tone}`}>{children}</span>
}

export function Check({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label className="dm-chk">
      <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} />
      <span aria-hidden="true"><Ico n="ok" s={14} stroke={2.6} /></span>
    </label>
  )
}

/* native select, styled as the reference dropdown pills */
export function Select<T extends string>({ value, onChange, options, label, className = '', showLabel = false }: {
  value: T; onChange: (v: T) => void; options: { v: T; t: string }[]; label: string; className?: string; showLabel?: boolean
}) {
  const id = useId()
  return (
    <span className={`dm-select ${className}`}>
      {showLabel ? <label htmlFor={id} className="sr-only">{label}</label> : null}
      <select id={id} value={value} aria-label={showLabel ? undefined : label} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
      </select>
      <Ico n="chevD" s={16} />
    </span>
  )
}

/* ───────── dialog: focus trap, Esc, focus return ───────── */
export function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const id = useId()
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const el = ref.current!
    el.querySelector<HTMLElement>('input, select, textarea, button:not(.dm-dialog__x)')?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose() }
      if (e.key !== 'Tab') return
      const f = [...el.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]')].filter((n) => !n.hasAttribute('disabled'))
      if (!f.length) return
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus() }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus() }
    }
    el.addEventListener('keydown', onKey)
    return () => { el.removeEventListener('keydown', onKey); prev?.focus?.() }
  }, [onClose])
  return (
    <div className="dm-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={`dm-dialog${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref}>
        <div className="dm-dialog__h">
          <h2 id={id}>{title}</h2>
          <button type="button" className="dm-icobtn dm-dialog__x" onClick={onClose} aria-label="סגירה"><Ico n="x" s={18} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

/* ───────── toast: polite live region, auto-dismiss ───────── */
export function Toast() {
  const t = useDemo((s) => s.toast)
  useEffect(() => {
    if (!t) return
    const h = window.setTimeout(() => actions.clearToast(t.id), 3800)
    return () => window.clearTimeout(h)
  }, [t])
  return (
    <div className="dm-toast-wrap" aria-live="polite" role="status">
      {t && (
        <div className="dm-toast" key={t.id}>
          <span className="dm-toast__ico"><Ico n="ok" s={16} stroke={2.4} /></span>
          <span>{t.text}</span>
          <button type="button" onClick={() => actions.clearToast(t.id)} aria-label="סגירת ההודעה"><Ico n="x" s={14} /></button>
        </div>
      )}
    </div>
  )
}
