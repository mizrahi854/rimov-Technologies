import { TLink } from './Transition'
import type { ContentPage as Page, Photo } from '../data/content'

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

/** A photograph in a fixed 3:2 (or wider) frame. */
export const Pic = ({ p, sizes, eager }: { p: Photo; sizes: string; eager?: boolean }) => (
  <span className="pg-pic"><img src={`${p.src}.webp`} srcSet={`${p.src}-sm.webp 900w, ${p.src}.webp 1920w`} sizes={sizes} width={1920} height={1280} alt={p.alt} loading={eager ? undefined : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" /></span>
)
