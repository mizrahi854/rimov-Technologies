import { Picture } from './Picture'
import { External } from './Icons'
import type { Project } from '../data/projects'

/** Real project presented with its own screenshots. Lifts 8px with a slight perspective shift on hover/focus. */
export function ProjectCard({ p, image, label }: { p: Project; image: string; label?: string }) {
  return (
    <a className="pcard" href={p.url} target="_blank" rel="noopener noreferrer" data-rv="visual">
      <div className="pcard__media">
        <Picture base={`/media/work/${image}`} small sizes="(min-width: 1024px) 620px, 92vw" alt={`צילום מסך של האתר ${p.name}`} width={1440} height={900} />
      </div>
      <div className="pcard__meta">
        <div>
          <h3 className="pcard__name">{p.name}</h3>
          <p className="pcard__type">{p.type}{label ? ` · ${label}` : ''}</p>
        </div>
        <span className="pcard__go">לצפייה באתר <External /><span className="sr-only"> (נפתח בכרטיסייה חדשה)</span></span>
      </div>
    </a>
  )
}
