'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';

/**
 * Signature input. Draw with a finger or mouse (Pointer Events, touch-action: none, scaled for
 * devicePixelRatio) or, as an accessible alternative, type the name and use it as the signature image.
 * Reports a PNG data URL (or null while empty) through onChange.
 */
type Pt = { x: number; y: number };
const EXPORT_W = 720;
const EXPORT_H = 240;
const INK = '#0b0b0c';

export function SignaturePad({ typedName, onChange, disabled }: { typedName?: string; onChange: (dataUrl: string | null) => void; disabled?: boolean }) {
  const id = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Pt[][]>([]);
  const live = useRef<Pt[] | null>(null);
  const size = useRef({ w: 0, h: 0 });
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [typed, setTyped] = useState(typedName ?? '');
  const [ink, setInk] = useState(false);

  const paint = useCallback(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.current.w, size.current.h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = 2.6;
    const all = live.current ? [...strokes.current, live.current] : strokes.current;
    for (const s of all) {
      if (s.length === 1) {
        ctx.beginPath();
        ctx.arc(s[0]!.x, s[0]!.y, 1.4, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      s.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else {
          const prev = s[i - 1]!;
          ctx.quadraticCurveTo(prev.x, prev.y, (prev.x + p.x) / 2, (prev.y + p.y) / 2);
        }
      });
      ctx.stroke();
    }
  }, []);

  // Keep the backing store matched to the CSS size and the device pixel ratio.
  useEffect(() => {
    const el = wrap.current;
    const c = canvas.current;
    if (!el || !c) return;
    const fit = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      if (size.current.w && size.current.w !== w) {
        // Width changed (rotation/resize): rescale the strokes so the signature keeps its shape.
        const k = w / size.current.w;
        strokes.current = strokes.current.map((s) => s.map((p) => ({ x: p.x * k, y: p.y * (h / size.current.h) })));
      }
      size.current = { w, h };
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
      paint();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [paint, mode]);

  const exportDrawn = useCallback((): string | null => {
    if (!strokes.current.length) return null;
    const out = document.createElement('canvas');
    out.width = EXPORT_W;
    out.height = EXPORT_H;
    const ctx = out.getContext('2d')!;
    const kx = EXPORT_W / size.current.w;
    const ky = EXPORT_H / size.current.h;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.fillStyle = INK;
    ctx.lineWidth = 2.6 * Math.max(kx, 1);
    for (const s of strokes.current) {
      if (s.length === 1) {
        ctx.beginPath();
        ctx.arc(s[0]!.x * kx, s[0]!.y * ky, 1.4 * kx, 0, Math.PI * 2);
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      s.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x * kx, p.y * ky);
        else {
          const prev = s[i - 1]!;
          ctx.quadraticCurveTo(prev.x * kx, prev.y * ky, ((prev.x + p.x) / 2) * kx, ((prev.y + p.y) / 2) * ky);
        }
      });
      ctx.stroke();
    }
    return out.toDataURL('image/png');
  }, []);

  const exportTyped = useCallback((text: string): string | null => {
    const name = text.trim();
    if (name.length < 2) return null;
    const out = document.createElement('canvas');
    out.width = EXPORT_W;
    out.height = EXPORT_H;
    const ctx = out.getContext('2d')!;
    const family = getComputedStyle(document.body).getPropertyValue('--f-he').trim() || 'Heebo, sans-serif';
    let px = 84;
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = INK;
    do {
      ctx.font = `italic 500 ${px}px ${family}`;
      px -= 4;
    } while (ctx.measureText(name).width > EXPORT_W - 48 && px > 24);
    ctx.fillText(name, EXPORT_W / 2, EXPORT_H / 2);
    return out.toDataURL('image/png');
  }, []);

  useEffect(() => {
    if (mode === 'type') onChange(exportTyped(typed));
  }, [mode, typed, exportTyped, onChange]);

  const point = (e: React.PointerEvent): Pt => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    live.current = [point(e)];
    paint();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!live.current) return;
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    const r = canvas.current!.getBoundingClientRect();
    for (const ev of events) live.current.push({ x: ev.clientX - r.left, y: ev.clientY - r.top });
    paint();
  };
  const up = () => {
    if (!live.current) return;
    strokes.current.push(live.current);
    live.current = null;
    paint();
    setInk(true);
    onChange(exportDrawn());
  };
  const clear = () => {
    strokes.current = [];
    live.current = null;
    setInk(false);
    paint();
    onChange(null);
  };

  const switchMode = (m: 'draw' | 'type') => {
    if (m === mode) return;
    setMode(m);
    if (m === 'draw') onChange(strokes.current.length ? exportDrawn() : null);
  };

  return (
    <div className="agpad">
      <div className="agpad__tabs" role="group" aria-label="צורת החתימה">
        <button type="button" className="agpad__tab" aria-pressed={mode === 'draw'} onClick={() => switchMode('draw')} disabled={disabled}>ציור</button>
        <button type="button" className="agpad__tab" aria-pressed={mode === 'type'} onClick={() => switchMode('type')} disabled={disabled}>הקלדת שם במקום ציור</button>
      </div>

      {mode === 'draw' ? (
        <>
          <div className="agpad__box" ref={wrap}>
            <canvas
              ref={canvas}
              className="agpad__canvas"
              role="img"
              aria-label="אזור חתימה. אפשר לצייר חתימה באצבע או בעכבר, או לעבור להקלדת שם"
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
            />
            {!ink ? <span className="agpad__hint" aria-hidden>חתמו כאן באצבע או בעכבר</span> : null}
            <span className="agpad__line" aria-hidden />
          </div>
          <div className="agpad__row">
            <span className="agpad__status" role="status">{ink ? 'החתימה מוכנה' : 'עדיין אין חתימה'}</span>
            <button type="button" className="agb agb--ghost agb--sm" onClick={clear} disabled={disabled || !ink}>ניקוי</button>
          </div>
        </>
      ) : (
        <div className="agpad__typed">
          <label htmlFor={`${id}-typed`} className="agf__label">השם שיופיע כחתימה</label>
          <input id={`${id}-typed`} className="agf__input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="name" maxLength={120} disabled={disabled} />
          <div className="agpad__box agpad__box--static" aria-hidden>
            <span className="agpad__typedPreview">{typed.trim() || 'תצוגה מקדימה'}</span>
            <span className="agpad__line" />
          </div>
          <p className="agf__help">הטקסט יישמר כתמונת חתימה, בדיוק כמו חתימה מצוירת.</p>
        </div>
      )}
    </div>
  );
}
