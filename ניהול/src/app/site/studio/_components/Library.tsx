'use client';
/* eslint-disable @next/next/no-img-element -- stored screenshots are signed/blob URLs; next/image does not apply */

import { Crosshair, FilePlus2, Globe, Loader2, MousePointer2, Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { StudioError, captureRegions } from '../_lib/api';
import { errText, type Capture, type Device, type JobDto } from '../_lib/types';

const VIEWPORT_W = { desktop: 1440, mobile: 390 } as const;

/** Site preview with the detected sections, region capture, inner pages, and every saved screenshot. */
export function Library({
  job, onJob, onCreateFrom, onScanPage, busy,
}: {
  job: JobDto;
  onJob: (j: JobDto) => void;
  onCreateFrom: (c: Capture) => void;
  onScanPage: (url: string) => void;
  busy: boolean;
}) {
  const [device, setDevice] = useState<Device>('desktop');
  const [regionMode, setRegionMode] = useState(false);
  const [drag, setDrag] = useState<{ a: number; b: number } | null>(null);
  const [region, setRegion] = useState<{ y: number; h: number } | null>(null);
  const [shooting, setShooting] = useState(false);
  const [err, setErr] = useState('');
  const [flash, setFlash] = useState('');
  const img = useRef<HTMLDivElement>(null);

  const ov = job.overview[device];
  const ovUrl = job.overviewUrls[device];
  const sections = job.sections.filter((s) => s.device === device);
  const caps = job.captures.filter((c) => c.device === device && c.kind !== 'backdrop');

  const toCss = (clientY: number) => {
    const r = img.current!.getBoundingClientRect();
    return Math.max(0, ((clientY - r.top) / r.width) * VIEWPORT_W[device]);
  };

  const shoot = async (y: number, h?: number) => {
    setShooting(true);
    setErr('');
    try {
      const r = await captureRegions(job.id, [{ device, y, height: h, label: h ? 'אזור שנבחר' : 'מסך נבחר' }]);
      onJob(r.job);
      setRegion(null);
    } catch (e) {
      setErr(errText(e instanceof StudioError ? e.code : ''));
    } finally {
      setShooting(false);
    }
  };

  return (
    <div className="mk-lib">
      <div className="mk-lib__head">
        <div className="mk-seg" role="tablist" aria-label="מכשיר">
          {(['desktop', 'mobile'] as Device[]).map((d) => (
            <button key={d} role="tab" aria-selected={device === d} onClick={() => { setDevice(d); setRegion(null); setDrag(null); }}>
              {d === 'desktop' ? 'דסקטופ' : 'מובייל'}
              <small dir="ltr">{job.captures.filter((c) => c.device === d && c.kind !== 'backdrop').length}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="mk-lib__cols">
        {ov && ovUrl && (
          <div className="mk-overview">
            <div className="mk-overview__tools">
              <button className="mk-btn mk-btn--sm mk-btn--ghost" aria-pressed={regionMode} onClick={() => { setRegionMode(!regionMode); setRegion(null); }}>
                <Crosshair size={14} /> בחר אזור ידנית
              </button>
              {region && (
                <button className="mk-btn mk-btn--sm" disabled={shooting || busy} onClick={() => shoot(Math.round(region.y), Math.round(region.h))}>
                  {shooting ? <Loader2 size={14} className="mk-spin" /> : <Plus size={14} />} צלם את האזור
                </button>
              )}
            </div>
            <div
              ref={img}
              className="mk-overview__img"
              data-region={regionMode}
              style={{ aspectRatio: `${ov.width} / ${ov.height}` }}
              onPointerDown={(e) => {
                if (!regionMode) return;
                img.current?.setPointerCapture(e.pointerId);
                const y = toCss(e.clientY);
                setDrag({ a: y, b: y });
                setRegion(null);
              }}
              onPointerMove={(e) => drag && setDrag({ a: drag.a, b: toCss(e.clientY) })}
              onPointerUp={() => {
                if (!drag) return;
                const y0 = Math.min(drag.a, drag.b);
                const h = Math.abs(drag.b - drag.a);
                setDrag(null);
                if (h > 120) setRegion({ y: y0, h: Math.min(h, 6000) });
              }}
            >
              <img src={ovUrl} alt={`תצוגה מקדימה של האתר – ${device === 'desktop' ? 'דסקטופ' : 'מובייל'}`} draggable={false} />
              {sections.map((s, i) => (
                <button
                  key={s.id}
                  className="mk-band"
                  style={{ top: `${((s.y * ov.scale) / ov.height) * 100}%`, height: `${(Math.min(s.blockHeight, 900) * ov.scale / ov.height) * 100}%` }}
                  onClick={(e) => { e.stopPropagation(); setFlash(s.captureId); document.getElementById(`cap-${s.captureId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => setFlash(''), 1400); }}
                  aria-label={`סקשן ${i + 1}: ${s.label}`}
                  tabIndex={regionMode ? -1 : 0}
                >
                  <span>{i + 1}</span>
                </button>
              ))}
              {(drag || region) && (() => {
                const y0 = drag ? Math.min(drag.a, drag.b) : region!.y;
                const h = drag ? Math.abs(drag.b - drag.a) : region!.h;
                return <div className="mk-sel" style={{ top: `${((y0 * ov.scale) / ov.height) * 100}%`, height: `${((h * ov.scale) / ov.height) * 100}%` }} />;
              })()}
            </div>
            <p className="mk-note">{regionMode ? <><MousePointer2 size={13} /> גרור על האתר כדי לסמן אזור לצילום.</> : 'הפסים הממוספרים הם הסקשנים שזוהו. לחיצה מציגה את הצילום שלהם.'}</p>
          </div>
        )}

        <div className="mk-caps">
          <div className="mk-caps__grid" data-device={device}>
            {caps.map((c) => (
              <article key={c.id} id={`cap-${c.id}`} className="mk-cap" data-flash={flash === c.id}>
                <div className="mk-cap__img">
                  <img src={c.src} alt={c.label} loading="lazy" />
                </div>
                <div className="mk-cap__meta">
                  <b title={c.label}>{c.label}</b>
                  <span dir="ltr">{c.kind === 'hero' ? 'HERO' : c.kind === 'upload' ? 'UPLOAD' : `${Math.round(c.y)}px`}</span>
                </div>
                <button className="mk-btn mk-btn--sm mk-btn--ghost" onClick={() => onCreateFrom(c)}><FilePlus2 size={14} /> צור הדמיה</button>
              </article>
            ))}
            {!caps.length && <p className="mk-note">אין עדיין צילומים למכשיר הזה.</p>}
          </div>
        </div>
      </div>

      {job.links.length > 0 && (
        <div className="mk-pages">
          <span className="mk-eyebrow"><Globe size={13} /> עמודים פנימיים</span>
          <div className="mk-pages__row">
            {job.links.map((l) => (
              <button key={l.href} className="mk-chip" disabled={busy} onClick={() => onScanPage(l.href)} title={l.href}>
                {l.label || new URL(l.href).pathname}
              </button>
            ))}
          </div>
        </div>
      )}
      {err && <p className="mk-error" role="alert">{err}</p>}
    </div>
  );
}
