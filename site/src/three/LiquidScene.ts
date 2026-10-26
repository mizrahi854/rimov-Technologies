import {
  Color,
  HalfFloatType,
  LinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  LinearSRGBColorSpace,
  Texture,
  TextureLoader,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";

/**
 * The approved hero form, rendered as a texture through a small fluid simulation.
 * A low-res velocity field is advected every frame; the pointer injects velocity,
 * and the image is sampled through that field, so the form smears like liquid
 * wherever the cursor drags across it, then settles back.
 * This is a 2D liquid distortion of the approved render — not a 3D model.
 */

const QUAD_VS = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// velocity field: self-advection, dissipation, and a gaussian splat at the pointer
const SIM_FS = /* glsl */ `
precision highp float;
uniform sampler2D uPrev;
uniform vec2 uPointer;
uniform vec2 uForce;
uniform float uAspect;
uniform float uRadius;
uniform float uDecay;
varying vec2 vUv;
void main() {
  vec2 v = texture2D(uPrev, vUv).xy;
  vec2 back = vUv - v * 0.012;
  vec2 adv = texture2D(uPrev, back).xy * uDecay;
  vec2 d = (vUv - uPointer) * vec2(uAspect, 1.0);
  float splat = exp(-dot(d, d) / uRadius);
  adv += uForce * splat;
  gl_FragColor = vec4(clamp(adv, -1.0, 1.0), 0.0, 1.0);
}`;

const VIEW_FS = /* glsl */ `
precision highp float;
uniform sampler2D uImage;
uniform sampler2D uVel;
uniform float uTime;
uniform float uAmp;
uniform vec2 uImgScale;
uniform vec3 uLime;
varying vec2 vUv;

vec4 img(vec2 uv) {
  // the image sits inside the canvas with a margin so smears can leave its bounds
  vec2 iuv = (uv - 0.5) / uImgScale + 0.5;
  if (iuv.x < 0.0 || iuv.x > 1.0 || iuv.y < 0.0 || iuv.y > 1.0) return vec4(0.0);
  return texture2D(uImage, iuv);
}

void main() {
  vec2 uv = vUv;
  float t = uTime;
  // slow, continuous liquid breathing
  vec2 flow = vec2(
    sin(uv.y * 5.0 + t * 0.55) + sin((uv.x + uv.y) * 7.0 - t * 0.4) * 0.5,
    cos(uv.x * 4.5 - t * 0.5) + cos((uv.x - uv.y) * 6.0 + t * 0.35) * 0.5
  ) * 0.0045 * uAmp;
  vec2 v = texture2D(uVel, uv).xy;
  float speed = length(v);
  vec2 disp = flow - v * 0.16;
  // slight chromatic split along the smear, pulled toward lime
  vec2 ca = v * 0.004;
  vec4 c = img(uv + disp);
  float r = img(uv + disp + ca).r;
  float b = img(uv + disp - ca).b;
  vec3 col = vec3(r, c.g, b);
  col = mix(col, col * 0.6 + uLime * 0.4, clamp(speed * 0.9, 0.0, 0.16) * c.a);
  gl_FragColor = vec4(col * c.a, c.a);
}`;

export type LiquidOptions = { src: string; dpr: number; reducedMotion: boolean; simSize: number };

export class LiquidScene {
  private renderer: WebGLRenderer;
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private simScene = new Scene();
  private viewScene = new Scene();
  private rtA: WebGLRenderTarget;
  private rtB: WebGLRenderTarget;
  private sim: ShaderMaterial;
  private view: ShaderMaterial;
  private geo = new PlaneGeometry(2, 2);
  private texture: Texture | null = null;
  private pointer = new Vector2(-10, -10);
  private lastPointer = new Vector2(-10, -10);
  private force = new Vector2();
  private hasPointer = false;
  private calm = 0;
  private calmTarget = 0;
  private raf = 0;
  private running = false;
  private last = 0;
  private time = 0;
  private inView = false;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private onVis = () => this.sync();
  private host: HTMLElement;
  private opts: LiquidOptions;
  private onReady?: () => void;

  constructor(host: HTMLElement, opts: LiquidOptions, onReady?: () => void) {
    this.host = host;
    this.opts = opts;
    this.onReady = onReady;
    this.renderer = new WebGLRenderer({ antialias: false, alpha: true, premultipliedAlpha: true });
    this.renderer.setPixelRatio(opts.dpr);
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    host.appendChild(this.renderer.domElement);

    const rtOpts = { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false };
    this.rtA = new WebGLRenderTarget(opts.simSize, opts.simSize, rtOpts);
    this.rtB = new WebGLRenderTarget(opts.simSize, opts.simSize, rtOpts);

    this.sim = new ShaderMaterial({
      vertexShader: QUAD_VS,
      fragmentShader: SIM_FS,
      uniforms: {
        uPrev: { value: this.rtA.texture },
        uPointer: { value: this.pointer },
        uForce: { value: this.force },
        uAspect: { value: 1 },
        uRadius: { value: 0.011 },
        uDecay: { value: 0.955 },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.view = new ShaderMaterial({
      vertexShader: QUAD_VS,
      fragmentShader: VIEW_FS,
      uniforms: {
        uImage: { value: null },
        uVel: { value: this.rtB.texture },
        uTime: { value: 0 },
        uAmp: { value: 1 },
        uImgScale: { value: new Vector2(0.84, 0.84) },
        uLime: { value: new Color("#d5ff3f") },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.simScene.add(new Mesh(this.geo, this.sim));
    this.viewScene.add(new Mesh(this.geo, this.view));

    new TextureLoader().load(opts.src, (tex) => {
      // sample raw sRGB values and write them straight out: no colour-space round trip
      tex.minFilter = LinearFilter;
      tex.generateMipmaps = false;
      this.texture = tex;
      this.view.uniforms.uImage.value = tex;
      this.resize();
      this.render();
      this.sync();
      this.onReady?.();
    });

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.io = new IntersectionObserver(([e]) => {
      this.inView = e.isIntersecting;
      this.sync();
    });
    this.io.observe(host);
    document.addEventListener("visibilitychange", this.onVis);
  }

  /** client coordinates of the pointer */
  setPointer(clientX: number, clientY: number) {
    if (this.opts.reducedMotion) return;
    const r = this.host.getBoundingClientRect();
    const x = (clientX - r.left) / r.width;
    const y = 1 - (clientY - r.top) / r.height;
    if (!this.hasPointer) {
      this.lastPointer.set(x, y);
      this.hasPointer = true;
    }
    this.pointer.set(x, y);
  }

  setCalm(calm: boolean) {
    this.calmTarget = calm ? 1 : 0;
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.sim.uniforms.uAspect.value = w / h;
    // keep the image's own aspect inside the canvas
    const img = this.texture?.image as { width: number; height: number } | undefined;
    if (img) {
      const ia = img.width / img.height;
      const ca = w / h;
      const s = 0.86;
      this.view.uniforms.uImgScale.value.set(ia > ca ? s : (s * ia) / ca, ia > ca ? (s * ca) / ia : s);
    }
    if (!this.running) this.render();
  }

  private sync() {
    const run = this.inView && !document.hidden && !this.opts.reducedMotion && !!this.texture;
    if (run && !this.running) {
      this.running = true;
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.tick);
    } else if (!run && this.running) {
      this.running = false;
      cancelAnimationFrame(this.raf);
    }
  }

  private tick = () => {
    if (!this.running) return;
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.calm += (this.calmTarget - this.calm) * Math.min(1, dt * 3);
    this.time += dt * (1 - this.calm * 0.75);
    this.view.uniforms.uTime.value = this.time;
    this.view.uniforms.uAmp.value = 1 - this.calm * 0.7;

    // pointer velocity → force, scaled so a quick drag gives a long smear
    this.force.set(this.pointer.x - this.lastPointer.x, this.pointer.y - this.lastPointer.y).multiplyScalar(14);
    if (this.force.length() > 1.4) this.force.setLength(1.4);
    this.lastPointer.copy(this.pointer);

    this.sim.uniforms.uPrev.value = this.rtA.texture;
    this.renderer.setRenderTarget(this.rtB);
    this.renderer.render(this.simScene, this.camera);
    this.renderer.setRenderTarget(null);
    [this.rtA, this.rtB] = [this.rtB, this.rtA];
    this.view.uniforms.uVel.value = this.rtA.texture;

    this.render();
    this.raf = requestAnimationFrame(this.tick);
  };

  private render() {
    this.renderer.render(this.viewScene, this.camera);
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.io.disconnect();
    document.removeEventListener("visibilitychange", this.onVis);
    this.rtA.dispose();
    this.rtB.dispose();
    this.sim.dispose();
    this.view.dispose();
    this.geo.dispose();
    this.texture?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2");
  } catch {
    return false;
  }
}
