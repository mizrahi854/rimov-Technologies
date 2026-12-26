import { isTouch } from './film'

/*
  How a block arrives, after atlasuiuxdesign.com: it rises 40px and comes into focus. No shapes between sections.
  Played once by time, not tied to the scroll. The blur is for a mouse only: Safari repaints it on every frame.
*/
const soft = !isTouch()

export const rise = {
  from: { opacity: 0, y: 40, ...(soft && { filter: 'blur(6px)' }) },
  to: { opacity: 1, y: 0, duration: 0.9, ease: 'power2.out', ...(soft && { filter: 'blur(0px)' }), clearProps: soft ? 'filter' : '' },
}
