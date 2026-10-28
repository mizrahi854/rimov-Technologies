import type { ReactNode } from 'react'
import { TLink } from './Transition'
import { ArrowUpRight } from './Icons'

export function SectionHead({ eyebrow, title, lead, center, id }: { eyebrow: string; title: ReactNode; lead?: ReactNode; center?: boolean; id?: string }) {
  return (
    <div className={`shead${center ? ' shead--c' : ''}`}>
      <span className="eyebrow" data-rv="text">{eyebrow}</span>
      <h2 className="h-2" id={id} data-rv="title">{title}</h2>
      {lead && <p className="lead" data-rv="text">{lead}</p>}
    </div>
  )
}

export function PrimaryCta({ to = '#contact', children = 'בואו נדבר' }: { to?: string; children?: ReactNode }) {
  return (
    <TLink to={to} className="btn">
      <span className="btn__label">{children}</span>
      <span className="btn__dot"><ArrowUpRight /></span>
    </TLink>
  )
}

export function Steps({ items }: { items: { t: string; d: string }[] }) {
  return (
    <ol className="steps" data-rv-group>
      {items.map((s, i) => (
        <li key={s.t} className="steps__i" data-rv="item">
          <span className="steps__n en">0{i + 1}</span>
          <h3 className="steps__t">{s.t}</h3>
          <p className="steps__d">{s.d}</p>
        </li>
      ))}
    </ol>
  )
}
