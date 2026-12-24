import { useId, type ReactNode } from 'react'
import { gsap } from '../lib/gsap'

/*
  A drawn cover for every guide, in the site's own materials: vivid orange, violet, glossy black and silver.
  Each one shows the guide's question: pages that stack up to a price, offers side by side, one piece that is not
  like the others, six steps up. Parts marked data-lift drift with the scroll (coverMotion); at rest they are whole.
*/
const GROUND: Record<string, string> = {
  '/guides/website-cost': 'orange', '/guides/how-to-choose-web-company': 'violet',
  '/guides/custom-crm-vs-off-the-shelf': 'black', '/guides/custom-software-process': 'silver',
}

export function coverMotion(root: Element) {
  root.querySelectorAll('.gc').forEach((c) => {
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: c, start: 'top bottom', end: 'bottom top', scrub: 0.6 } })
    c.querySelectorAll<SVGElement>('[data-lift]').forEach((e) => { const d = Number(e.dataset.lift); tl.fromTo(e, { y: d }, { y: -d * 0.55 }, 0) })
  })
}

const Slab = ({ y, top, side, edge, lift, children }: { y: number; top: string; side: string; edge: string; lift: number; children?: ReactNode }) => (
  <g data-lift={lift}>
    <path d={`M130 ${y}l190 96v26l-190-96z`} fill={side} />
    <path d={`M510 ${y}l-190 96v26l190-96z`} fill={edge} />
    <path d={`M320 ${y - 96}l190 96-190 96-190-96z`} fill={top} />
    {children}
  </g>
)

function Cost({ u }: { u: string }) {
  const line = (y: number, c: string) => (
    <g fill={c}>
      <path d={`M212 ${y - 6}l108-54 34 17-108 54z`} />
      <path d={`M262 ${y + 20}l66-33 14 7-66 33zM292 ${y + 35}l98-49 14 7-98 49zM322 ${y + 50}l66-33 14 7-66 33z`} opacity=".55" />
    </g>
  )
  return (
    <>
      <ellipse cx="320" cy="416" rx="210" ry="40" fill="#8f1f00" opacity=".55" filter={`url(#${u}b)`} />
      <Slab y={338} top={`url(#${u}k)`} side="#050506" edge="#1d1e22" lift={0} />
      <Slab y={286} top={`url(#${u}v)`} side="#4f33c4" edge="#6a4be6" lift={9} />
      <Slab y={234} top={`url(#${u}s)`} side="#9da1aa" edge="#c6c9d0" lift={18} />
      <Slab y={176} top="#fff" side="#c9ccd3" edge="#e6e7eb" lift={30}>{line(176, '#d63804')}</Slab>
    </>
  )
}

