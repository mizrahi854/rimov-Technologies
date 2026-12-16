import { useEffect, useRef, useState } from 'react'

/*
  The hero sculpture, in the same shape, redrawn as a black-and-white halftone (after the reference recording):
  a fine diagonal grid of graphite dots whose size follows the sculpture's own light and dark, with soft bands of
  light drifting across it and a faint red/green/blue fringe on each dot, like a screen seen up close.
  One WebGL fragment shader; the canvas is transparent between the dots with premultiplied alpha, so the dots read as ink on the light hero.
  It paints only while the hero is on screen, at most at 2x DPR. Reduced motion: a single still frame.
  No WebGL: the original image stays (it is the fallback underneath).
*/
const VERT = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`
const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D tex;
uniform vec2 res;
uniform float t;
uniform float cell;
uniform vec2 ptr;
const float A = .5236; // 30deg lattice, like the reference
mat2 R(float a){ return mat2(cos(a), -sin(a), sin(a), cos(a)); }
float light(vec2 uv, float ph){
  float s = t * .22 + ph;
  float b1 = sin(dot(uv, vec2(2.6, 1.7)) * 1.9 - s * 2.4);
  float b2 = sin(dot(uv, vec2(-1.3, 2.9)) * 1.5 + s * 1.7 + 1.3);
  float b3 = sin(length(uv - vec2(.5 + .25 * sin(s), .5 + .2 * cos(s * .8))) * 6. - s * 3.);
  float l = .5 + .22 * b1 + .16 * b2 + .12 * b3;
  l += .35 * exp(-7. * dot(uv - ptr, uv - ptr));
  return clamp(l, 0., 1.);
}
float dotCov(vec2 px, vec2 off, float ph){
  vec2 q = R(A) * px / cell;
  vec2 id = floor(q) + .5;
  vec2 c = R(-A) * (id * cell) + off * cell;
  vec2 uv = c / res;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 0.;
  vec4 s = texture2D(tex, vec2(uv.x, 1. - uv.y));
  float lum = dot(s.rgb / max(s.a, .001), vec3(.299, .587, .114));
  float ink = s.a * (.14 + .86 * pow(1. - lum, 1.25));
  ink *= 1.25 - .95 * light(uv, ph);
  ink = clamp(ink, 0., 1.);
  float r = .5 * cell * sqrt(ink) * 1.02;
  float d = length(px - c);
  return 1. - smoothstep(r - .9, r + .5, d);
}
void main(){
  vec2 px = v * res;
  float cr = dotCov(px, vec2(.035, .02), .05);
  float cg = dotCov(px, vec2(0.), 0.);
  float cb = dotCov(px, vec2(-.035, -.02), -.05);
  // premultiplied: graphite dots over the light page, each channel's dot a hair apart (the faint colour fringe)
  vec3 cov = vec3(cr, cg, cb) * .93;
  float a = max(cov.r, max(cov.g, cov.b));
  gl_FragColor = vec4(a - cov, a);
}`

export function HalftoneSculpture({ src, live = true }: { src: string; live?: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const [ok, setOk] = useState(false)
  const liveRef = useRef(live)
  liveRef.current = live

  useEffect(() => {
    const canvas = cv.current!
    const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true })
    if (!gl) return
    const sh = (type: number, s: string) => { const o = gl.createShader(type)!; gl.shaderSource(o, s); gl.compileShader(o); return o }
    const prog = gl.createProgram()!
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
    gl.useProgram(prog)
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const loc = gl.getAttribLocation(prog, 'p')
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)
    const u = (n: string) => gl.getUniformLocation(prog, n)
    const uRes = u('res'), uT = u('t'), uCell = u('cell'), uPtr = u('ptr')

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf = 0, ready = false, t0 = performance.now()
    const ptr = { x: .5, y: .5, tx: .5, ty: .5 }

    const size = () => {
      const dpr = Math.min(2, devicePixelRatio || 1)
      const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr)
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      gl.viewport(0, 0, w, h)
      gl.uniform2f(uRes, w, h)
      // ~4.4 CSS px pitch on large screens, a little coarser on phones so the dots stay visible
      gl.uniform1f(uCell, (canvas.clientWidth < 380 ? 4.2 : 4.6) * dpr)
    }
    const draw = (now: number) => {
      ptr.x += (ptr.tx - ptr.x) * .06; ptr.y += (ptr.ty - ptr.y) * .06
      gl.uniform1f(uT, reduced ? 4 : (now - t0) / 1000)
      gl.uniform2f(uPtr, ptr.x, ptr.y)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    const loop = (now: number) => {
      raf = 0
      if (!ready) return
      draw(now)
      if (!reduced && liveRef.current && !document.hidden) raf = requestAnimationFrame(loop)
    }
    const kick = () => { if (!raf && ready) raf = requestAnimationFrame(loop) }

    const img = new Image()
    img.decoding = 'async'
    img.src = src
    img.onload = () => {
      const tex = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      ready = true
      size()
      setOk(true)
      kick()
    }

    const ro = new ResizeObserver(() => { size(); kick() })
    ro.observe(canvas)
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      ptr.tx = (e.clientX - r.left) / r.width; ptr.ty = (e.clientY - r.top) / r.height
    }
    const onVis = () => kick()
    addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('visibilitychange', onVis)
    ;(canvas as HTMLCanvasElement & { __kick?: () => void }).__kick = kick
    return () => {
      cancelAnimationFrame(raf); ready = false
      ro.disconnect()
      removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVis)
      // no loseContext(): React may mount this effect again on the same canvas (StrictMode), and a lost context stays lost
      gl.deleteProgram(prog); gl.deleteBuffer(buf)
    }
  }, [src])

  // resume when the hero comes back on screen
  useEffect(() => {
    if (live) (cv.current as (HTMLCanvasElement & { __kick?: () => void }) | null)?.__kick?.()
  }, [live])

  return <canvas ref={cv} className={`ht-art${ok ? ' is-ready' : ''}`} aria-hidden="true" />
}
