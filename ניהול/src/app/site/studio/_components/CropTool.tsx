'use client';
/* eslint-disable @next/next/no-img-element -- stored screenshots are signed/blob URLs; next/image does not apply */

import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useRef } from 'react';
import { laptopFit } from '@/studio/engine/laptop';
import { DEFAULT_CROP, type Capture, type Crop } from '../_lib/types';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Window (as fractions of the image) that the device screen shows for a crop. */
function windowOf(img: { width: number; height: number }, aspect: number, crop: Crop) {
  const fit = aspect > 1 && laptopFit(img.width, img.height, aspect, crop);
  if (fit) return { w: fit.w, h: fit.h, left: fit.x, top: fit.y };
  let w = 1;
  let h = img.width / aspect / img.height;
  if (h > 1) {
    h = 1;
    w = (img.height * aspect) / img.width;
  }
  w /= crop.zoom;
  h /= crop.zoom;
  return { w, h, left: (1 - w) * crop.x, top: (1 - h) * crop.y };
}

/** Drag the frame to move the shot, slider / wheel / buttons to scale it. */
export function CropTool({ capture, aspect, crop, onChange }: { capture: Capture; aspect: number; crop: Crop; onChange: (c: Crop) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; left: number; top: number } | null>(null);
  const win = windowOf(capture, aspect, crop);

  const moveTo = (left: number, top: number, w = win.w, h = win.h, zoom = crop.zoom) => {
    const l = clamp(left, 0, 1 - w);
    const t = clamp(top, 0, 1 - h);
    onChange({ x: 1 - w > 1e-6 ? l / (1 - w) : 0.5, y: 1 - h > 1e-6 ? t / (1 - h) : 0, zoom });
  };
  const setZoom = (zoom: number) => {
    const z = clamp(zoom, 1, 4);
    const next = windowOf(capture, aspect, { ...crop, zoom: z });
    moveTo(win.left + win.w / 2 - next.w / 2, win.top + win.h / 2 - next.h / 2, next.w, next.h, z);
  };

  return (
    <div className="mk-crop">
      <div
        ref={box}
        className="mk-crop__img"
        style={{ aspectRatio: `${capture.width} / ${capture.height}` }}
        tabIndex={0}
        role="group"
        aria-label="חיתוך והזזה: גרור את המסגרת, או השתמש בחיצים"
        onPointerDown={(e) => {
          box.current?.setPointerCapture(e.pointerId);
          drag.current = { px: e.clientX, py: e.clientY, left: win.left, top: win.top };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          const r = box.current?.getBoundingClientRect();
          if (!d || !r) return;
          moveTo(d.left + (e.clientX - d.px) / r.width, d.top + (e.clientY - d.py) / r.height);
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onWheel={(e) => {
          if (!e.shiftKey && !e.ctrlKey) return;
          e.preventDefault();
          setZoom(crop.zoom * (e.deltaY < 0 ? 1.08 : 0.92));
        }}
        onKeyDown={(e) => {
          const s = 0.03;
          const k: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] };
          const d = k[e.key];
          if (!d) return;
          e.preventDefault();
          moveTo(win.left + d[0], win.top + d[1]);
        }}
      >
        <img src={capture.src} alt="" draggable={false} />
        <div className="mk-crop__win" style={{ left: `${win.left * 100}%`, top: `${win.top * 100}%`, width: `${win.w * 100}%`, height: `${win.h * 100}%` }} />
      </div>
      <div className="mk-crop__bar">
        <button type="button" className="mk-icon" onClick={() => setZoom(crop.zoom - 0.25)} aria-label="הקטן" disabled={crop.zoom <= 1}>
          <Minus size={16} />
        </button>
        <input type="range" min={1} max={4} step={0.01} value={crop.zoom} onChange={(e) => setZoom(Number(e.target.value))} aria-label="קנה מידה" />
        <button type="button" className="mk-icon" onClick={() => setZoom(crop.zoom + 0.25)} aria-label="הגדל" disabled={crop.zoom >= 4}>
          <Plus size={16} />
        </button>
        <span className="mk-crop__zoom" dir="ltr">{Math.round(crop.zoom * 100)}%</span>
        <button type="button" className="mk-icon" onClick={() => onChange({ ...DEFAULT_CROP })} aria-label="איפוס חיתוך" title="איפוס">
          <RotateCcw size={15} />
        </button>
      </div>
    </div>
  );
}
