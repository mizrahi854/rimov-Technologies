import type { ReactNode } from 'react'
import { LOGOS } from '../../../data/logos'

/* NEVO's own small kit: hairline icons, the wordmark, real app logos in their own colours, portraits. */

const PATHS = {
  grid: 'M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z',
  users: 'M9 11.2a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2zM2.8 19.8c0-3.4 2.8-5.6 6.2-5.6s6.2 2.2 6.2 5.6M15.6 4.4a3.6 3.6 0 0 1 0 6.5M18 14.8c2 .8 3.2 2.6 3.2 5',
  userPlus: 'M10 11.2a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2zM3.6 19.8c0-3.4 2.9-5.6 6.4-5.6s6.4 2.2 6.4 5.6M19 8v6M16 11h6',
  funnel: 'M4 5h16l-6.2 7.4v6l-3.6-2v-4z',
  stack: 'M5 6.5C5 5.1 8.1 4 12 4s7 1.1 7 2.5S15.9 9 12 9 5 7.9 5 6.5zM5 6.5v5C5 12.9 8.1 14 12 14s7-1.1 7-2.5v-5M5 11.5v5.5c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-5.5',
  layers: 'm12 3.8 8.5 4.4L12 12.6 3.5 8.2zM3.5 12.2 12 16.6l8.5-4.4M3.5 16 12 20.4 20.5 16',
  check: 'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM8.3 12.2l2.6 2.6 4.8-5',
  calendar: 'M6.5 5.5h11A2.5 2.5 0 0 1 20 8v9.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5V8a2.5 2.5 0 0 1 2.5-2.5zM4 10h16M8.5 3.5v4M15.5 3.5v4',
  doc: 'M7 3.5h7L19 8.5V18a2.5 2.5 0 0 1-2.5 2.5H7A2.5 2.5 0 0 1 4.5 18V6A2.5 2.5 0 0 1 7 3.5zM14 3.5V9h5M8.5 13h6.5M8.5 16.5h4.5',
  bolt: 'M13 3.5 5 13.5h6l-1 7 8.5-10.5h-6z',
  bars: 'M5 14.5h3V20H5zM10.5 9.5h3V20h-3zM16 4.5h3V20h-3z',
  gear: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19 12c0-.5 0-.9-.1-1.3l2-1.5-2-3.4-2.3 1a7 7 0 0 0-2.3-1.3L14 3h-4l-.3 2.5a7 7 0 0 0-2.3 1.3l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2.6l-2 1.5 2 3.4 2.3-1a7 7 0 0 0 2.3 1.3L10 21h4l.3-2.5a7 7 0 0 0 2.3-1.3l2.3 1 2-3.4-2-1.5c.1-.4.1-.8.1-1.3z',
  search: 'M11 17.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM20 20l-4.3-4.3',
  plus: 'M12 5v14M5 12h14',
  bell: 'M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.8h-15zM10 20.5a2.2 2.2 0 0 0 4 0',
  mail: 'M6 5.5h12A2.5 2.5 0 0 1 20.5 8v8a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 16V8A2.5 2.5 0 0 1 6 5.5zM4 7.5l8 6 8-6',
  brief: 'M6 7.5h12A2.5 2.5 0 0 1 20.5 10v7.5A2.5 2.5 0 0 1 18 20H6a2.5 2.5 0 0 1-2.5-2.5V10A2.5 2.5 0 0 1 6 7.5zM9 7.5V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v1.5M3.5 12.5h17M12 11.5v2',
  trend: 'M4 17.5l5.5-6 3.5 3 7-8.5M15.5 6H20v4.5',
  pulse: 'M3 12.5h4l2.5-6 4 11.5 2.5-7 1.5 1.5H21',
  tick: 'm5.5 12.5 4.2 4.2L18.5 7.5',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  chev: 'm7 9.5 5 5 5-5',
  left: 'M19 12H5M10.5 6.5 5 12l5.5 5.5',
  pen: 'm4.5 19.5 1-4L16 5a2.1 2.1 0 0 1 3 3L8.5 18.5z',
  send: 'M20.5 3.5 10 14M20.5 3.5 14 20.5 10 14 3.5 10z',
  phone: 'M6.5 4h3l1.5 4-2 1.5a11 11 0 0 0 5.5 5.5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 6a2 2 0 0 1 2-2z',
  pin: 'M12 21c4-4.5 6.5-7.7 6.5-11a6.5 6.5 0 1 0-13 0c0 3.3 2.5 6.5 6.5 11zM12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
  spark: 'M12 2.5c.9 5.6 3.9 8.6 9.5 9.5-5.6.9-8.6 3.9-9.5 9.5-.9-5.6-3.9-8.6-9.5-9.5 5.6-.9 8.6-3.9 9.5-9.5z',
} as const
export type IconName = keyof typeof PATHS

