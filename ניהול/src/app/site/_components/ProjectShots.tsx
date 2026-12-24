'use client';

import { Check, Loader2, Sparkles, Wand2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Sheet } from '@/app/references/_components/ui';
import { BASE_PATH } from '@/config/base-path';
import type { Data } from '@/lib/site/content';
import { siteFileUrl } from '@/lib/site/media-url';
import { getTemplates, renderFinal, renderPreview, scan, StudioError } from '../studio/_lib/api';
import { autoCompositions } from '../studio/_lib/compose-plan';
import { errText, type Comp, type JobDto } from '../studio/_lib/types';
import { useSiteUpload } from './media';

const MAX = 3;
type Shot = { src: string };
const shotsOf = (d: Data): Shot[] => (Array.isArray(d.shots) ? (d.shots as Shot[]).filter((s) => s && s.src) : []);

/**
 * For projects: the homepage card's images (up to 3), made from the real site with Mockup Studio,
 * and the project's name and description read from the site's own title and meta description.
 */
export function ProjectShots({ draft, onChange, notify }: { draft: Data; onChange: (d: Data) => void; notify: (text: string, error?: boolean) => void }) {
  const url = String(draft.url ?? '').trim();
  const shots = shotsOf(draft);
  const [open, setOpen] = useState(false);
  const [filling, setFilling] = useState(false);

  // latest draft for async work, and the last address already scanned (an existing project's URL is not rescanned on open)
  const latest = useRef(draft);
  useEffect(() => { latest.current = draft; });
  const scanned = useRef(url);

  /** Reads the whole site (home + inner pages) and fills the details. `overwrite` false = only empty fields. */
  const autofill = async (overwrite: boolean) => {
    const target = String(latest.current.url ?? '').trim();
    if (!target) return notify('קודם ממלאים את "קישור לאתר".', true);
    scanned.current = target;
    setFilling(true);
    try {
      const r = await fetch(`${BASE_PATH}/api/site/describe?url=${encodeURIComponent(target)}`);
      const d = (await r.json()) as { title?: string; summary?: string; field?: string; built?: string[]; scanned?: number; error?: string };
      if (!r.ok) throw new Error(d.error);
      const cur = latest.current;
      const empty = (v: unknown) => !(Array.isArray(v) ? v.length : String(v ?? '').trim());
      const put = (k: string, v: unknown) => (overwrite || empty(cur[k]) ? { [k]: v } : {});
      const next: Data = {
        ...cur,
        ...(d.title ? put('title', d.title) : {}),
        ...(d.summary ? put('summary', d.summary) : {}),
        ...(d.field ? put('field', d.field) : {}),
        ...(d.built?.length ? put('built', d.built) : {}),
        ...put('year', String(new Date().getFullYear())),
      };
      onChange(next);
      notify(`נסרקו ${d.scanned ?? 1} עמודים מהאתר ופרטי הפרויקט מולאו${overwrite ? '' : ' (רק שדות ריקים)'}. אפשר לערוך.`);
    } catch {
      notify('לא הצלחנו לקרוא את האתר. בדוק את הכתובת.', true);
    } finally {
      setFilling(false);
    }
  };

  // a new address typed or pasted: scan it by itself once typing stops
  useEffect(() => {
    if (!/^(https?:\/\/)?[^\s/]+\.[a-z\u0590-\u05ff]{2,}(\/\S*)?$/i.test(url) || url === scanned.current) return;
    const t = window.setTimeout(() => void autofill(false), 1100);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  return (
    <section className="g sect pshots" aria-labelledby="pshots-h">
      <div className="pshots__head">
        <div>
          <b id="pshots-h">כרטיס בדף הבית</b>
          <p>עד 3 תמונות מאחורי כרטיס הזכוכית. התוכן בתוך המכשירים הוא צילום אמיתי של האתר.</p>
        </div>
        <div className="pshots__actions">
          <button type="button" className="btn btn--glass btn--sm" onClick={() => void autofill(true)} disabled={filling || !url}>
            {filling ? <Loader2 size={15} className="spin" aria-hidden /> : <Wand2 size={15} aria-hidden />} מילוי מהאתר
          </button>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => setOpen(true)} disabled={!url}>
            <Sparkles size={15} aria-hidden /> יצירת הדמיות
          </button>
        </div>
      </div>
      {!url && <p className="pshots__hint">מדביקים את הקישור לאתר בשדה &quot;קישור לאתר&quot; למטה, והמערכת סורקת את האתר וממלאת את הפרטים לבד.</p>}

      <div className="pshots__fan" aria-label="תצוגה מקדימה של הכרטיס">
        {[0, 1, 2].map((i) => (
          <span key={i} className={`pshots__sheet pshots__sheet--${i}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {shots[i] ? <img src={siteFileUrl(shots[i]!.src)} alt="" /> : <i>{i + 1}</i>}
            {shots[i] && (
              <button type="button" className="pshots__rm" aria-label={`הסרת תמונה ${i + 1}`} onClick={() => onChange({ ...draft, shots: shots.filter((_, k) => k !== i) })}>
                <X size={13} aria-hidden />
              </button>
            )}
          </span>
        ))}
        <div className="pshots__glass">
          <b>{String(draft.title ?? '') || 'שם הפרויקט'}</b>
          <span>{String(draft.summary ?? '').split(/(?<=[.!?])\s/)[0] || 'תיאור קצר'}</span>
          <small dir="ltr">{String(draft.year ?? '')}</small>
        </div>
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="יצירת הדמיות מהאתר" labelId="pshots-sheet">
        {open && (
          <Generator
            url={url}
            room={MAX}
            onDone={(paths) => {
              onChange({ ...draft, shots: paths.slice(0, MAX).map((src) => ({ src })) });
              setOpen(false);
              notify('ההדמיות נוספו לפרויקט. שומרים ומפרסמים כדי שיופיעו באתר.');
            }}
          />
        )}
      </Sheet>
    </section>
  );
}

export function Generator({ url, room, onDone }: { url: string; room: number; onDone: (paths: string[]) => void }) {
  const [phase, setPhase] = useState<'scan' | 'pick' | 'save'>('scan');
  const [log, setLog] = useState('מתחיל…');
  const [error, setError] = useState('');
  const [job, setJob] = useState<JobDto | null>(null);
  const [comps, setComps] = useState<Comp[]>([]);
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [picked, setPicked] = useState<string[]>([]);
  const { upload } = useSiteUpload();
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    abort.current = ctrl;
    const urls: string[] = [];
    (async () => {
      try {
        const [templates, j] = await Promise.all([getTemplates(), scan(url, 'auto', setLog, undefined, ctrl.signal)]);
        const cs = autoCompositions(j, templates);
        setJob(j);
        setComps(cs);
        setPicked(cs.slice(0, room).map((c) => c.id));
        setPhase('pick');
        for (const c of cs) {
          if (ctrl.signal.aborted) return;
          const blob = await renderPreview(j.id, c, ctrl.signal).catch(() => null);
          if (!blob) continue;
          const u = URL.createObjectURL(blob);
          urls.push(u);
          setPreviews((p) => ({ ...p, [c.id]: u }));
        }
      } catch (x) {
        if (!ctrl.signal.aborted) setError(errText(x instanceof StudioError ? x.code : ''));
      }
    })();
    return () => {
      ctrl.abort();
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [url, room]);

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= room ? p : [...p, id]));

  const save = async () => {
    if (!job) return;
    setPhase('save');
    setError('');
    try {
      const paths: string[] = [];
      for (const id of picked) {
        const c = comps.find((x) => x.id === id)!;
        setLog(`שומר הדמיה ${paths.length + 1} מתוך ${picked.length}…`);
        const r = await renderFinal(job.id, c, 2, 'webp');
        const blob = await fetch(r.url).then((x) => x.blob());
        const f = await upload(new File([blob], `mockup-${new URL(job.url).hostname}-${paths.length + 1}.webp`, { type: 'image/webp' }));
        if (!f) throw new Error('upload');
        paths.push(f.path);
      }
      onDone(paths);
    } catch {
      setError('השמירה נכשלה. נסה שוב.');
      setPhase('pick');
    }
  };

  if (error && phase === 'scan') return <div className="pgen"><p className="pgen__err" role="alert">{error}</p></div>;
  if (phase === 'scan') {
    return (
      <div className="pgen pgen--busy" role="status" aria-live="polite">
        <Loader2 size={22} className="spin" aria-hidden />
        <b>{log}</b>
        <p>מצלמים את האתר בדסקטופ ובמובייל ומרכיבים 6 הדמיות. בערך דקה.</p>
      </div>
    );
  }
  return (
    <div className="pgen">
      <p className="pgen__lead">בחר עד {room} הדמיות. <b dir="ltr">{picked.length} / {room}</b></p>
      <ul className="pgen__grid">
        {comps.map((c) => {
          const on = picked.includes(c.id);
          return (
            <li key={c.id}>
              <button type="button" className="pgen__item" aria-pressed={on} onClick={() => toggle(c.id)} disabled={phase === 'save'}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {previews[c.id] ? <img src={previews[c.id]} alt="" /> : <span className="pgen__load"><Loader2 size={16} className="spin" aria-hidden /></span>}
                <span className="pgen__check" aria-hidden>{on && <Check size={13} />}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {error && <p className="pgen__err" role="alert">{error}</p>}
      <div className="form__row">
        <button type="button" className="btn btn--primary" onClick={save} disabled={!picked.length || phase === 'save'}>
          {phase === 'save' ? <><Loader2 size={15} className="spin" aria-hidden /> {log}</> : <>הוספה לפרויקט ({picked.length})</>}
        </button>
      </div>
    </div>
  );
}
