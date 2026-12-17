import { useEffect, useRef, useState } from 'react'
import { introDone } from './Intro'

/*
  The hero sculpture in the same shape, redrawn like the reference recording (an image-generation loader):
  a dark graphite body made of a fine diagonal dot screen, with wide soft bands of light sweeping across it,
  so the dots brighten and fade in waves, each dot split very slightly into red, green and blue.

  Built to stay light:
  - the image is first shrunk on a 2D canvas to about two texels per dot, so the shader reads a tiny texture;
  - the canvas renders at most at 1.5× DPR and at ~30 fps, and only while the hero is on screen and the tab is visible;
  - nothing starts until the intro has finished and the browser is idle, so the first seconds of the site are untouched.
  If WebGL is missing or anything fails, the original image stays (it is underneath as the fallback).
  Reduced motion: one still frame.
*/
const VERT = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`
const FRAG = `precision mediump float;
varying vec2 v;
uniform sampler2D tex;
uniform vec2 res;
uniform float t;
uniform float cell;
uniform vec2 ptr;
const float A = .5236;
mat2 R(float a){ return mat2(cos(a), -sin(a), sin(a), cos(a)); }
float band(vec2 uv, vec2 dir, float k, float s){
  float w = .5 + .5 * sin(dot(uv, dir) * k - s);
  return w * w * w;
}
float light(vec2 uv){
  float s = t * .55;
  float l = .1;
  l += .75 * band(uv, vec2(.8, .6), 4.2, s);
  l += .45 * band(uv, vec2(-.5, .9), 3.1, s * .7 + 2.);
  l += .5 * exp(-6. * dot(uv - ptr, uv - ptr));
  return clamp(l, 0., 1.2);
}
float dotAt(vec2 px, vec2 c, float r){
  return 1. - smoothstep(r - .8, r + .6, length(px - c));
}
void main(){
  vec2 px = v * res;
  vec4 here = texture2D(tex, vec2(v.x, 1. - v.y));
  float a = here.a;
  if (a < .003) { gl_FragColor = vec4(0.); return; }
  vec2 q = R(A) * px / cell;
  vec2 c = R(-A) * ((floor(q) + .5) * cell);
  vec2 uv = c / res;
  vec4 s = texture2D(tex, vec2(uv.x, 1. - uv.y));
  float lum = dot(s.rgb / max(s.a, .001), vec3(.299, .587, .114));
  float b = light(uv) * (.12 + 1.25 * pow(lum, 1.6)) * smoothstep(.25, .9, s.a);
  float r = cell * .34;
  float off = cell * .07;
  vec3 dots = vec3(dotAt(px, c + vec2(off, 0.), r), dotAt(px, c, r), dotAt(px, c - vec2(off, 0.), r)) * b;
  vec3 base = vec3(.055, .058, .065);
  vec3 col = base + dots * vec3(.93, .95, 1.);
  float ea = smoothstep(.0, .75, a);
  gl_FragColor = vec4(min(col, vec3(1.)) * ea, ea);
}`

export function HalftoneSculpture({ src, live = true }: { src: string; live?: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const [ok, setOk] = useState(false)
  const liveRef = useRef(live)
  liveRef.current = live
  const kickRef = useRef<() => void>(() => {})

  useEffect(() => {
    const canvas = cv.current!
    let disposed = false
    let cleanup = () => {}

    const start = () => {
      if (disposed) return
      const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true, powerPreference: 'low-power' })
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
      const tex = gl.createTexture()

      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      let raf = 0, ready = false, lastDraw = 0
      const t0 = performance.now()
      const ptr = { x: .5, y: .5, tx: .5, ty: .5 }
      const img = new Image()
      img.decoding = 'async'

      // the image, shrunk to about two texels per dot: small to upload, cheap to sample, works on every GPU
      const upload = (cssW: number, cssH: number, cellCss: number) => {
        const tw = Math.max(32, Math.round(cssW / cellCss * 2)), th = Math.max(32, Math.round(cssH / cellCss * 2))
        const c2 = document.createElement('canvas')
        c2.width = tw; c2.height = th
        c2.getContext('2d')!.drawImage(img, 0, 0, tw, th)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c2)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      }
      const size = () => {
        const cssW = canvas.clientWidth, cssH = canvas.clientHeight
        if (!cssW || !cssH) return false
        const dpr = Math.min(1.5, devicePixelRatio || 1)
        const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr)
        const cellCss = cssW < 380 ? 4.6 : 5.2
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
        gl.viewport(0, 0, w, h)
        gl.uniform2f(uRes, w, h)
        gl.uniform1f(uCell, cellCss * dpr)
        upload(cssW, cssH, cellCss)
        return true
      }
      const draw = (now: number) => {
        ptr.x += (ptr.tx - ptr.x) * .08; ptr.y += (ptr.ty - ptr.y) * .08
        gl.uniform1f(uT, reduced ? 3 : (now - t0) / 1000)
        gl.uniform2f(uPtr, ptr.x, ptr.y)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      }
      const loop = (now: number) => {
        raf = 0
        if (!ready) return
        if (now - lastDraw >= 32) { draw(now); lastDraw = now }
        if (!reduced && liveRef.current && !document.hidden) raf = requestAnimationFrame(loop)
      }
      const kick = () => { if (!raf && ready) raf = requestAnimationFrame(loop) }
      kickRef.current = kick

      img.onload = () => {
        if (disposed || !size()) return
        ready = true
        draw(performance.now())
        setOk(true)
        kick()
      }
      img.src = src

      const ro = new ResizeObserver(() => {
        if (!ready && img.complete && img.naturalWidth && size()) { ready = true; setOk(true) }
        if (ready) { size(); draw(performance.now()) }
        kick()
      })
      ro.observe(canvas)
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== 'mouse') return
        const r = canvas.getBoundingClientRect()
        ptr.tx = (e.clientX - r.left) / r.width; ptr.ty = (e.clientY - r.top) / r.height
      }
      const onVis = () => kick()
      addEventListener('pointermove', onMove, { passive: true })
      document.addEventListener('visibilitychange', onVis)
      cleanup = () => {
        cancelAnimationFrame(raf); ready = false
        ro.disconnect()
        removeEventListener('pointermove', onMove)
        document.removeEventListener('visibilitychange', onVis)
        // no loseContext(): React may mount this again on the same canvas (StrictMode), and a lost context stays lost
        gl.deleteTexture(tex); gl.deleteProgram(prog); gl.deleteBuffer(buf)
      }
    }

    // wait for the intro, then for an idle moment, so the opening seconds stay smooth
    let idle = 0
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; cancelIdleCallback?: (id: number) => void }
    introDone.then(() => {
      if (disposed) return
      idle = w.requestIdleCallback ? w.requestIdleCallback(start, { timeout: 900 }) : window.setTimeout(start, 300)
    })
    return () => {
      disposed = true
      if (w.cancelIdleCallback) w.cancelIdleCallback(idle)
      clearTimeout(idle)
      cleanup()
    }
  }, [src])

  useEffect(() => { if (live) kickRef.current() }, [live])

  return <canvas ref={cv} className={`ht-art${ok ? ' is-ready' : ''}`} aria-hidden="true" />
}
