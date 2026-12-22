import { lazy, useState, type ComponentType } from 'react'

export type PageComponent = ComponentType & { preload: () => Promise<unknown> }

/**
 * A code-split page that can also be loaded ahead of rendering. Once loaded it renders synchronously, so the build can
 * write it into the HTML and the browser can replace that HTML in one step, without an empty fallback in between.
 */
export function page(load: () => Promise<{ default: ComponentType }>): PageComponent {
  let ready: ComponentType | undefined
  const get = () => load().then((m) => { ready = m.default; return m })
  const Lazy = lazy(get)
  const Page = () => {
    const [C] = useState<ComponentType>(() => ready ?? Lazy) // fixed per mount: a later load must not remount the page
    return <C />
  }
  return Object.assign(Page, { preload: get })
}
