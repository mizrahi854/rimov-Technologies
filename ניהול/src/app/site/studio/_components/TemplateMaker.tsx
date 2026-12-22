'use client';
/* eslint-disable @next/next/no-img-element -- a local blob preview of the user's own photo */

import { ImagePlus, Loader2, RotateCcw, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { StudioError, createCustomTemplate } from '../_lib/api';
import { errText, type TemplateMeta } from '../_lib/types';

type P = [number, number];
const STEPS = ['שמאל־למעלה', 'ימין־למעלה', 'ימין־למטה', 'שמאל־למטה'];

/** Orders four clicked points as TL, TR, BR, BL whatever order they were clicked in. */
function orderQuad(pts: P[]): P[] {
  const cx = pts.reduce((s, p) => s + p[0], 0) / 4;
  const cy = pts.reduce((s, p) => s + p[1], 0) / 4;
  const byAngle = [...pts].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  const start = byAngle.reduce((best, p, i) => (p[0] + p[1] < byAngle[best]![0] + byAngle[best]![1] ? i : best), 0);
  return [0, 1, 2, 3].map((i) => byAngle[(start + i) % 4]!);
}

/** "Template from my photo": upload a photo of a device, mark the four corners of its screen. */
export function TemplateMaker({ onClose, onCreated }: { onClose: () => void; onCreated: (t: TemplateMeta) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState('');
  const [pts, setPts] = useState<P[]>([]);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'phone' | 'laptop'>('phone');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const stage = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, busy]);
  useEffect(() => () => { if (src) URL.revokeObjectURL(src); }, [src]);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (!/^image\/(png|jpe?g|webp|avif|heic|heif)$/.test(f.type)) { setErr(errText('bad_image')); return; }
    setErr('');
    setFile(f);
    setPts([]);
    setName((n) => n || f.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 30));
    setSrc(URL.createObjectURL(f));
  };

  const at = (e: React.PointerEvent): P => {
    const r = stage.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };

  const down = (e: React.PointerEvent) => {
    if (pts.length >= 4 || drag.current !== null) return;
    setPts((p) => [...p, at(e)]);
  };
  const move = (e: React.PointerEvent) => {
    const i = drag.current;
    if (i === null) return;
    const q = at(e);
    setPts((p) => p.map((x, k) => (k === i ? q : x)));
  };
  const up = () => { drag.current = null; };

  const save = async () => {
    if (!file || pts.length !== 4) return;
    setBusy(true);
    setErr('');
    try {
      const t = await createCustomTemplate(file, name.trim() || 'התבנית שלי', kind, orderQuad(pts));
      onCreated(t);
    } catch (x) {
      setErr(errText(x instanceof StudioError ? x.code : ''));
      setBusy(false);
    }
  };

  const shown = pts.length === 4 ? orderQuad(pts) : pts;
  const poly = shown.map((p) => `${p[0]},${p[1]}`).join(' ');

  return (
    <div className="mk-modal mk-modal--top" role="dialog" aria-modal="true" aria-label="תבנית מהתמונה שלי" onClick={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="mk-tm">
        <header>
          <div>
            <span className="mk-eyebrow">תבנית חדשה</span>
            <h3>תבנית מהתמונה שלי</h3>
          </div>
          <button className="mk-icon" onClick={onClose} disabled={busy} aria-label="סגור"><X size={18} /></button>
        </header>

        {!file ? (
          <button className="mk-uploadtile mk-tm__drop" onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
            <ImagePlus size={26} />
            <span>בחר תמונה של מכשיר</span>
            <small>טלפון ביד, לפטופ על שולחן, כל זווית · JPG · PNG · WebP</small>
          </button>
        ) : (
          <>
            <p className="mk-tm__step" aria-live="polite">
              {pts.length < 4 ? <>לחץ על פינה {pts.length + 1} מתוך 4 של המסך: <b>{STEPS[pts.length]}</b>. אפשר לסמן בכל סדר.</> : <>הפינות סומנו. אפשר לגרור כל נקודה לדיוק, ואז לשמור.</>}
            </p>
            <div className="mk-tm__stage" ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} data-done={pts.length === 4}>
              <img src={src} alt="התמונה שלך" draggable={false} />
              <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
                {shown.length > 1 && <polygon points={poly} className="mk-tm__poly" vectorEffect="non-scaling-stroke" />}
              </svg>
              {shown.map((p, i) => (
                <button key={i} className="mk-tm__pt" style={{ left: `${p[0] * 100}%`, top: `${p[1] * 100}%` }}
                  onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); drag.current = pts.indexOf(p) >= 0 ? pts.indexOf(p) : i; }}
                  aria-label={`פינה ${i + 1}`}>
                  {pts.length === 4 ? STEPS[i]!.replace('־', ' ').split(' ').map((w) => w[0]).join('') : i + 1}
                </button>
              ))}
            </div>

            <div className="mk-tm__form">
              <label className="mk-tm__lbl">שם התבנית
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="למשל: אייפון ביד" />
              </label>
              <div className="mk-seg" role="tablist" aria-label="סוג המכשיר">
                <button role="tab" aria-selected={kind === 'phone'} onClick={() => setKind('phone')}>אייפון · צילום מובייל</button>
                <button role="tab" aria-selected={kind === 'laptop'} onClick={() => setKind('laptop')}>מקבוק · צילום דסקטופ</button>
              </div>
            </div>
            <p className="mk-note">התוכן שיופיע על המסך הוא צילום מסך אמיתי של האתר. התמונה שלך נשארת כמסגרת, והמסך שבה מוחלף.</p>
            {err && <p className="mk-error" role="alert">{err}</p>}
            <div className="mk-tm__actions">
              <button className="mk-btn mk-btn--ghost" onClick={() => { setPts([]); setErr(''); }} disabled={busy || !pts.length}><RotateCcw size={15} /> סמן מחדש</button>
              <button className="mk-btn mk-btn--ghost" onClick={() => input.current?.click()} disabled={busy}>תמונה אחרת</button>
              <button className="mk-btn mk-btn--primary" onClick={save} disabled={busy || pts.length !== 4}>
                {busy ? <Loader2 size={16} className="mk-spin" /> : null} שמור תבנית
              </button>
            </div>
          </>
        )}
        {!file && err && <p className="mk-error" role="alert">{err}</p>}
        <input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/heic" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
    </div>
  );
}
