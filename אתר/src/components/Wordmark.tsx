import { LOCKUP_PATHS, LOCKUP_VIEWBOX } from '../assets/lockup'
import { WORDMARK_PATH, WORDMARK_VIEWBOX } from '../assets/wordmark'

type Props = { className?: string; title?: string | null }

/** Official RIMOV wordmark (vector trace of the supplied logo). Inherits currentColor. */
export function Wordmark({ className, title = 'RIMOV' }: Props) {
  return (
    <svg
      className={className}
      viewBox={WORDMARK_VIEWBOX}
      role={title ? 'img' : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path fill="currentColor" fillRule="evenodd" d={WORDMARK_PATH} />
    </svg>
  )
}

/** The full official main logo: wordmark, TECHNOLOGIES and the Software • AI • Computing line, traced from the supplied file. */
export function Lockup({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox={LOCKUP_VIEWBOX} aria-hidden="true" focusable="false">
      {LOCKUP_PATHS.map((d, i) => <path key={i} fill="currentColor" fillRule="evenodd" d={d} />)}
    </svg>
  )
}
