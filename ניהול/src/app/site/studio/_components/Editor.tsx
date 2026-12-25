'use client';
/* eslint-disable @next/next/no-img-element -- stored screenshots are signed/blob URLs; next/image does not apply */

import { ArrowDownToLine, Crop as CropIcon, ImagePlus, Loader2, Plus, Repeat2, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { StudioError, deleteCustomTemplate, templatePreviewUrl, uploadCapture } from '../_lib/api';
import { withTemplate } from '../_lib/compose-plan';
import { DEFAULT_CROP, GREY, SCREEN_ASPECT, deviceOf, errText, type Capture, type Comp, type JobDto, type TemplateMeta } from '../_lib/types';
import { CropTool } from './CropTool';
import { TemplateMaker } from './TemplateMaker';
import { useMockupPreview } from './preview';

/** Plates that suit most sites; the first choice is always the site's own colour. */
const PLATES = ['#f5b83d', '#ff5a1f', '#d8c3a5', '#2458e6', '#cdc1ff', '#1f6b4f', '#24345f', '#1b1b1f'];

const KIND_LABEL = { laptop: 'מקבוק', phone: 'אייפון' } as const;

export function Editor({
  job, templates, onTemplates, comp, onChange, onClose, onJob, onDownload, busy,
}: {
  job: JobDto;
  templates: TemplateMeta[];
  onTemplates: (update: (ts: TemplateMeta[]) => TemplateMeta[]) => void;
  comp: Comp;
  onChange: (c: Comp) => void;
  onClose: () => void;
  onJob: (j: JobDto) => void;
  onDownload: (c: Comp, f: 'png' | 'webp') => void;
  busy: string | null;
}) {
  const tpl = templates.find((t) => t.id === comp.templateId)!;
  const [main, ...siteMore] = job.colors ?? [];
  const { url, loading, error } = useMockupPreview(job.id, comp, 160);
  const [pickFor, setPickFor] = useState<string | null>(null);
  const [cropFor, setCropFor] = useState<string | null>(null);
  const [making, setMaking] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (making) return;
      if (pickFor) setPickFor(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, pickFor, making]);

  const setSlot = (screenId: string, patch: Partial<Comp['slots'][string]>) =>
    onChange({ ...comp, slots: { ...comp.slots, [screenId]: { ...comp.slots[screenId]!, ...patch } } });

  return (
    <div className="mk-modal" role="dialog" aria-modal="true" aria-label="עריכת הדמיה">
      <div className="mk-editor">
        <header className="mk-editor__top">
          <div>
            <span className="mk-eyebrow">עריכת הדמיה</span>
            <h2>{tpl.name}</h2>
          </div>
          <div className="mk-editor__actions">
            <button className="mk-btn mk-btn--ghost" onClick={() => onDownload(comp, 'webp')} disabled={!!busy}><ArrowDownToLine size={16} /> WebP</button>
            <button className="mk-btn" onClick={() => onDownload(comp, 'png')} disabled={!!busy}>
              {busy ? <Loader2 size={16} className="mk-spin" /> : <ArrowDownToLine size={16} />} הורדה PNG
            </button>
            <button ref={closeRef} className="mk-icon mk-icon--lg" onClick={onClose} aria-label="סגור"><X size={20} /></button>
          </div>
        </header>

        <div className="mk-editor__body">
          <div className="mk-stage" aria-busy={loading}>
            {url && <img src={url} alt={`הדמיה: ${tpl.name}`} className="mk-stage__img" />}
            {(loading || !url) && <div className="mk-stage__load"><Loader2 className="mk-spin" size={22} /> מרכיב…</div>}
            {error && <div className="mk-stage__err">ההרכבה נכשלה. נסה לשנות משהו או לסגור ולפתוח שוב.</div>}
          </div>

          <aside className="mk-side">
            <section>
              <h3>תבנית</h3>
              <div className="mk-tplstrip">
                {templates.map((t) => {
                  const btn = (
                    <button
                      key={t.id}
                      className="mk-tplthumb"
                      aria-pressed={t.id === comp.templateId}
                      onClick={() => onChange(withTemplate(job, comp, tpl, t))}
                      title={t.name}
                    >
                      <img src={templatePreviewUrl(t.id)} alt={t.name} loading="lazy" data-tall={t.height > t.width || undefined} />
                    </button>
                  );
                  if (!t.custom) return btn;
                  return (
                    <div key={t.id} className="mk-tplwrap">
                      {btn}
                      <button
                        className="mk-tpldel"
                        aria-label={`מחק את התבנית ${t.name}`}
                        title="מחיקת התבנית"
                        onClick={async () => {
                          if (!window.confirm(`למחוק את התבנית "${t.name}"? לא ניתן לבטל.`)) return;
                          try { await deleteCustomTemplate(t.id); } catch { return; }
                          if (t.id === comp.templateId) {
                            const first = templates.find((x) => x.id !== t.id)!;
                            onChange(withTemplate(job, comp, tpl, first));
                          }
                          onTemplates((ts) => ts.filter((x) => x.id !== t.id));
                        }}
                      ><Trash2 size={12} /></button>
                    </div>
                  );
                })}
                <button className="mk-tplthumb mk-tplthumb--add" onClick={() => setMaking(true)}>
                  <Plus size={16} />
                  תבנית מהתמונה שלי
                </button>
              </div>
            </section>

            {tpl.plate && (
              <section>
                <h3>צבע רקע</h3>
                <div className="mk-plates">
                  <button className="mk-btn mk-btn--sm mk-btn--ghost" aria-pressed={comp.background === GREY} onClick={() => onChange({ ...comp, background: GREY })}>אפור</button>
                  {/* sessions scanned before the site's colours were saved take the strongest colour of the picture */}
                  <button className="mk-btn mk-btn--sm mk-btn--ghost" aria-pressed={comp.background === main} onClick={() => onChange({ ...comp, background: main })}>
                    {main && <i className="mk-plate__dot" style={{ background: main }} aria-hidden />}הצבע הראשי מהאתר
                  </button>
                </div>
                <div className="mk-plates">
                  {siteMore.map((c) => (
                    <button key={c} className="mk-plate" style={{ background: c }} title="עוד צבע מהאתר" aria-label={`צבע מהאתר ${c}`} aria-pressed={comp.background === c} onClick={() => onChange({ ...comp, background: c })} />
                  ))}
                  {PLATES.filter((c) => !job.colors?.includes(c)).map((c) => (
                    <button key={c} className="mk-plate" style={{ background: c }} aria-label={`רקע ${c}`} aria-pressed={comp.background === c} onClick={() => onChange({ ...comp, background: c })} />
                  ))}
                  <label className="mk-plate mk-plate--own" title="צבע אחר">
                    <Plus size={14} aria-hidden />
                    <input type="color" aria-label="צבע רקע אחר" value={comp.background ?? '#f5b83d'} onChange={(e) => onChange({ ...comp, background: e.target.value })} />
                  </label>
                </div>
              </section>
            )}

            <section>
              <h3>מסכים</h3>
              <ul className="mk-slots">
                {tpl.screens.map((s, i) => {
                  const slot = comp.slots[s.id];
                  const cap = job.captures.find((c) => c.id === slot?.captureId);
                  return (
                    <li key={s.id} className="mk-slot">
                      <div className="mk-slot__row">
                        <div className="mk-slot__thumb" data-kind={s.kind}>
                          {cap && <img src={cap.src} alt="" />}
                        </div>
                        <div className="mk-slot__meta">
                          <b>{KIND_LABEL[s.kind]}{tpl.screens.filter((x) => x.kind === s.kind).length > 1 ? ` ${tpl.screens.filter((x) => x.kind === s.kind).indexOf(s) + 1}` : ''}</b>
                          <span>{cap ? cap.label : 'לא נבחר צילום'}</span>
                          <small>{i + 1} · {s.kind === 'laptop' ? 'דסקטופ' : 'מובייל'}</small>
                        </div>
                      </div>
                      <div className="mk-slot__btns">
                        <button className="mk-btn mk-btn--sm mk-btn--ghost" onClick={() => setPickFor(s.id)}><Repeat2 size={14} /> החלף צילום</button>
                        <button className="mk-btn mk-btn--sm mk-btn--ghost" aria-pressed={cropFor === s.id} onClick={() => setCropFor(cropFor === s.id ? null : s.id)}><CropIcon size={14} /> חיתוך והזזה</button>
                      </div>
                      {cropFor === s.id && cap && slot && (
                        <CropTool capture={cap} aspect={SCREEN_ASPECT[s.kind]} crop={slot.crop ?? DEFAULT_CROP} onChange={(crop) => setSlot(s.id, { crop })} />
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
            <p className="mk-note">התוכן בתוך המכשירים הוא צילום מסך אמיתי של האתר. המערכת לא משנה אותו.</p>
          </aside>
        </div>
      </div>

      {making && (
        <TemplateMaker
          onClose={() => setMaking(false)}
          onCreated={(t) => {
            onTemplates((ts) => [...ts, t]);
            onChange(withTemplate(job, comp, tpl, t));
            setMaking(false);
          }}
        />
      )}

      {pickFor && (
        <Picker
          job={job}
          device={deviceOf(tpl.screens.find((s) => s.id === pickFor)!.kind)}
          current={comp.slots[pickFor]?.captureId}
          onClose={() => setPickFor(null)}
          onJob={onJob}
          onPick={(id) => {
            setSlot(pickFor, { captureId: id, crop: { ...DEFAULT_CROP } });
            setPickFor(null);
          }}
        />
      )}
    </div>
  );
}

function Picker({
  job, device, current, onPick, onClose, onJob,
}: { job: JobDto; device: 'desktop' | 'mobile'; current?: string; onPick: (id: string) => void; onClose: () => void; onJob: (j: JobDto) => void }) {
  const [err, setErr] = useState('');
  const [up, setUp] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const list: Capture[] = job.captures.filter((c) => c.device === device);

  return (
    <div className="mk-modal mk-modal--top" role="dialog" aria-modal="true" aria-label="בחירת צילום" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="mk-picker">
        <header>
          <h3>בחר צילום · {device === 'desktop' ? 'דסקטופ' : 'מובייל'}</h3>
          <button className="mk-icon" onClick={onClose} aria-label="סגור"><X size={18} /></button>
        </header>
        <div className="mk-picker__grid" data-device={device}>
          <button className="mk-uploadtile" onClick={() => file.current?.click()} disabled={up}>
            {up ? <Loader2 size={22} className="mk-spin" /> : <Upload size={22} />}
            <span>העלאת צילום משלך</span>
            <small>JPG · PNG · WebP, כל גודל</small>
          </button>
          <input
            ref={file}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              setUp(true);
              setErr('');
              try {
                const r = await uploadCapture(job.id, device, f);
                onJob(r.job);
                onPick(r.captureId);
              } catch (x) {
                setErr(errText(x instanceof StudioError ? x.code : ''));
              } finally {
                setUp(false);
              }
            }}
          />
          {list.map((c) => (
            <button key={c.id} className="mk-pick" aria-pressed={c.id === current} onClick={() => onPick(c.id)}>
              <img src={c.src} alt="" loading="lazy" />
              <span>{c.label}</span>
            </button>
          ))}
        </div>
        {err && <p className="mk-error" role="alert">{err}</p>}
        {!list.length && <p className="mk-note"><ImagePlus size={14} /> אין עדיין צילומים למכשיר הזה.</p>}
      </div>
    </div>
  );
}
