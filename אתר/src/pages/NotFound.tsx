import { useEffect } from 'react'
import { usePageMeta } from '../lib/meta'
import { PrimaryCta } from '../components/PageBits'

export default function NotFound() {
  usePageMeta('העמוד לא נמצא | RIMOV Technologies', 'העמוד שחיפשתם לא קיים.')
  useEffect(() => {
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.appendChild(m)
    return () => m.remove()
  }, [])
  return (
    <section className="nf">
      <div className="wrap">
        <p className="nf__code en" aria-hidden="true">404</p>
        <h1 className="h-1">העמוד הזה לא קיים.</h1>
        <p className="lead" style={{ margin: '16px 0 32px' }}>אולי הקישור השתנה. אפשר לחזור לעמוד הבית ולהמשיך משם.</p>
        <PrimaryCta to="/">לעמוד הבית</PrimaryCta>
      </div>
    </section>
  )
}
