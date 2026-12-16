/**
 * The standalone R of the RIMOV logo, exactly as on the brand board (items 01, 03–06): a top bar that starts in a
 * 45° cut, a round bowl, a 45° leg, and the separate triangle under the bar on the left.
 * Traced from the board's app icon and rebuilt from straight lines and two arcs so it stays crisp at 16px.
 */
export const R_PATH =
  'M0 0H653C772 0 868 104 868 232C868 350 776 452 658 463L926 734H706L282 318H640C676 318 704 282 704 234C704 186 676 150 640 150H150Z' +
  'M6 578L188 402L370 578Z'

export function RMark({ className, title = null }: { className?: string; title?: string | null }) {
  return (
    <svg className={className} viewBox="0 0 926 734" role={title ? 'img' : undefined} aria-label={title ?? undefined} aria-hidden={title ? undefined : true} focusable="false">
      <path fill="currentColor" d={R_PATH} />
    </svg>
  )
}
