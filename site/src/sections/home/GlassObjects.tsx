import type { StepKey } from '../../data/home'

/*
  Six 3D objects for the process line, in one material family: polished chrome, clear liquid glass with a bright
  refracted edge, a hard specular streak, a soft floor shadow, and one small orange touch each (the brand accent).
  Drawn as SVG so they stay sharp, weigh nothing and can move part by part when the line reaches them
  (the moving parts carry go-* classes; the motion itself lives in process-path.css).
  All six share one set of gradients (GlassDefs), so the light and the material are identical.
*/
export function GlassDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        {/* chrome: bright sky on top, dark horizon band, bright floor bounce, like a polished steel tube */}
        <linearGradient id="lg-chrome" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".2" stopColor="#dfe2e5" />
          <stop offset=".44" stopColor="#80868b" />
          <stop offset=".56" stopColor="#25282b" />
          <stop offset=".74" stopColor="#b7bcc0" />
          <stop offset=".9" stopColor="#f5f6f7" />
          <stop offset="1" stopColor="#8d9297" />
        </linearGradient>
        <linearGradient id="lg-chrome-x" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#6f757a" />
          <stop offset=".22" stopColor="#f6f7f8" />
          <stop offset=".46" stopColor="#9ca2a7" />
          <stop offset=".6" stopColor="#2b2e31" />
          <stop offset=".82" stopColor="#d3d7da" />
          <stop offset="1" stopColor="#7c8287" />
        </linearGradient>
        <linearGradient id="lg-dark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a4e52" />
          <stop offset=".5" stopColor="#141618" />
          <stop offset="1" stopColor="#2c2f33" />
        </linearGradient>
        {/* liquid glass: clear in the middle, milky at the top edge, cool grey refraction at the bottom */}
        <linearGradient id="lg-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".9" />
          <stop offset=".35" stopColor="#e9ecef" stopOpacity=".38" />
          <stop offset=".7" stopColor="#9ea5ab" stopOpacity=".22" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".55" />
        </linearGradient>
        <linearGradient id="lg-edge" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".55" stopColor="#ffffff" stopOpacity=".28" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".8" />
        </linearGradient>
        <linearGradient id="lg-tube" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".3" stopColor="#d6dbdf" />
          <stop offset=".62" stopColor="#7b8389" />
          <stop offset="1" stopColor="#e7eaec" />
        </linearGradient>
        <radialGradient id="lg-lens" cx=".38" cy=".34" r=".75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".55" stopColor="#eef0f2" />
          <stop offset=".85" stopColor="#c4c9cd" />
          <stop offset="1" stopColor="#8f969b" />
        </radialGradient>
        <linearGradient id="lg-orange" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffc59a" />
          <stop offset=".45" stopColor="#ff6800" />
          <stop offset="1" stopColor="#b84300" />
        </linearGradient>
        <radialGradient id="lg-floor" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#000" stopOpacity=".7" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  )
}

const floor = (cx = 60, w = 34) => <ellipse className="go-floor" cx={cx} cy="110" rx={w} ry="5" fill="url(#lg-floor)" />
const spec = { fill: 'none', stroke: '#fff', strokeLinecap: 'round' as const }

function Research() {
  return (
    <>
      {floor(62, 36)}
      <g className="go-mag">
        {/* handle: collar, chrome grip with grooves */}
        <g transform="rotate(45 82 82)">
          <rect x="74" y="70" width="16" height="10" rx="2" fill="url(#lg-dark)" />
          <rect x="72" y="79" width="20" height="30" rx="7" fill="url(#lg-chrome-x)" />
          <path d="M72 88h20M72 95h20M72 102h20" stroke="#2a2d30" strokeOpacity=".45" strokeWidth="1.2" />
        </g>
        <circle cx="50" cy="48" r="30" fill="none" stroke="url(#lg-chrome)" strokeWidth="12" />
        <circle cx="50" cy="48" r="24" fill="url(#lg-lens)" />
        <circle cx="50" cy="48" r="23.2" fill="none" stroke="#ff6800" strokeOpacity=".55" strokeWidth="1.2" className="go-accent" />
        <path d="M33 38a19 19 0 0 1 15-12" {...spec} strokeWidth="3.2" strokeOpacity=".95" />
        <path d="M24.5 30a33 33 0 0 1 9-8" {...spec} strokeWidth="2" strokeOpacity=".9" />
      </g>
    </>
  )
}

function Spec() {
  // strategy as a structure: a root node that branches into two, joined by chrome tubes
  const node = (x: number, y: number, i: number, accent = false) => (
    <g className={`go-layer go-layer--${i}`}>
      <rect x={x + 1.5} y={y + 4} width="34" height="34" rx="10" fill="#050607" fillOpacity=".6" />
      <rect x={x} y={y} width="34" height="34" rx="10" fill="url(#lg-dark)" stroke="url(#lg-tube)" strokeWidth="2.6" />
      <rect x={x + 3} y={y + 3} width="28" height="14" rx="7" fill="url(#lg-glass)" fillOpacity=".55" />
      <path d={`M${x + 9} ${y + 22}h16M${x + 9} ${y + 28}h10`} {...spec} strokeWidth="2.4" strokeOpacity=".8" />
      {accent && <circle cx={x + 27} cy={y + 8} r="3.2" fill="url(#lg-orange)" className="go-accent" />}
    </g>
  )
  const tube = 'M60 46V58M60 58H27M60 58H93M27 58V68M93 58V68'
  return (
    <>
      {floor(60, 42)}
      <path d={tube} fill="none" stroke="#050607" strokeOpacity=".6" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" transform="translate(1.5 2.5)" />
      <path d={tube} fill="none" stroke="url(#lg-tube)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      <path d={tube} fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" transform="translate(-1 -1)" />
      {node(10, 70, 1)}
      {node(76, 70, 2)}
      {node(43, 10, 0, true)}
    </>
  )
}

