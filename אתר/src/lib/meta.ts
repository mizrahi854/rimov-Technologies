import { useEffect } from 'react'

export const ORIGIN = 'https://rimov-technologies.com'

export type Head = { title: string; description: string; noindex: boolean }
/** Filled while a page is rendered to HTML at build time (entry-server.tsx): the same words end up in the file and in the browser. */
export const head: { current: Head | null } = { current: null }

function setMeta(attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = value
}

/**
 * Title, description, robots, canonical and share tags of the current page.
 * `noindex`: under construction, not found. It is one tag that is rewritten on every page change, never a second one.
 */
export function usePageMeta(title: string, description: string, { noindex = false }: { noindex?: boolean } = {}) {
  if (import.meta.env.SSR) head.current = { title, description, noindex }
  useEffect(() => {
    document.title = title
    setMeta('name', 'description', description)
    setMeta('name', 'robots', noindex ? 'noindex' : 'index, follow, max-image-preview:large')
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    // canonical + og:url follow the current route (no query/hash)
    const url = `${ORIGIN}${location.pathname === '/' ? '/' : location.pathname.replace(/\/$/, '')}`
    let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link) }
    link.href = url
    setMeta('property', 'og:url', url)
  }, [title, description, noindex])
}
