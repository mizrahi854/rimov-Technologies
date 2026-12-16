import type { StepKey } from '../../data/home'

/*
  Six small glass objects for the process timeline, drawn as SVG so they stay crisp at any size:
  a translucent body (white → clear), a darker refracted edge, a hard specular streak and a soft inner glow.
  They share one set of gradients (GlassDefs) so the material is identical across all six.
*/
export function GlassDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="g-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".92" />
          <stop offset=".45" stopColor="#dfe3e6" stopOpacity=".42" />
          <stop offset="1" stopColor="#9aa1a6" stopOpacity=".22" />
        </linearGradient>
        <linearGradient id="g-edge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".95" />
          <stop offset=".6" stopColor="#ffffff" stopOpacity=".25" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".6" />
        </linearGradient>
        <linearGradient id="g-deep" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f2f4f5" stopOpacity=".7" />
          <stop offset="1" stopColor="#6c7378" stopOpacity=".35" />
        </linearGradient>
        <radialGradient id="g-core" cx=".35" cy=".3" r=".8">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".85" />
          <stop offset=".5" stopColor="#ffffff" stopOpacity=".12" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="g-warm" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd2b0" stopOpacity=".95" />
          <stop offset="1" stopColor="#ff6800" stopOpacity=".55" />
        </linearGradient>
      </defs>
    </svg>
  )
}

const B = { fill: 'url(#g-body)', stroke: 'url(#g-edge)', strokeWidth: 1.6 }
const S = { fill: 'none', stroke: '#fff', strokeOpacity: 0.9, strokeWidth: 2.4, strokeLinecap: 'round' as const }

function Research() {
  return (
    <>
      <circle cx="44" cy="42" r="25" {...B} />
      <circle cx="44" cy="42" r="17" fill="url(#g-core)" stroke="url(#g-edge)" strokeWidth="1.2" />
      <rect x="61" y="60" width="11" height="30" rx="5.5" transform="rotate(-45 66.5 75)" fill="url(#g-deep)" stroke="url(#g-edge)" strokeWidth="1.4" />
      <path d="M31 33a15 15 0 0 1 12-8" {...S} />
    </>
  )
}
function Spec() {
  return (
    <>
      <path d="M50 70 86 52 50 34 14 52z" fill="url(#g-deep)" stroke="url(#g-edge)" strokeWidth="1.4" />
      <path d="M50 58 86 40 50 22 14 40z" {...B} />
      <path d="M50 46 86 28 50 10 14 28z" fill="url(#g-body)" stroke="url(#g-edge)" strokeWidth="1.6" />
      <path d="M36 27l12-6M40 31l18-9" {...S} strokeWidth={2} strokeOpacity={0.75} />
    </>
  )
}
function Design() {
  return (
    <>
      <path d="M50 12 72 50 58 84H42L28 50z" {...B} />
      <path d="M50 12v42" stroke="url(#g-edge)" strokeWidth="1.4" />
      <circle cx="50" cy="56" r="6" fill="url(#g-core)" stroke="#fff" strokeOpacity=".8" strokeWidth="1.4" />
      <rect x="40" y="80" width="20" height="10" rx="3" fill="url(#g-deep)" stroke="url(#g-edge)" strokeWidth="1.2" />
      <path d="M40 24 33 40" {...S} />
    </>
  )
}
function Dev() {
  return (
    <>
      <rect x="12" y="20" width="76" height="60" rx="16" {...B} />
      <rect x="12" y="20" width="76" height="60" rx="16" fill="url(#g-core)" />
      <path d="M38 38 28 50l10 12M62 38l10 12-10 12M54 34l-8 32" {...S} />
    </>
  )
}
function Qa() {
  return (
    <>
      <path d="M50 10 80 22v24c0 19-12.5 33-30 42C32.5 79 20 65 20 46V22z" {...B} />
      <path d="M50 10 80 22v24c0 19-12.5 33-30 42C32.5 79 20 65 20 46V22z" fill="url(#g-core)" />
      <path d="m36 48 10 10 19-20" {...S} strokeWidth={3} />
    </>
  )
}
function Launch() {
  return (
    <>
      <path d="M50 8c14 10 20 26 18 46H32C30 34 36 18 50 8z" {...B} />
      <path d="M50 8c14 10 20 26 18 46H32C30 34 36 18 50 8z" fill="url(#g-core)" />
      <circle cx="50" cy="34" r="7" fill="url(#g-deep)" stroke="#fff" strokeOpacity=".85" strokeWidth="1.4" />
      <path d="M32 46 20 62l14-2M68 46l12 16-14-2" fill="url(#g-deep)" stroke="url(#g-edge)" strokeWidth="1.2" />
      <path d="M44 60c0 10 3 16 6 22 3-6 6-12 6-22" fill="url(#g-warm)" className="go-flame" />
      <path d="M43 18c-3 5-5 11-5 18" {...S} />
    </>
  )
}

const MAP: Record<StepKey, () => React.JSX.Element> = { research: Research, spec: Spec, design: Design, dev: Dev, qa: Qa, launch: Launch }

export function GlassObject({ k }: { k: StepKey }) {
  const C = MAP[k]
  return (
    <svg className={`go go--${k}`} viewBox="0 0 100 100" aria-hidden="true" focusable="false"><C /></svg>
  )
}
