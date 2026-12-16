import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'

/*
  A Liquid Glass folder (shared by Selected Work and About).
  Layers, back to front: plate → folder back → soft contact shadow → three sheets → frosted front → light + outline + content.
  The front is one SVG silhouette (rounded body, raised tab with a soft S-curve) used three times:
  as the CSS mask that clips the frosted glass, as the hairline outline, and as the specular edge.
*/

/** Folder front in a 720×440 box. The tab is raised on the right, the reading side in Hebrew. */
export const FOLDER_FRONT = 'M0,108 C0,84 20,64 44,64 L262,64 C294,64 308,52 324,32 C340,12 354,0 386,0 L676,0 C700,0 720,20 720,44 L720,396 C720,420 700,440 676,440 L44,440 C20,440 0,420 0,396 Z'
/** The folder back: same footprint, its own taller tab on the left so the two tabs don't line up. */
export const FOLDER_BACK = 'M0,44 C0,20 20,0 44,0 L250,0 C282,0 296,14 312,34 C326,52 340,62 372,62 L676,62 C700,62 720,82 720,106 L720,396 C720,420 700,440 676,440 L44,440 C20,440 0,420 0,396 Z'

const svgMask = (d: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 720 440' preserveAspectRatio='none'><path d='${d}'/></svg>`)}")`
export const FRONT_MASK = svgMask(FOLDER_FRONT)
export const BACK_MASK = svgMask(FOLDER_BACK)

export function FolderOutline({ className = 'gf-outline' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 720 440" preserveAspectRatio="none" aria-hidden="true">
      <path d={FOLDER_FRONT} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Lets the glass light follow the pointer (fine pointers only), and opens the folder on touch when it reaches mid-screen. */
export function useGlassLight<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches
    if (fine) {
      let raf = 0
      const move = (e: PointerEvent) => {
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(() => {
          const r = el.getBoundingClientRect()
          el.style.setProperty('--mx', `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`)
          el.style.setProperty('--my', `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`)
        })
      }
      el.addEventListener('pointermove', move, { passive: true })
      return () => { el.removeEventListener('pointermove', move); cancelAnimationFrame(raf) }
    }
    // touch: the folder opens while it sits in the middle band of the screen
    const io = new IntersectionObserver(([e]) => el.classList.toggle('is-open', e.isIntersecting), { rootMargin: '-38% 0px -38% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}

type Sheet = { src?: string; alt?: string; node?: ReactNode }

export function GlassFolder({ sheets, tint, children, className = '', style }: { sheets: [Sheet, Sheet, Sheet]; tint?: string; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`gf ${className}`} style={{ ['--tint' as string]: tint, ...style }}>
      <span className="gf-back" style={{ maskImage: BACK_MASK, WebkitMaskImage: BACK_MASK }} aria-hidden="true" />
      <span className="gf-shadow" aria-hidden="true" />
      <div className="gf-sheets" aria-hidden="true">
        {sheets.map((s, i) => (
          <span key={i} className={`gf-sheet gf-sheet--${['l', 'r', 'c'][i]}`}>
            {s.src ? <img src={s.src} alt="" loading="lazy" decoding="async" /> : s.node}
          </span>
        ))}
      </div>
      <div className="gf-front">
        <span className="gf-glass" style={{ maskImage: FRONT_MASK, WebkitMaskImage: FRONT_MASK }} aria-hidden="true" />
        <span className="gf-light" style={{ maskImage: FRONT_MASK, WebkitMaskImage: FRONT_MASK }} aria-hidden="true" />
        <FolderOutline />
        <div className="gf-body">{children}</div>
      </div>
    </div>
  )
}
