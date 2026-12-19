import { useEffect } from 'react'
import { usePageMeta } from '../lib/meta'
import { PrimaryCta } from '../components/PageBits'

/* Every page except the home page, privacy and accessibility is being rebuilt: one calm holding page. */
export default function UnderConstruction() {
  usePageMeta('האתר בבנייה | RIMOV Technologies', 'העמוד הזה בבנייה ויעלה בקרוב. עמוד הבית פתוח וזמין.')
  useEffect(() => {
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m)
    return () => m.remove()
  }, [])
  return (
    <section className="nf">
      <div className="wrap">
        <p className="nf__code en" aria-hidden="true">Soon</p>
        <h1 className="h-1">האתר בבנייה.</h1>
        <p className="lead" style={{ margin: '16px 0 32px' }}>העמוד הזה עדיין בבנייה ויעלה בקרוב. בינתיים אפשר לחזור לעמוד הבית ולראות את העבודות, השירותים והדמו של NEVO.</p>
        <PrimaryCta to="/">לעמוד הבית</PrimaryCta>
      </div>
    </section>
  )
}
