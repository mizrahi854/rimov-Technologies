import { TLink } from './Transition'
import type { ContentPage as Page } from '../data/content'

const words = (p: Page) => JSON.stringify([p.lead, p.sections, p.faq]).split(/\s+/).length
export const minutes = (p: Page) => Math.max(2, Math.round(words(p) / 200))

export function Crumbs({ trail, name }: { trail?: { to: string; label: string }; name: string }) {
  return (
    <nav className="pg-crumb" aria-label="מיקום באתר">
      <TLink to="/">דף הבית</TLink><i aria-hidden="true">/</i>
      {trail && <><TLink to={trail.to}>{trail.label}</TLink><i aria-hidden="true">/</i></>}
      <span aria-current="page">{name}</span>
    </nav>
  )
}
