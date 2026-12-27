'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { homographyFromPoints } from '@/studio/engine/homography';
import { laptopFit } from '@/studio/engine/laptop';
import { PHONE, phoneChrome, phoneLayout } from '@/studio/engine/phone';
import type { Layers } from '../_lib/api';
import type { Backdrop, Crop } from '../_lib/types';

/**
 * A mockup with moving parts, drawn in the browser: backdrop → frame → screens, each screen laid on its
 * corners and cut by its mask. Recording takes the canvas as it plays, so no server and no upload.
 */
export interface Source { video?: string; image?: string; crop: Crop; /** a site capture on a phone: gets a status bar */ framed?: boolean }
export interface VideoHandle { record: (onProgress: (p: number) => void) => Promise<{ blob: Blob; ext: 'mp4' | 'webm' }> }

const MAX_SECONDS = 60;
const VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const HEAD = 'precision highp float;uniform vec2 res;';
const AT = 'vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);';
// the picture covering the canvas; a small texture read many times over is a smooth, cheap blur
const BACK = `${HEAD}uniform sampler2D t;uniform vec4 win;uniform vec2 step_;void main(){${AT}vec2 uv=win.xy+px/res*win.zw;
vec4 c=vec4(0.);float total=0.;for(int i=-5;i<=5;i++){for(int j=-5;j<=5;j++){vec2 o=vec2(float(i),float(j));float w=exp(-dot(o,o)/8.);c+=texture2D(t,uv+o*step_)*w;total+=w;}}gl_FragColor=vec4(c.rgb/total,1.);}`;
const FRAME = `${HEAD}uniform sampler2D t;void main(){${AT}gl_FragColor=texture2D(t,px/res);}`;
const SCREEN = `${HEAD}uniform sampler2D t;uniform sampler2D m;uniform mat3 h;uniform vec4 win;void main(){${AT}
float a=clamp((texture2D(m,px/res).r-.5)*1.5+.5,0.,1.);if(a<=0.)discard;vec3 q=h*vec3(px,1.);vec2 uv=clamp(q.xy/q.z,0.,1.);
gl_FragColor=vec4(texture2D(t,win.xy+uv*win.zw).rgb,a);}`;

/** The crop window as fractions of the picture (the same rule as the server's). */
function windowOf(iw: number, ih: number, aspect: number, c: Crop): [number, number, number, number] {
  let w = iw, h = iw / aspect;
  if (h > ih) { h = ih; w = ih * aspect; }
  w /= c.zoom; h /= c.zoom;
  return [((iw - w) * c.x) / iw, ((ih - h) * c.y) / ih, w / iw, h / ih];
}

/** On a laptop: a wide picture or video keeps its full width; the window then runs past its edges, whose colours carry on. */
function screenWindow(kind: string, iw: number, ih: number, aspect: number, c: Crop): [number, number, number, number] {
  const f = kind === 'laptop' && laptopFit(iw, ih, aspect, c);
  return f ? [f.x, f.y - (f.before / f.height) * f.h, f.w, f.h / f.height] : windowOf(iw, ih, aspect, c);
}

const loadImage = async (src: string) => {
  const res = await fetch(src);
  if (!res.ok) throw new Error('image');
  return createImageBitmap(await res.blob());
};

/** The most common colour, in steps of 16 (as sharp's `dominant`). */
function dominant(d: Uint8ClampedArray) {
  const seen = new Map<number, number>();
  let best = 0, top = 0;
  for (let i = 0; i < d.length; i += 4) {
    const bin = ((d[i]! >> 4) << 8) | ((d[i + 1]! >> 4) << 4) | (d[i + 2]! >> 4);
    const n = (seen.get(bin) ?? 0) + 1;
    seen.set(bin, n);
    if (n > top) { top = n; best = bin; }
  }
  return `rgb(${((best >> 8) << 4) + 8},${(((best >> 4) & 15) << 4) + 8},${((best & 15) << 4) + 8})`;
}

