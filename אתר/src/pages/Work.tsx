import { usePageMeta } from '../lib/meta'
import { Picture } from '../components/Picture'
import { External } from '../components/Icons'
import { PROJECTS, WORK_SLOTS } from '../data/projects'

export default function Work() {
  usePageMeta('עבודות | רימוב – RIMOV Technologies', 'פרויקטים שבנינו: מלאכים בדרכים – אתר לארגון סיוע בדרכים, ותכלת הנדסה – אתר לחברת בדק בית והנדסה.')
  const projects = Object.values(PROJECTS)
  return (
    <>
      <section className="wk-hero" aria-labelledby="wk-title">
        <div className="wrap">
          <span className="eyebrow" data-rv="text">Work</span>
          <h1 className="wk-hero__title" id="wk-title" data-rv="title">עבודות</h1>
          <p className="lead" data-rv="text">{projects.length} פרויקטים אמיתיים שבנינו ונמצאים באוויר. לכל אחד מוצגים עמוד הבית, מבט נוסף ותצוגת נייד.</p>
        </div>
      </section>
      {projects.map((p, i) => {
        const shots = WORK_SLOTS.filter((s) => s.projectId === p.id)
        return (
          <section key={p.id} className="wk" aria-labelledby={`wk-${p.id}`}>
            <div className="wrap">
              <div className="wk__head">
                <span className="wk__n en">0{i + 1}</span>
                <div>
                  <h2 className="wk__name" id={`wk-${p.id}`} data-rv="title">{p.name}</h2>
                  <p className="wk__type" data-rv="text">{p.type}</p>
                </div>
                <a className="btn btn--sm" href={p.url} target="_blank" rel="noopener noreferrer">
                  <span className="btn__label">לצפייה באתר<span className="sr-only"> {p.name} (נפתח בכרטיסייה חדשה)</span></span>
                  <span className="btn__dot"><External /></span>
                </a>
              </div>
              <div className="wk__grid">
                <figure className="wk__main" data-rv="visual">
                  <Picture base={`/media/work/${shots[0].image}`} small sizes="(min-width: 1024px) 860px, 92vw" alt={`${p.name} – ${shots[0].viewLabel}`} width={1440} height={900} eager={i === 0} />
                  <figcaption>{shots[0].viewLabel}</figcaption>
                </figure>
                <div className="wk__side">
                  <p className="wk__summary" data-rv="text">{p.summary}</p>
                  <ul className="work__scope" data-rv="text">{p.scope.map((s) => <li key={s}>{s}</li>)}</ul>
                  <figure className="wk__phone" data-rv="visual"><Picture base={`/media/work/${p.mobile}`} alt={`${p.name} – תצוגת נייד`} width={390} height={844} /><figcaption>נייד</figcaption></figure>
                </div>
                {shots[1] && (
                  <figure className="wk__alt" data-rv="visual">
                    <Picture base={`/media/work/${shots[1].image}`} small sizes="(min-width: 1024px) 860px, 92vw" alt={`${p.name} – ${shots[1].viewLabel}`} width={1440} height={900} />
                    <figcaption>{shots[1].viewLabel}</figcaption>
                  </figure>
                )}
              </div>
            </div>
          </section>
        )
      })}
    </>
  )
}
