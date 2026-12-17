import { useId, type ReactNode } from 'react'
import { TLink } from '../../components/Transition'
import { ArrowUpRight } from '../../components/Icons'

/** Two-line display title: light line + heavy line with the lime marker (Enigma's weight gap, RIMOV colour). */
export function SxTitle({ light, bold, as: Tag = 'h2', id, boldFirst, className = '' }: { light: ReactNode; bold: ReactNode; as?: 'h1' | 'h2'; id?: string; boldFirst?: boolean; className?: string }) {
  const l = <span className="sx-t__l" key="l">{light}</span>
  const b = <span className="sx-t__b" key="b"><span className="sx-mark">{bold}</span></span>
  return <Tag className={`sx-t ${className}`} id={id}>{boldFirst ? [b, l] : [l, b]}</Tag>
}

export function SxBtn({ to, children, tone = 'ink', size }: { to: string; children: ReactNode; tone?: 'ink' | 'light' | 'lime'; size?: 'sm' }) {
  const inner = (
    <>
      <span className="sx-btn__l">{children}</span>
      <span className="sx-btn__i" aria-hidden="true"><ArrowUpRight /></span>
    </>
  )
  const cls = `sx-btn sx-btn--${tone}${size ? ' sx-btn--sm' : ''}`
  if (/^https?:/.test(to)) return <a href={to} className={cls} target="_blank" rel="noopener noreferrer">{inner}</a>
  return <TLink to={to} className={cls}>{inner}</TLink>
}

export function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <TLink to={to} className="sx-tlink">
      <span>{children}</span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" /></svg>
    </TLink>
  )
}

export function DemoTag({ children = 'מערכת דמו' }: { children?: ReactNode }) {
  return <span className="sx-demo">{children}</span>
}

/** Thick brand arcs that run off the frame edge (Enigma HERO-CIRCLES, re-drawn in lime / silver). */
export function Arcs({ variant = 'hero' }: { variant?: 'hero' | 'band' | 'cta' }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className={`sx-arcs sx-arcs--${variant}`} viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff5500" />
          <stop offset=".55" stopColor="#CE4D15" />
          <stop offset="1" stopColor="#ff5500" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C9CBCC" />
          <stop offset="1" stopColor="#C9CBCC" stopOpacity="0" />
        </linearGradient>
      </defs>
      {variant === 'hero' && (
        <>
          <circle cx="1530" cy="-40" r="210" fill="none" stroke={`url(#${id}a)`} strokeWidth="58" />
          <circle cx="-60" cy="120" r="250" fill="none" stroke={`url(#${id}b)`} strokeWidth="44" />
          <circle cx="720" cy="1700" r="1240" fill="none" stroke="currentColor" strokeOpacity=".09" strokeWidth="1.2" />
          <circle cx="720" cy="1700" r="1060" fill="none" stroke="currentColor" strokeOpacity=".06" strokeWidth="1.2" />
        </>
      )}
      {variant === 'band' && (
        <>
          <circle cx="1490" cy="120" r="230" fill="none" stroke={`url(#${id}a)`} strokeWidth="60" />
          <circle cx="-40" cy="760" r="180" fill="none" stroke="#ff5500" strokeOpacity=".16" strokeWidth="40" />
        </>
      )}
      {variant === 'cta' && (
        <>
          <circle cx="160" cy="980" r="420" fill="none" stroke={`url(#${id}a)`} strokeWidth="70" />
          <circle cx="1380" cy="-80" r="260" fill="none" stroke="#ffffff" strokeOpacity=".08" strokeWidth="40" />
        </>
      )}
    </svg>
  )
}
