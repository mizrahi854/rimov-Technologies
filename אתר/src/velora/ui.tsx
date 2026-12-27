import type { ReactNode } from 'react'
import { ArrowUpLeft, ChevronRight, type LucideIcon } from 'lucide-react'
import { TEAM } from './data'

/** Numbers and amounts always read left to right, also inside a Hebrew sentence. */
export const N = ({ children }: { children: ReactNode }) => <bdi dir="ltr">{children}</bdi>
export const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
/** ₪ thousands, short: 684 → ₪684K, 3220 → ₪3.22M */
export const short = (k: number) => <N>₪{k >= 1000 ? +(k / 1000).toFixed(2) : fmt(k)}<small>{k >= 1000 ? 'M' : 'K'}</small></N>
/** A number that counts up when its page opens (motion.ts reads data-count). */
export const Count = ({ to, pre = '', post = '', dec = 0 }: { to: number; pre?: string; post?: string; dec?: number }) => (
  <N>{pre && <small>{pre}</small>}<span data-count={to} data-dec={dec}>{to.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })}</span>{post && <small>{post}</small>}</N>
)

export const Symbol = ({ size = 24 }: { size?: number }) => (
  <svg viewBox="4 5 24 22" width={size} height={size * 0.917} aria-hidden="true"><path d="M5 6.5h6.6l7.6 14.6L16 27z" fill="currentColor" /><path d="M20.6 6.5H27l-7.2 13.6-3.3-6.4z" fill="currentColor" opacity=".55" /></svg>
)

type CardProps = { children: ReactNode; kind?: 'glass' | 'white' | 'deep'; className?: string; area?: string }
export const Card = ({ children, kind = 'glass', className = '', area }: CardProps) => <section className={`v-card v-card--${kind} ${className}`} style={{ gridArea: area }} data-card>{children}</section>
export const Head = ({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) => (
  <header className="v-head"><h2>{title}</h2>{sub && <span>{sub}</span>}{children && <div>{children}</div>}</header>
)
/** Moving between pages is only a change of the address; opening a window is an event the shell listens to. */
export const nav = (id: string) => { location.hash = id }
export type Over = 'search' | 'new' | 'ai'
export const over = (detail: Over) => { dispatchEvent(new CustomEvent('velora', { detail })) }
/** Private details: phones, addresses, document numbers. They blur in presentation mode. */
export const Sec = ({ children }: { children: ReactNode }) => <span className="v-sec">{children}</span>
export const Mono = ({ name, size = 44 }: { name: string; size?: number }) => <span className="v-in" style={{ width: size, height: size }}>{name.replace('קבוצת ', '')[0]}</span>
export const Go = ({ label, to }: { label: string; to: string }) => <button type="button" className="v-go" aria-label={label} onClick={() => nav(to)}><ArrowUpLeft size={18} strokeWidth={1.4} /></button>
export const Btn = ({ icon: I, children, ink, onClick }: { icon?: LucideIcon; children: ReactNode; ink?: boolean; onClick?: () => void }) => <button type="button" onClick={onClick} className={`v-btn${ink ? ' v-btn--ink' : ''}`}>{I && <I size={17} strokeWidth={1.5} />}{children}</button>
export const Face = ({ src, name, size = 34 }: { src: string; name: string; size?: number }) => <img className="v-face" src={src} alt={name} width={size} height={size} />
export const mate = (id: string) => TEAM.find((t) => t.id === id)!
export const Mate = ({ id, size }: { id: string; size?: number }) => <Face src={mate(id).pic} name={mate(id).name} size={size} />
export const State = ({ tone, children }: { tone: string; children: ReactNode }) => <span className={`v-state v-state--${tone}`}><i />{children}</span>

/** The top of every page: its name is uncovered from below when the page opens. */
export const Back = ({ to, children }: { to: string; children: ReactNode }) => <button type="button" className="v-back" onClick={() => nav(to)}><ChevronRight size={17} strokeWidth={1.5} />{children}</button>
export const Title = ({ children, sub, actions, back }: { children: ReactNode; sub: ReactNode; actions?: ReactNode; back?: ReactNode }) => (
  <div className="v-title"><div>{back}<h1><span data-title>{children}</span></h1><p data-sub>{sub}</p></div><div className="v-title__end" data-sub>{actions}</div></div>
)
/** The same deals, as a board or as a list. */
export const Views = ({ at }: { at: 'pipeline' | 'deals' }) => <div className="v-views">{([['pipeline', 'לוח'], ['deals', 'רשימה']] as const).map(([id, name]) => <button key={id} type="button" aria-pressed={id === at} onClick={() => nav(id)}>{name}</button>)}</div>