function Choose({ u }: { u: string }) {
  const sheet = (fill: string, ink: string, extra?: ReactNode) => (
    <>
      <rect x="-86" y="-128" width="172" height="256" rx="20" fill={fill} />
      <circle cx="54" cy="-94" r="16" fill={ink} opacity=".9" />
      <g fill={ink}><rect x="-20" y="-102" width="44" height="7" rx="3.500" /><rect x="-2" y="-89" width="26" height="6" rx="3" opacity=".5" /></g>
      <g fill={ink} opacity=".32">{[-46, -22, 2, 26].map((y, i) => <rect key={y} x={i % 2 ? -34 : -64} y={y} width={i % 2 ? 104 : 134} height="8" rx="4" />)}</g>
      {extra}
    </>
  )
  return (
    <>
      <ellipse cx="320" cy="424" rx="230" ry="30" fill="#2b1a86" opacity=".5" filter={`url(#${u}b)`} />
      <g data-lift="10"><g transform="translate(176 262) rotate(-11)">{sheet(`url(#${u}s)`, '#3a3d45')}</g></g>
      <g data-lift="16"><g transform="translate(464 262) rotate(11)">{sheet(`url(#${u}k)`, '#d9dbe1')}</g></g>
      <g data-lift="34"><g transform="translate(320 232) scale(1.14)">
        {sheet('#fff', '#17181b', <><circle cx="0" cy="82" r="30" fill={`url(#${u}o)`} /><path d="M-12 83l8 9 17-19" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" /></>)}
      </g></g>
    </>
  )
}

function Shelf({ u }: { u: string }) {
  const cells = [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => ({ x: 118 + c * 104, y: 88 + r * 104, own: r === 1 && c === 2 })))
  return (
    <>
      {cells.map((c) => c.own
        ? <rect key="hole" x={c.x} y={c.y} width="92" height="92" rx="18" fill="#000" stroke="#33353b" strokeWidth="1.5" strokeDasharray="5 6" />
        : <g key={`${c.x}-${c.y}`}><rect x={c.x} y={c.y} width="92" height="92" rx="18" fill={`url(#${u}g)`} /><rect x={c.x + 1} y={c.y + 1} width="90" height="90" rx="17" fill="none" stroke="#fff" strokeOpacity=".09" strokeWidth="2" /></g>)}
      <g data-lift="26">
        <path d="M372 246a64 64 0 0 1 64-64h10a22 22 0 0 1 22 22v44a64 64 0 0 1-64 64h-10a22 22 0 0 1-22-22z" transform="translate(-46 -84)" fill="#ff5a00" opacity=".5" filter={`url(#${u}b)`} />
        <path d="M316 152a72 72 0 0 1 72-72h16a24 24 0 0 1 24 24v44a72 72 0 0 1-72 72h-16a24 24 0 0 1-24-24z" fill={`url(#${u}o)`} />
        <path d="M330 150a58 58 0 0 1 58-56h14" fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="5" strokeLinecap="round" />
      </g>
    </>
  )
}

function Process({ u }: { u: string }) {
  const h = [70, 116, 162, 208, 254, 300]
  return (
    <>
      <ellipse cx="320" cy="420" rx="250" ry="24" fill="#8d919c" opacity=".6" filter={`url(#${u}b)`} />
      {h.map((v, i) => {
        const x = 500 - i * 76, last = i === 5
        return (
          <g key={v} data-lift={i * 5}>
            <path d={`M${x} ${412 - v}l18-16h64l-18 16z`} fill={last ? '#ffb48a' : '#fff'} />
            <rect x={x} y={412 - v} width="64" height={v + 40} fill={last ? `url(#${u}o)` : `url(#${u}w)`} />
            <path d={`M${x + 64} ${412 - v}l18-16v${v + 40}l-18 16z`} fill={last ? '#b32c00' : '#a9adb7'} />
          </g>
        )
      })}
      <g data-lift="34"><circle cx="161" cy="66" r="31" fill={`url(#${u}k)`} /><path d="M142 56a24 24 0 0 1 20-13" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="5" strokeLinecap="round" /></g>
    </>
  )
}

const ART: Record<string, (p: { u: string }) => ReactNode> = {
  '/guides/website-cost': Cost, '/guides/how-to-choose-web-company': Choose,
  '/guides/custom-crm-vs-off-the-shelf': Shelf, '/guides/custom-software-process': Process,
}

export function GuideCover({ path }: { path: string }) {
  const u = `gc${useId().replace(/\W/g, '')}`
  const Art = ART[path]
  const grad = (id: string, a: string, b: string, c = b) => <linearGradient id={u + id} x1="0" y1="0" x2="1" y2="1"><stop stopColor={a} /><stop offset=".55" stopColor={b} /><stop offset="1" stopColor={c} /></linearGradient>
  return (
    <div className={`gc gc--${GROUND[path] ?? 'silver'}`} aria-hidden="true">
      <svg viewBox="0 0 640 460" focusable="false">
        <defs>
          {grad('k', '#4a4c54', '#141518', '#000')}{grad('v', '#a48cff', '#7350f2')}{grad('s', '#fafbfc', '#c3c6ce', '#dfe1e6')}
          {grad('o', '#ff8a45', '#f04a06', '#d63804')}{grad('g', '#34363d', '#17181b', '#0c0d0f')}
          <linearGradient id={`${u}w`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#f4f5f7" /><stop offset="1" stopColor="#c4c7cf" /></linearGradient>
          <filter id={`${u}b`} x="-40%" y="-80%" width="180%" height="260%"><feGaussianBlur stdDeviation="16" /></filter>
        </defs>
        {Art && <Art u={u} />}
      </svg>
    </div>
  )
}
