import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom'
import { App, preloadRoute } from './App'
import { head, ORIGIN, type Head } from './lib/meta'
import { CONTENT } from './data/content'
import { CASE_STUDIES, slugOf } from './data/case-studies'
import { withHouse, type LiveProject } from './data/live-work'
import { COPY } from './data/live-copy'
import { SERVICE_LINK } from './data/content-links'
import { site } from './config/site'
import snapshot from './data/work-snapshot.json'

/** What scripts/seo-prerender.mjs needs: one page as HTML with its own title and robots, and the data behind the JSON-LD. */
export async function render(path: string): Promise<{ html: string; head: Head }> {
  await preloadRoute(path)
  head.current = null
  const html = renderToString(<StaticRouter location={path}><App /></StaticRouter>)
  if (!head.current) throw new Error(`${path}: the page did not call usePageMeta`)
  return { html, head: head.current }
}

const { faq: FAQ, services: SERVICES, steps: STEPS } = COPY
export { ORIGIN, CONTENT, CASE_STUDIES, FAQ, SERVICES, SERVICE_LINK, STEPS, site }
export const PROJECTS = withHouse(snapshot.projects as LiveProject[]).map((p) => ({ ...p, slug: slugOf(p) }))
