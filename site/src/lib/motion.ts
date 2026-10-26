import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
gsap.defaults({ ease: "power3.out", duration: 0.7 });

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** shared breakpoints for gsap.matchMedia */
export const MQ = {
  desktop: "(min-width: 900px) and (prefers-reduced-motion: no-preference)",
  mobile: "(max-width: 899px) and (prefers-reduced-motion: no-preference)",
  motion: "(prefers-reduced-motion: no-preference)",
  reduced: "(prefers-reduced-motion: reduce)",
};

export { gsap, ScrollTrigger };

if (import.meta.env.DEV) (window as unknown as { gsap: typeof gsap }).gsap = gsap;

/**
 * Snap a pinned timeline to its labels in the direction of travel, so a short
 * scroll always moves to the next step and never springs back.
 */
export function snapToLabelsDirectional(tl: gsap.core.Timeline) {
  return (value: number, self?: ScrollTrigger) => {
    const points = Object.values(tl.labels)
      .map((t) => t / tl.duration())
      .sort((a, b) => a - b);
    const dir = self?.direction ?? 1;
    const eps = 0.004;
    // already resting on a step (e.g. restored scroll position): stay there
    const here = points.find((p) => Math.abs(p - value) < eps);
    if (here !== undefined) return here;
    if (dir > 0) return points.find((p) => p > value + eps) ?? 1;
    return [...points].reverse().find((p) => p < value + eps) ?? 0;
  };
}
