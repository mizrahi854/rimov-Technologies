import type { ReactNode } from 'react'
import { Form } from '../../components/Icons'

/** The one card that travels: identical markup in the hero and in the CRM board, sized in em. */
export function EventCard({ icon, title, meta, when, tone = 'plain', className = '', children }: { icon: ReactNode; title: string; meta: ReactNode; when?: string; tone?: 'plain' | 'accent' | 'ink'; className?: string; children?: ReactNode }) {
  return (
    <span className={`hx-card ${className}`}>
      <span className={`hx-card__i hx-card__i--${tone}`}>{icon}</span>
      <span className="hx-card__t">
        <b>{title}</b>
        <small>{meta}</small>
      </span>
      {when && <em>{when}</em>}
      {children}
    </span>
  )
}

export const NewLeadCard = ({ className }: { className?: string }) => (
  <EventCard className={className} tone="accent" icon={<Form />} title="ליד חדש" meta="דנה לוי · טופס באתר" when="עכשיו" />
)
