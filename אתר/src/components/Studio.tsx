import type { ReactNode } from 'react'
import { TLink } from './Transition'
import '@fontsource-variable/rubik/wght.css'
import '../styles/studio.css'

/* Shared pieces of the silver pages (systems, project pages): raised label, glossy buttons and the light arcs. */

export const Chip = ({ children, icon }: { children: ReactNode; icon?: ReactNode }) => <p className="st-chip" data-rv="text">{icon}{children}</p>

export function StudioBtn({ to, href, tone = 'dark', children, icon }: { to?: string; href?: string; tone?: 'dark' | 'light'; children: ReactNode; icon?: ReactNode }) {
  const cls = `st-btn st-btn--${tone}`
  if (href) return <a className={cls} href={href} target="_blank" rel="noopener noreferrer">{children}<span className="sr-only"> (נפתח בלשונית חדשה)</span>{icon}</a>
  return <TLink className={cls} to={to!}>{children}{icon}</TLink>
}

/** Two soft curves of light: cold steel on the left, orange running into black on the right. Decoration only. */
export function Arcs() {
  return (
    <div className="st-arcs" aria-hidden="true">
      <svg className="st-arcs__l" viewBox="0 0 600 900" preserveAspectRatio="none"><path d="M520 -60C180 120 40 420 60 960" /><path d="M560 -60C230 130 90 430 110 960" /></svg>
      <svg className="st-arcs__r" viewBox="0 0 600 900" preserveAspectRatio="none">
        <path className="a1" d="M120 -80C330 60 470 300 480 560" />
        <path className="a2" d="M330 120C470 290 520 520 480 900" />
        <path className="a3" d="M400 250C520 450 540 660 470 960" />
        <path className="a4" d="M150 -80C380 80 500 330 480 900" />
      </svg>
    </div>
  )
}