/** The server's phoneImage, drawn on a canvas. */
async function framePhone(img: ImageBitmap, crop: Crop) {
  const k = 3, l = phoneLayout(img.width, img.height, crop.zoom);
  const [sx, sy, sw, sh] = windowOf(img.width, img.height, l.aspect, crop);
  const out = document.createElement('canvas');
  out.width = PHONE.w * k; out.height = PHONE.h * k;
  const g = out.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  const x = l.left * k, y = l.top * k, w = l.width * k, h = l.height * k;
  g.drawImage(img, sx * img.width, sy * img.height, sw * img.width, sh * img.height, x, y, w, h);
  // the edges carried outwards
  g.drawImage(out, x, y, w, 1, x, 0, w, y);
  g.fillStyle = dominant(g.getImageData(x, y + h - 2 * k, w, 2 * k).data);
  g.fillRect(x, y + h, w, out.height - y - h);
  if (x) g.drawImage(out, x, 0, 1, out.height, 0, 0, x, out.height);
  if (out.width - x - w) g.drawImage(out, x + w - 1, 0, 1, out.height, x + w, 0, out.width - x - w, out.height);
  const dark = (top: number) => {
    const d = g.getImageData(0, top, out.width, 20 * k).data;
    let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!;
    return sum / (d.length / 4) < 128;
  };
  const chrome = new Image();
  chrome.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(phoneChrome(dark(17 * k), dark((PHONE.h - 20) * k)))}`;
  await chrome.decode();
  g.drawImage(chrome, 0, 0, out.width, out.height);
  return createImageBitmap(out);
}

function loadVideo(src: string) {
  return new Promise<HTMLVideoElement>((resolve, reject) => {
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    v.onloadeddata = () => resolve(v);
    v.onerror = () => reject(new Error('video'));
    v.src = src;
  });
}

function shrink(img: ImageBitmap | HTMLVideoElement, w: number, h: number, into = document.createElement('canvas')) {
  into.width = w; into.height = h;
  const g = into.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  return into;
}

export const VideoStage = forwardRef<VideoHandle, { layers: Layers; screens: Record<string, Source>; backdrop?: { video?: string; image?: string; set: Backdrop } }>(
  function VideoStage({ layers, screens, backdrop }, ref) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const videos = useRef<HTMLVideoElement[]>([]);
    const [error, setError] = useState('');
    const [ready, setReady] = useState(false);
    const settings = useRef(backdrop?.set);
    useEffect(() => { settings.current = backdrop?.set; }, [backdrop?.set]);

    // crops and sliders are read live; only a different file rebuilds the scene
    const key = JSON.stringify([Object.entries(screens).map(([k, s]) => [k, s.video ?? s.image, s.crop]), backdrop && (backdrop.video ?? backdrop.image ?? 'sample')]);

    useEffect(() => {
      let stop = false, raf = 0;
      const el = canvas.current!;
      const gl = el.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
      if (!gl) { queueMicrotask(() => setError('הדפדפן לא תומך בהרכבת וידאו.')); return; }
      const { width: W, height: H } = layers;
      el.width = W; el.height = H;

      const program = (fs: string) => {
        const p = gl.createProgram()!;
        for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]] as const) {
          const s = gl.createShader(type)!;
          gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
        }
        gl.bindAttribLocation(p, 0, 'p');
        gl.linkProgram(p);
        gl.useProgram(p);
        gl.uniform2f(gl.getUniformLocation(p, 'res'), W, H);
        return p;
      };
      const texture = (data?: TexImageSource) => {
        const t = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, t);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
        for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
        if (data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data);
        return t;
      };
      const upload = (t: WebGLTexture, data: TexImageSource) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, data); };

      (async () => {
        setReady(false); setError('');
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        const back = program(BACK), front = program(FRAME), scr = program(SCREEN);
        const vids: HTMLVideoElement[] = [];
        const video = async (src: string) => { const v = await loadVideo(src); vids.push(v); return v; };

        const baseTex = texture(await loadImage(layers.base));
        let bg: { src: ImageBitmap | HTMLVideoElement; small: HTMLCanvasElement; tex: WebGLTexture; w: number; h: number; drawn: boolean } | null = null;
        if (backdrop) {
          const src = backdrop.video ? await video(backdrop.video) : await loadImage(backdrop.image ?? layers.sample!);
          const [w, h] = src instanceof HTMLVideoElement ? [src.videoWidth, src.videoHeight] : [src.width, src.height];
          bg = { src, small: document.createElement('canvas'), tex: texture(), w, h, drawn: false };
        }
        const parts = [] as { tex: WebGLTexture; mask: WebGLTexture; h: Float32Array; win: [number, number, number, number]; video?: HTMLVideoElement }[];
        for (const s of layers.screens) {
          const source = screens[s.id];
          if (!source) continue;
          const H3 = homographyFromPoints(s.quad, [[0, 0], [1, 0], [1, 1], [0, 1]]);
          const h = new Float32Array([H3[0], H3[3], H3[6], H3[1], H3[4], H3[7], H3[2], H3[5], H3[8]]); // column order
          const mask = texture(await loadImage(s.matte));
          if (source.video) {
            const v = await video(source.video);
            parts.push({ tex: texture(), mask, h, win: screenWindow(s.kind, v.videoWidth, v.videoHeight, s.aspect, source.crop), video: v });
          } else if (source.image) {
            let img = await loadImage(source.image);
            if (source.framed) img = await framePhone(img, source.crop);
            const win = screenWindow(s.kind, img.width, img.height, s.aspect, source.framed ? { x: 0.5, y: 0.5, zoom: 1 } : source.crop);
            // shrunk to about its size on screen first, so fine text does not shimmer
            const [tl, tr] = s.quad as [[number, number], [number, number]];
            const edge = Math.hypot(tr[0] - tl[0], tr[1] - tl[1]) * 1.4;
            const k = Math.min(1, edge / (img.width * win[2]), 4096 / img.width, 4096 / img.height);
            parts.push({ tex: texture(shrink(img, Math.round(img.width * k), Math.round(img.height * k))), mask, h, win });
          }
        }
        if (stop) return;
        videos.current = vids;
        await Promise.all(vids.map((v) => v.play().catch(() => {})));
        setReady(true);

        const unit = (p: WebGLProgram, name: string, i: number) => gl.uniform1i(gl.getUniformLocation(p, name), i);
        const draw = () => {
          if (stop) return;
          gl.viewport(0, 0, W, H);
          gl.disable(gl.BLEND);
          if (bg) {
            const set = settings.current!;
            const moving = bg.src instanceof HTMLVideoElement;
            const size = set.blur < 1 ? W : Math.max(120, Math.round(W / (1 + set.blur / 5)));
            if (moving || !bg.drawn || bg.small.width !== Math.min(bg.w, size)) {
              const w = Math.min(bg.w, size);
              upload(bg.tex, shrink(bg.src, w, Math.max(1, Math.round((w * bg.h) / bg.w)), bg.small));
              bg.drawn = true;
            }
            gl.useProgram(back);
            const win = windowOf(bg.w, bg.h, W / H, set);
            gl.uniform4f(gl.getUniformLocation(back, 'win'), ...win);
            const sigma = set.blur * W * 0.0005; // canvas pixels, as the still picture is blurred
            gl.uniform2f(gl.getUniformLocation(back, 'step_'), (sigma / 2 / W) * win[2], (sigma / 2 / H) * win[3]);
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bg.tex); unit(back, 't', 0);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            gl.enable(gl.BLEND);
          }
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.useProgram(front);
          gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, baseTex); unit(front, 't', 0);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          gl.enable(gl.BLEND);
          gl.useProgram(scr);
          for (const p of parts) {
            gl.activeTexture(gl.TEXTURE0);
            if (p.video && p.video.readyState >= 2) upload(p.tex, p.video);
            else gl.bindTexture(gl.TEXTURE_2D, p.tex);
            gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, p.mask);
            unit(scr, 't', 0); unit(scr, 'm', 1);
            gl.uniformMatrix3fv(gl.getUniformLocation(scr, 'h'), false, p.h);
            gl.uniform4f(gl.getUniformLocation(scr, 'win'), ...p.win);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          }
          raf = requestAnimationFrame(draw);
        };
        draw();
      })().catch((e: Error) => { if (!stop) setError(e.message === 'video' ? 'הסרטון לא נפתח. נסו MP4 או MOV.' : 'ההרכבה נכשלה. סגרו ופתחו שוב.'); });

      return () => {
        stop = true;
        cancelAnimationFrame(raf);
        for (const v of videos.current) { v.pause(); v.removeAttribute('src'); v.load(); }
        videos.current = [];
      };
      // `screens` and `backdrop` are represented by `key`
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [layers, key]);

    useImperativeHandle(ref, () => ({
      async record(onProgress) {
        const vids = videos.current;
        if (!vids.length) throw new Error('video');
        // the screen's clip sets the length; a moving backdrop on its own sets it otherwise
        const lead = vids.find((v) => backdrop?.video !== v.src) ?? vids[0]!;
        const seconds = Math.min(MAX_SECONDS, Number.isFinite(lead.duration) ? lead.duration : 15);
        const mime = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m));
        if (!mime) throw new Error('record');
        for (const v of vids) { v.currentTime = 0; await v.play(); }
        const stream = canvas.current!.captureStream(30);
        const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12_000_000 });
        const chunks: Blob[] = [];
        rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
        const done = new Promise<void>((r) => { rec.onstop = () => r(); });
        rec.start(500);
        const t0 = performance.now();
        const tick = window.setInterval(() => onProgress(Math.min(1, (performance.now() - t0) / 1000 / seconds)), 250);
        await new Promise((r) => setTimeout(r, seconds * 1000));
        window.clearInterval(tick);
        rec.stop();
        await done;
        stream.getTracks().forEach((t) => t.stop());
        const ext = mime.startsWith('video/mp4') ? 'mp4' as const : 'webm' as const;
        return { blob: new Blob(chunks, { type: `video/${ext}` }), ext };
      },
    }), [backdrop?.video]);

    return (
      <>
        <canvas ref={canvas} className="mk-stage__img mk-stage__video" aria-label="תצוגה מקדימה של ההדמיה עם וידאו" />
        {!ready && !error && <div className="mk-stage__load">מכין את הווידאו…</div>}
        {error && <div className="mk-stage__err" role="alert">{error}</div>}
      </>
    );
  },
);
