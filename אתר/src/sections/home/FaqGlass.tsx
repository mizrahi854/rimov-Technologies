import { useId, useState, type ReactNode } from 'react'
import { Plus } from '../../components/Icons'
import { FAQ } from '../../data/home'

/*
  FAQ in the Atlas manner: numbered rows divided by hairlines; the open row becomes a pane of light glass.
  The answer height animates with grid-template-rows (no measuring), and the content stays in the DOM.
*/
export function FaqGlass({ items = FAQ, title = <>שאלות <strong>שכדאי לשאול.</strong></> }: { items?: { q: string; a: string }[]; title?: ReactNode }) {
  const [open, setOpen] = useState<number | null>(0)
  const uid = useId()
  return (
    <section className="h2s fq2" id="faq" aria-labelledby={`${uid}-t`} data-noflow>
      <div className="wrap fq2__grid">
        <div className="fq2__side">
          <p className="shd__eyebrow en" data-rv="text"><i aria-hidden="true" />FAQ</p>
          <h2 className="shd__title" id={`${uid}-t`} data-rv="title">{title}</h2>
          <p className="fq2__lead" data-rv="text">לא מצאתם כאן תשובה? כתבו לנו בטופס שבתחתית העמוד ונחזור אליכם.</p>
        </div>
        <ol className="fq2__list">
          {items.map((f, i) => {
            const isOpen = open === i
            return (
              <li key={f.q} className={`fq2__item${isOpen ? ' is-open' : ''}`} data-rv="item">
                <h3>
                  <button type="button" className="fq2__q" aria-expanded={isOpen} aria-controls={`${uid}-a${i}`} id={`${uid}-q${i}`} onClick={() => setOpen(isOpen ? null : i)}>
                    <span className="fq2__n en">{String(i + 1).padStart(2, '0')}</span>
                    <span className="fq2__qt">{f.q}</span>
                    <span className="fq2__ic" aria-hidden="true"><Plus /></span>
                  </button>
                </h3>
                <div className="fq2__a" id={`${uid}-a${i}`} role="region" aria-labelledby={`${uid}-q${i}`} inert={!isOpen}>
                  <div><p>{f.a}</p></div>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
