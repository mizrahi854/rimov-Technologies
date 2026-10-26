import {
  ACESFilmicToneMapping,
  Clock,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  SRGBColorSpace,
  Vector2,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Procedural folded liquid sheet: three nested planes, folded like an accordion,
 * twisted and curled on the GPU, so the form reads as layered sheets rather than a blob.
 * Normals are rebuilt per-vertex from the deformation, so lighting follows the folds.
 */

const DEFORM_GLSL = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform vec2 uPointer;
attribute float aLayer;

// q: plane coords in [-1,1]^2. L: layer index (0 = outer).
// The sheet is wrapped ~220° around its long axis, folded like an accordion and
// twisted, so it has volume while its open seam shows the stacked layers.
vec3 sheet(vec2 q, float L) {
  float t = uTime;
  float a = q.x;
  float b = q.y;
  float taper = (1.0 - 0.38 * pow(abs(a), 2.2));
  float R = (0.78 + 0.18 * cos(a * 1.8 + 0.6 * sin(t * 0.21)) + 0.04 * sin(b * 1.6 + t * 0.27)) * taper;
  R -= L * 0.085 * taper;
  // folds run along the length of the form, so the twist turns them into long flowing ridges; phase drifts with time and pointer
  float ph = b * 4.4 + a * 0.7 + sin(a * 1.7 + t * 0.33 + uPointer.x * 0.6) * 1.1 + t * 0.24;
  float wave = sin(ph);
  float fold = sign(wave) * (1.0 - pow(1.0 - abs(wave), 1.7));
  R += (0.17 - L * 0.02) * fold * uAmp * taper;
  float th = b * (1.95 - L * 0.08) + 0.25 * sin(a * 1.3 + t * 0.18);
  float x = a * 1.22;
  float y = R * sin(th);
  float z = R * cos(th);
  // twist along the length makes the seam spiral, giving the long S-shaped flow
  float tw = 1.15 * a + 0.3 * sin(t * 0.15) + uPointer.y * 0.2;
  float c = cos(tw), s = sin(tw);
  return vec3(x, y * c - z * s, y * s + z * c);
}
`;

export type FoldOptions = {
  detail: number;
  dpr: number;
  reducedMotion: boolean;
};

export class FoldScene {
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(30, 1, 0.1, 50);
  private mesh: Mesh;
  private material: MeshPhysicalMaterial;
  private clock = new Clock(false);
  private uniforms = {
    uTime: { value: 8 },
    uAmp: { value: 1 },
    uPointer: { value: new Vector2() },
    uLime: { value: new Color("#d5ff3f") },
    uRim: { value: 0.8 },
  };
  private pointerTarget = new Vector2();
  private speed = 1;
  private speedTarget = 1;
  private raf = 0;
  private running = false;
  private elapsed = 8;
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private inView = false;
  private onVis = () => this.sync();

  private host: HTMLElement;
  private opts: FoldOptions;

  constructor(host: HTMLElement, opts: FoldOptions) {
    this.host = host;
    this.opts = opts;
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(opts.dpr);
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setClearColor(0x000000, 0);
    host.appendChild(this.renderer.domElement);

    const pmrem = new PMREMGenerator(this.renderer);
    const env = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(env, 0.035).texture;
    env.dispose();
    pmrem.dispose();

    this.material = new MeshPhysicalMaterial({
      color: new Color("#ffffff"),
      metalness: 1,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.1,
      side: DoubleSide,
    });
    this.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${DEFORM_GLSL}`)
        .replace(
          "#include <beginnormal_vertex>",
          /* glsl */ `
          float e = 0.004;
          vec3 p0 = sheet(position.xy, aLayer);
          vec3 pa = sheet(position.xy + vec2(e, 0.0), aLayer);
          vec3 pb = sheet(position.xy + vec2(0.0, e), aLayer);
          vec3 objectNormal = normalize(cross(pa - p0, pb - p0));
          `,
        )
        .replace("#include <begin_vertex>", "vec3 transformed = p0;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uLime;\nuniform float uRim;")
        .replace(
          "#include <opaque_fragment>",
          /* glsl */ `
          float fres = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
          float rim = smoothstep(0.42, 1.0, fres);
          outgoingLight = mix(outgoingLight, uLime * 1.05, rim * uRim);
          #include <opaque_fragment>
          `,
        );
    };

    // three nested sheets, merged into one draw call; aLayer tells the shader which is which
    const layers = [0, 1, 2].map((L) => {
      const g = new PlaneGeometry(2, 2, opts.detail * 2, Math.round(opts.detail * 1.4));
      g.setAttribute("aLayer", new Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(L), 1));
      return g;
    });
    const geo = mergeGeometries(layers)!;
    layers.forEach((g) => g.dispose());
    this.mesh = new Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.rotation.set(0.35, -0.3, 0.5);
    this.scene.add(this.mesh);
    this.camera.position.set(0, 0, 5.7);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.io = new IntersectionObserver(([entry]) => {
      this.inView = entry.isIntersecting;
      this.sync();
    });
    this.io.observe(host);
    document.addEventListener("visibilitychange", this.onVis);
    this.resize();
    this.render();
  }

  /** -1..1 pointer, relative to the viewport */
  setPointer(x: number, y: number) {
    if (this.opts.reducedMotion) return;
    this.pointerTarget.set(x, y);
  }

  /** calm: the form slows and flattens, e.g. while someone is typing in the form */
  setCalm(calm: boolean) {
    this.speedTarget = calm ? 0.25 : 1;
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.host;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the form filling the frame whatever the aspect
    this.camera.position.z = w / h < 1 ? 5.7 / (w / h) ** 0.85 : 5.7;
    this.camera.updateProjectionMatrix();
    if (!this.running) this.render();
  }

  private sync() {
    const shouldRun = this.inView && !document.hidden && !this.opts.reducedMotion;
    if (shouldRun && !this.running) {
      this.running = true;
      this.clock.start();
      this.raf = requestAnimationFrame(this.tick);
    } else if (!shouldRun && this.running) {
      this.running = false;
      this.clock.stop();
      cancelAnimationFrame(this.raf);
    }
  }

  private tick = () => {
    if (!this.running) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.speed += (this.speedTarget - this.speed) * Math.min(1, dt * 2.5);
    this.elapsed += dt * this.speed;
    this.uniforms.uTime.value = this.elapsed;
    this.uniforms.uAmp.value = 0.55 + 0.45 * this.speed;
    const p = this.uniforms.uPointer.value;
    p.lerp(this.pointerTarget, Math.min(1, dt * 2.2));
    this.mesh.rotation.y = -0.3 + p.x * 0.28 + Math.sin(this.elapsed * 0.21) * 0.08;
    this.mesh.rotation.x = 0.35 - p.y * 0.2 + Math.cos(this.elapsed * 0.17) * 0.05;
    this.mesh.position.y = -0.08 + Math.sin(this.elapsed * 0.5) * 0.06;
    this.mesh.position.x = 0.12;
    this.render();
    this.raf = requestAnimationFrame(this.tick);
  };

  private render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.io.disconnect();
    document.removeEventListener("visibilitychange", this.onVis);
    this.mesh.geometry.dispose();
    this.material.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

export function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