export const Ic = ({ n }: { n: IconName }) => (
  <svg className="nv-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[n]} /></svg>
)

/** NEVO wordmark, drawn: even hairline-to-medium strokes, round geometry. */
export const NevoMark = () => (
  <svg className="nv-mark" viewBox="0 0 87 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinejoin="bevel" strokeLinecap="butt">
    <path d="M3 22V3.4h.6L18.4 20.6h.6V2" /><path d="M38.5 3.5H27v17h11.5M27 12h10.5" /><path d="m41.5 2 8.6 18.7h.4L59 2" /><circle cx="74.5" cy="12" r="9.2" />
  </svg>
)

const FACES = { me: 'roni', daniel: 'dani', michal: 'maayan', ofir: 'oren', noa: 'noa' } as const
export type Face = keyof typeof FACES
export const Av = ({ who, className = '' }: { who: Face; className?: string }) => (
  <img className={`nv-av ${className}`} src={`/media/demo/${FACES[who]}.webp`} width={96} height={96} alt="" loading="lazy" decoding="async" />
)

export type AppName = 'whatsapp' | 'gmail' | 'gcal' | 'slack' | 'instagram' | 'site'
export function AppLogo({ n }: { n: AppName }) {
  let body: ReactNode, box = '0 0 24 24'
  if (n === 'whatsapp') body = <path fill="#25D366" d={LOGOS.whatsapp.d} />
  else if (n === 'instagram') body = <path fill="#E4405F" d={LOGOS.instagram.d} />
  else if (n === 'gmail') {
    box = '50 38 92 74'
    body = <><path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" /><path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" /><path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" /><path fill="#ea4335" d="M72 74V48l24 18 24-18v26L96 92" /><path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" /></>
  } else if (n === 'gcal') {
    box = '0 0 200 200'
    body = <><path fill="#fff" d="M43.6 43.6h105.3v105.3H43.6z" /><path fill="#ea4335" d="M148.9 196.3l47.3-47.4h-47.3z" /><path fill="#34a853" d="M43.6 148.9h105.3v47.4H43.6z" /><path fill="#188038" d="M3.8 148.9v31.6c0 8.7 7 15.8 15.7 15.8h31.6v-47.4z" /><path fill="#4285f4" d="M19.5 3.8C10.8 3.8 3.8 10.8 3.8 19.5v129.4h47.3V51.1h97.8V3.8z" /><path fill="#fbbc04" d="M148.9 43.6h47.4v105.3h-47.4z" /><path fill="#1967d2" d="M196.3 51.1V19.5c0-8.7-7.1-15.7-15.8-15.7h-31.6v47.3z" /><path fill="#1a73e8" d="M65.211 125.276c-3.934-2.658-6.658-6.539-8.145-11.671l9.132-3.763c.829 3.158 2.276 5.605 4.342 7.342 2.053 1.737 4.553 2.592 7.474 2.592 2.987 0 5.553-.908 7.697-2.724s3.224-4.132 3.224-6.934c0-2.868-1.132-5.211-3.395-7.026s-5.105-2.724-8.5-2.724h-5.276v-9.039H76.5c2.921 0 5.382-.789 7.382-2.368s3-3.737 3-6.487c0-2.447-.895-4.395-2.684-5.855s-4.053-2.197-6.803-2.197c-2.684 0-4.816.711-6.395 2.145s-2.724 3.197-3.447 5.276l-9.039-3.763c1.197-3.395 3.395-6.395 6.618-8.987s7.342-3.895 12.342-3.895c3.697 0 7.026.711 9.974 2.145s5.263 3.421 6.934 5.947 2.5 5.382 2.5 8.539c0 3.224-.776 5.947-2.329 8.184s-3.461 3.947-5.724 5.145v.539c2.987 1.25 5.421 3.158 7.342 5.724s2.868 5.632 2.868 9.211-.908 6.776-2.724 9.579-4.329 5.013-7.513 6.618-6.789 2.421-10.776 2.421c-4.618.013-8.881-1.316-12.815-3.974zM121.25 79.961l-9.974 7.25-5.013-7.605 17.987-12.974h6.895v61.197h-9.895z" /></>
  } else if (n === 'slack') body = <><path fill="#E01E5A" d="M5.042 15.165a2.528 2.528 0 0 1-2.52 2.523A2.528 2.528 0 0 1 0 15.165a2.527 2.527 0 0 1 2.522-2.52h2.52v2.52zM6.313 15.165a2.527 2.527 0 0 1 2.521-2.52 2.527 2.527 0 0 1 2.521 2.52v6.313A2.528 2.528 0 0 1 8.834 24a2.528 2.528 0 0 1-2.521-2.522v-6.313z" /><path fill="#36C5F0" d="M8.834 5.042a2.528 2.528 0 0 1-2.521-2.52A2.528 2.528 0 0 1 8.834 0a2.528 2.528 0 0 1 2.521 2.522v2.52H8.834zM8.834 6.313a2.528 2.528 0 0 1 2.521 2.521 2.528 2.528 0 0 1-2.521 2.521H2.522A2.528 2.528 0 0 1 0 8.834a2.528 2.528 0 0 1 2.522-2.521h6.312z" /><path fill="#2EB67D" d="M18.956 8.834a2.528 2.528 0 0 1 2.522-2.521A2.528 2.528 0 0 1 24 8.834a2.528 2.528 0 0 1-2.522 2.521h-2.522V8.834zM17.688 8.834a2.528 2.528 0 0 1-2.523 2.521 2.527 2.527 0 0 1-2.52-2.521V2.522A2.527 2.527 0 0 1 15.165 0a2.528 2.528 0 0 1 2.523 2.522v6.312z" /><path fill="#ECB22E" d="M15.165 18.956a2.528 2.528 0 0 1 2.523 2.522A2.528 2.528 0 0 1 15.165 24a2.527 2.527 0 0 1-2.52-2.522v-2.522h2.52zM15.165 17.688a2.527 2.527 0 0 1-2.52-2.523 2.526 2.526 0 0 1 2.52-2.52h6.313A2.527 2.527 0 0 1 24 15.165a2.528 2.528 0 0 1-2.522 2.523h-6.313z" /></>
  else body = <g fill="none" stroke="#3E6FE0" strokeWidth={1.7}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18" /></g>
  return <svg className="nv-app" viewBox={box}>{body}</svg>
}

export const Chk = ({ id }: { id?: string }) => <i className="nv-chk" data-flag={id}><Ic n="tick" /></i>
/** Text that the timeline types: the full string is laid out (so nothing reflows) and revealed letter by letter. */
export const Typed = ({ id, children }: { id: string; children: string }) => (
  <span className="nv-typed" data-type={id}>{[...children].map((c, i) => <span key={i}>{c}</span>)}</span>
)
export const Num = ({ id, children }: { id: string; children: string }) => <bdi data-num={id}>{children}</bdi>

/** Months run right to left, like the reading direction: January on the right, June (now) on the left. */
export const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני']
export const REVENUE = [218, 152, 306, 221, 286, 342.8]
export const revX = (i: number) => 97 - i * 18.8
export const revY = (v: number) => 100 - ((v - 50) / 400) * 100
export function revPath() {
  const p = REVENUE.map((v, i) => [revX(i), revY(v)])
  let d = `M${p[0][0]} ${p[0][1]}`
  for (let i = 1; i < p.length; i++) { const m = (p[i - 1][0] + p[i][0]) / 2; d += ` C${m} ${p[i - 1][1]} ${m} ${p[i][1]} ${p[i][0]} ${p[i][1]}` }
  return d
}
