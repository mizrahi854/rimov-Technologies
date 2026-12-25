/**
 * Before the build: saves the projects and texts published in the admin to src/data/work-snapshot.json, which the pages are
 * written from. If the admin can't be reached the committed copy is used, so a build never fails or loses a page over it.
 */
import { readFile, writeFile } from 'node:fs/promises'

const file = new URL('../src/data/work-snapshot.json', import.meta.url)
const API = 'https://rimov-technologies.com/app/api/site/work'
try {
  const r = await fetch(API, { signal: AbortSignal.timeout(10000) })
  const { projects, copy } = await r.json()
  if (!r.ok || !Array.isArray(projects) || !projects.length || projects.some((p) => !p.id || !p.name)) throw new Error(`bad answer (${r.status})`)
  if (copy?.reviews) delete copy.reviews.demo // the owner's made-up test reviews never go into the pages
  const next = JSON.stringify({ projects, ...(copy && { copy }) }, null, 1) + '\n'
  if (next !== await readFile(file, 'utf8').catch(() => '')) await writeFile(file, next)
  console.log(`work-snapshot: ${projects.length} projects from the admin`)
} catch (e) {
  await readFile(file) // must exist
  console.warn(`work-snapshot: admin not reached (${e.message}), using the committed copy`)
}
