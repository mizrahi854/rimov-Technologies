import type { ReactNode } from 'react'
import { TLink } from '../../components/Transition'
import { ArrowLeft } from '../../components/Icons'

/**
 * One heading system for every new home section: English eyebrow, a Hebrew headline that pairs a light
 * phrase with a heavy one (the device the hero already uses), a short paragraph and an optional link.
 * Split layout on wide screens (headline right, text and link left), stacked on phones.
 */
export function SectionHead({ id, eyebrow, title, text, link, center = false, dark = false }: {
  id: string
  eyebrow: string
  title: ReactNode
  text?: ReactNode
  link?: { to: string; label: string }
  center?: boolean
  dark?: boolean
}) {
  return (
    <header className={`shd${center ? ' shd--center' : ''}${dark ? ' shd--dark' : ''}`}>
      <div className="shd__main">
        <p className="shd__eyebrow en" data-rv="text"><i aria-hidden="true" />{eyebrow}</p>
        <h2 className="shd__title" id={id} data-rv="title">{title}</h2>
      </div>
      {(text || link) && (
        <div className="shd__side" data-rv="text">
          {text && <p className="shd__text">{text}</p>}
          {link && <TLink to={link.to} className="shd__link">{link.label}<ArrowLeft /></TLink>}
        </div>
      )}
    </header>
  )
}
