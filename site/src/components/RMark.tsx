/**
 * The standalone R of the RIMOV logo (brand board, items 03–06): open counter, flat top bar,
 * diagonal leg. Redrawn as a clean vector from the proportions of the official wordmark trace.
 */
export const R_PATH = 'M0 0H196C236 0 260 22 260 54C260 82 242 101 214 107L262 173H206L158 109H47V173H0V69H194C205 69 212 63 212 54.5C212 46 205 40 194 40H0Z'

export function RMark({ className, title = null }: { className?: string; title?: string | null }) {
  return (
    <svg className={className} viewBox="0 0 262 173" role={title ? 'img' : undefined} aria-label={title ?? undefined} aria-hidden={title ? undefined : true} focusable="false">
      <path fill="currentColor" d={R_PATH} />
    </svg>
  )
}
