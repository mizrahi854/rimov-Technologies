import { useLayoutEffect, type RefObject } from 'react'
import { gsap } from './gsap'

/**
 * Scoped GSAP effect. Everything created inside `setup` (tweens, ScrollTriggers,
 * matchMedia branches) is reverted on unmount so route changes never leak triggers.
 */
export function useGsap(scope: RefObject<HTMLElement | null>, setup: (ctx: gsap.Context) => void | (() => void), deps: unknown[] = []) {
  useLayoutEffect(() => {
    if (!scope.current) return
    const ctx = gsap.context((self) => setup(self), scope.current)
    return () => ctx.revert()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