function Design() {
  return (
    <>
      {floor(60, 22)}
      <g className="go-nib">
        <path d="M60 10 84 52 66 98H54L36 52z" fill="url(#lg-chrome-x)" stroke="#fff" strokeOpacity=".55" strokeWidth="1" />
        <path d="M60 10 84 52 66 98H60z" fill="#000" fillOpacity=".18" />
        <path d="M60 60v38" stroke="#141618" strokeWidth="2" />
        <circle cx="60" cy="56" r="8" fill="url(#lg-lens)" stroke="url(#lg-chrome)" strokeWidth="2.5" />
        <path d="M47 30 41 46" {...spec} strokeWidth="2.6" strokeOpacity=".9" />
        <circle cx="60" cy="101" r="3.4" fill="url(#lg-orange)" className="go-accent go-ink" />
      </g>
    </>
  )
}

function Dev() {
  // a dark glass app window with bright chrome code brackets and an orange slash
  const glyph = (d: string, cls: string, orange = false) => (
    <g className={cls}>
      <path d={d} fill="none" stroke="#000" strokeOpacity=".7" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" transform="translate(2 3)" />
      <path d={d} fill="none" stroke={orange ? 'url(#lg-orange)' : 'url(#lg-tube)'} strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(-1.4 -1.6)" />
    </g>
  )
  return (
    <>
      {floor(60, 44)}
      <rect x="14" y="26" width="96" height="76" rx="16" fill="#050607" fillOpacity=".6" transform="translate(2 4)" />
      <rect x="12" y="20" width="96" height="76" rx="16" fill="url(#lg-dark)" stroke="url(#lg-tube)" strokeWidth="3" />
      <rect x="15" y="23" width="90" height="26" rx="13" fill="url(#lg-glass)" fillOpacity=".4" />
      <circle cx="26" cy="33" r="3" fill="url(#lg-tube)" /><circle cx="36" cy="33" r="3" fill="url(#lg-tube)" /><circle cx="46" cy="33" r="3" fill="url(#lg-orange)" className="go-accent" />
      <path d="M12 43H108" stroke="#fff" strokeOpacity=".16" />
      {glyph('M44 56 30 68l14 12', 'go-br go-br--l')}
      {glyph('M65 53 55 83', 'go-slash', true)}
      {glyph('M76 56l14 12-14 12', 'go-br go-br--r')}
    </>
  )
}

function Qa() {
  const shield = 'M60 10 94 22v26c0 25-14 42-34 52C40 90 26 73 26 48V22z'
  return (
    <>
      {floor(60, 30)}
      <g className="go-shield">
        <path d={shield} fill="url(#lg-chrome-x)" />
        <path d="M60 19 86 28v20c0 19-10.5 32-26 40-15.5-8-26-21-26-40V28z" fill="url(#lg-glass)" stroke="url(#lg-edge)" strokeWidth="1.2" />
        <path d="m45 52 11 11 21-23" fill="none" stroke="#141618" strokeOpacity=".7" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" transform="translate(1.5 2.5)" />
        <path className="go-check" d="m45 52 11 11 21-23" fill="none" stroke="url(#lg-orange)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
        <path d="M40 27c-3 6-4 12-4 20" {...spec} strokeWidth="2.6" strokeOpacity=".9" />
      </g>
    </>
  )
}

function Launch() {
  return (
    <>
      {floor(60, 22)}
      <g className="go-rocket">
        <path className="go-flame" d="M52 86c0 12 4 18 8 26 4-8 8-14 8-26z" fill="url(#lg-orange)" />
        <path d="M42 66 26 84l18-4zM78 66l16 18-18-4z" fill="url(#lg-dark)" stroke="#fff" strokeOpacity=".25" strokeWidth=".8" />
        <path d="M60 8c17 12 24 32 21 62l-4 16H43l-4-16C36 40 43 20 60 8z" fill="url(#lg-chrome-x)" stroke="#fff" strokeOpacity=".5" strokeWidth=".8" />
        <circle cx="60" cy="44" r="9.5" fill="url(#lg-lens)" stroke="url(#lg-orange)" strokeWidth="2.6" className="go-accent" />
        <path d="M52 20c-4 6-6 13-7 22" {...spec} strokeWidth="2.6" strokeOpacity=".9" />
      </g>
    </>
  )
}

const MAP: Record<StepKey, () => React.JSX.Element> = { research: Research, spec: Spec, design: Design, dev: Dev, qa: Qa, launch: Launch }

export function GlassObject({ k }: { k: StepKey }) {
  const C = MAP[k]
  return (
    <svg className={`go go--${k}`} viewBox="0 0 120 120" aria-hidden="true" focusable="false"><C /></svg>
  )
}
