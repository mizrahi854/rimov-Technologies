/*
  Safari on a phone paints big soft shadows and glass slowly: measured on /systems, they alone took the share of late frames
  while scrolling from about 5% to 18%. So every stylesheet gets, right after each rule that uses them, a copy for touch
  screens without them. The rule itself, and what a mouse sees, stay as written.
*/
const SOFT = 2 // px of blur

/** the layers of a value: commas inside brackets, at any depth, do not separate */
function split(v: string) {
  const out = ['']
  let depth = 0
  for (const c of v) {
    if (c === '(') depth++
    if (c === ')') depth--
    if (c === ',' && !depth) out.push(''); else out[out.length - 1] += c
  }
  return out.map((x) => x.trim())
}
/** the bare lengths of a layer: x, y, blur, spread; colours and functions are taken out, innermost first */
function lengths(layer: string) {
  let bare = layer
  for (let was = ''; was !== bare;) { was = bare; bare = bare.replace(/[a-z-]*\([^()]*\)/g, ' ') }
  return bare.match(/(?<![#\w])-?[\d.]+(?=px|em|\s|$)/g)?.map(Number) ?? []
}

/** Only shadows that are part of a drawing stay: a sharp offset edge or a real ring. Hairlines go too: each one makes a moving card a painted picture instead of a plain colour. */
function shadow(value: string) {
  const all = split(value)
  const kept = all.filter((l) => {
    const [x = 0, y = 0, blur = 99, spread = 0] = lengths(l)
    return blur <= SOFT && (Math.abs(x) >= 4 || Math.abs(y) >= 4 || spread >= 1.5)
  })
  return kept.length === all.length ? null : kept.join(', ') || 'none'
}

function filter(value: string) {
  const out = value.replace(/drop-shadow\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, (d) => ((lengths(d.slice(12, -1))[2] ?? 0) > 4 ? '' : d)).replace(/\s+/g, ' ').trim()
  return out === value.trim() ? null : out || 'none'
}

type Decl = { type: string; prop: string; value: string; important?: boolean }
type Rule = { nodes: Decl[]; selector: string; parent?: { type: string; name?: string; params?: string; parent?: Rule['parent'] }; after(n: unknown): void }
type Root = { walkRules(cb: (r: Rule) => void): void }
type Make = { AtRule: new (o: object) => { append(n: unknown): void }; Rule: new (o: object) => { append(n: object): void } }

export const touchCalm = {
  postcssPlugin: 'rimov-touch-calm',
  OnceExit(root: Root, { AtRule, Rule }: Make) {
    const found: [Rule, object[]][] = []
    root.walkRules((rule) => {
      for (let p = rule.parent; p; p = p.parent) if (p.type === 'atrule' && (/keyframes/.test(p.name ?? '') || /hover: *(hover|none)/.test(p.params ?? ''))) return
      const out: object[] = []
      rule.nodes.forEach((d) => {
        if (d.type !== 'decl') return
        const v = d.prop === 'box-shadow' || /^--(.*shadow|.*-sh$|sh-)/.test(d.prop) ? shadow(d.value)
          : d.prop === 'filter' ? filter(d.value)
          : /backdrop-filter$/.test(d.prop) && d.value !== 'none' ? 'none'
          : null
        if (v) out.push({ prop: d.prop, value: v, important: d.important })
      })
      if (out.length) found.push([rule, out])
    })
    found.forEach(([rule, decls]) => {
      const media = new AtRule({ name: 'media', params: '(hover: none), (pointer: coarse)' }), copy = new Rule({ selector: rule.selector })
      decls.forEach((d) => copy.append(d))
      media.append(copy)
      rule.after(media)
    })
  },
}
