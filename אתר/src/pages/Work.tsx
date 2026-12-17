import { usePageMeta } from '../lib/meta'
import { Picture } from '../components/Picture'
import { External } from '../components/Icons'
import { useLiveProjects, workPage } from '../data/live-work'

export default function Work() {
  usePageMeta('עבודות | רימוב – RIMOV Technologies', 'פרויקטים שבנינו: מלאכים בדרכים – אתר לארגון סיוע בדרכים, ותכלת הנדסה – אתר לחברת בדק בית והנדסה.')
  const projects = workPage(useLiveProjects())
  return (
    <>
      <section className="wk-hero" aria-labelledby="wk-title">
        <div className="wrap">
          <span className="eyebrow" data-rv="text">Work</span>
          <h1 className="wk-hero__title" id="wk-title" data-rv="title">עבודות</h1>
          <p className="lead" data-rv="text">{projects.length} פרויקטים אמיתיים שבנינו ונמצאים באוויר.</p>
        </div>
      </section>
      {projects.map((p, i) => {
        const L = p.local
        const main = L ? null : p.images[0]
        return (
          <section key={p.id} className="wk" aria-labelledby={`wk-${p.id}`}>
            <div className="wrap">
              <div className="wk__head">
                <span className="wk__n en">{String(i + 1).padStart(2, '0')}</span>
                <div>
                  <h2 className="wk__name" id={`wk-${p.id}`}>{p.name}</h2>
                  {p.type && <p className="wk__type">{p.type}</p>}
                </div>
                {p.url && (
                  <a className="btn btn--sm" href={p.url} target="_blank" rel="noopener noreferrer">
                    <span className="btn__label">לצפייה באתר<span className="sr-only"> {p.name} (נפתח בכרטיסייה חדשה)</span></span>
                    <span className="btn__dot"><External /></span>
                  </a>
                )}
              </div>
              <div className="wk__grid">
                {L ? (
                  <figure className="wk__main">
                    <Picture base={`/media/work/${L.main.image}`} small sizes="(min-width: 1024px) 860px, 92vw" alt={`${p.name} – ${L.main.viewLabel}`} width={1440} height={900} eager={i === 0} />
                    <figcaption>{L.main.viewLabel}</figcaption>
                  </figure>
                ) : main ? (
                  <figure className="wk__main"><img src={main} alt={`${p.name} – הדמיה`} loading={i === 0 ? 'eager' : 'lazy'} decoding="async" style={{ width: '100%', height: 'auto', display: 'block' }} /></figure>
                ) : null}
                <div className="wk__side">
                  {p.summary && <p className="wk__summary">{p.summary}</p>}
                  {p.scope.length > 0 && <ul className="work__scope">{p.scope.map((s) => <li key={s}>{s}</li>)}</ul>}
                  {L && <figure className="wk__phone"><Picture base={`/media/work/${L.mobile}`} alt={`${p.name} – תצוגת נייד`} width={390} height={844} /><figcaption>נייד</figcaption></figure>}
                </div>
                {L?.alt ? (
                  <figure className="wk__alt">
                    <Picture base={`/media/work/${L.alt.image}`} small sizes="(min-width: 1024px) 860px, 92vw" alt={`${p.name} – ${L.alt.viewLabel}`} width={1440} height={900} />
                    <figcaption>{L.alt.viewLabel}</figcaption>
                  </figure>
                ) : !L && p.images[1] ? (
                  <figure className="wk__alt"><img src={p.images[1]} alt={`${p.name} – הדמיה נוספת`} loading="lazy" decoding="async" style={{ width: '100%', height: 'auto', display: 'block' }} /></figure>
                ) : null}
              </div>
            </div>
          </section>
        )
      })}
    </>
  )
}
