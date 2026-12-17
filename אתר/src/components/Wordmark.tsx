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
