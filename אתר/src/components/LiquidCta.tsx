import { ArrowLeft } from './Icons'

/** The navbar's call-to-action shape: a pill and a round arrow joined by a liquid neck. One real button. */
export function LiquidCta({ children, onClick, tone = 'light' }: { children: string; onClick: () => void; tone?: 'light' | 'accent' | 'dark' }) {
  return (
    <button type="button" className={`lq lq--${tone}`} onClick={onClick}>
      <span className="lq__bg" aria-hidden="true"><i /><i /><i /></span>
      <span className="lq__label">{children}</span>
      <span className="lq__go" aria-hidden="true"><ArrowLeft /></span>
    </button>
  )
}

/** The filter that melts the two shapes together; render once per section that uses LiquidCta. */
export function LiquidFilter() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <filter id="lq-goo" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b" /><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" /></filter>
    </svg>
  )
}
