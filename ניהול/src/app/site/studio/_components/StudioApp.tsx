'use client';
/* eslint-disable @next/next/no-img-element -- stored screenshots are signed/blob URLs; next/image does not apply */

import { ArrowDownToLine, ArrowRight, Check, FolderArchive, FolderInput, Globe, ImagePlus, Loader2, Pencil, Plus, ScanSearch, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StudioError, deleteJob, getJob, getJobs, getTemplates, renderFinal, saveCompositions, scan, templatePreviewUrl } from '../_lib/api';
import { autoCompositions, fillSlots, newComp, pickTemplate, type Draft } from '../_lib/compose-plan';
import { DEFAULT_CROP, deviceOf, errText, type Capture, type Comp, type JobDto, type RecentJob, type TemplateMeta } from '../_lib/types';
import { makeZip, saveBlob } from '../_lib/zip';
import { Editor, type Videos } from './Editor';
import { Library } from './Library';
import { TemplateMaker } from './TemplateMaker';
import { ToProject } from './ToProject';
import { useMockupPreview } from './preview';

type Phase = 'start' | 'scanning' | 'work';

// File names: dots out, so the unzipped folder never ends in ".app" (Finder treats that as an application and won't open it).
const fileSlug = (h: string) => h.replace(/\./g, '-');
const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return 'site';
  }
};
const when = (t: number) => new Date(t).toLocaleDateString('he-IL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function StudioApp() {
  const [phase, setPhase] = useState<Phase>('start');
  const [url, setUrl] = useState('');
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const [templates, setTemplates] = useState<TemplateMeta[]>([]);
  const [recent, setRecent] = useState<RecentJob[]>([]);
  const [job, setJob] = useState<JobDto | null>(null);
  const [comps, setComps] = useState<Comp[]>([]);
  const [tab, setTab] = useState<'mockups' | 'library'>('mockups');
  const [editing, setEditing] = useState<string | null>(null);
  /** the mockup that was just opened and not changed yet: it may still move to another template */
  const [draft, setDraft] = useState<Draft | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [scale, setScale] = useState(3);
  const [format, setFormat] = useState<'png' | 'webp'>('png');
  const [withOriginals, setWithOriginals] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [making, setMaking] = useState(false);
  const [videos, setVideos] = useState<Record<string, Videos>>({});
  const [sending, setSending] = useState<Comp[] | null>(null);
  const abort = useRef<AbortController | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    getTemplates().then(setTemplates).catch(() => {});
    getJobs().then(setRecent).catch(() => {});
  }, []);

  useEffect(() => {
    if (phase !== 'scanning') return;
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 1000)), 500);
    return () => clearInterval(id);
  }, [phase]);

  // Compositions are saved with the session so it can be reopened later.
  useEffect(() => {
    if (!job || phase !== 'work') return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveCompositions(job.id, comps).catch(() => {}), 900);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [comps, job, phase]);

  const openJob = useCallback((j: JobDto, fresh: boolean) => {
    setJob(j);
    setComps(fresh || !j.compositions.length ? (templates.length ? autoCompositions(j, templates) : []) : j.compositions);
    setTab(j.mode === 'manual' ? 'library' : 'mockups');
    setPhase('work');
  }, [templates]);

  async function start(e?: React.FormEvent, appendUrl?: string) {
    e?.preventDefault();
    const target = appendUrl ?? url.trim();
    if (!target) return;
    setError('');
    setLog([]);
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    const append = !!appendUrl && !!job;
    if (append) setBusy('סורק את העמוד…');
    else setPhase('scanning');
    try {
      const j = await scan(target, append ? job!.mode : mode, (m) => setLog((l) => [...l, m]), append ? job!.id : undefined, ctrl.signal);
      if (append) {
        setJob(j);
        setComps((cs) => cs);
        setTab('library');
      } else {
        openJob(j, true);
        getJobs().then(setRecent).catch(() => {});
      }
    } catch (x) {
      if (ctrl.signal.aborted) return;
      setError(errText(x instanceof StudioError ? x.code : ''));
      if (!append) setPhase('start');
    } finally {
      setBusy(null);
    }
  }

  const tplOf = (id: string) => templates.find((t) => t.id === id);
  // mockups on templates that are no longer offered stay in the session, out of sight
  const shown = comps.filter((c) => !tplOf(c.templateId)?.retired);
  const offered = templates.filter((t) => !t.retired);
  // in the order they were chosen: a place that takes three takes the first three
  const selected = shown.filter((c) => c.selected).sort((a, b) => (a.pick ?? 0) - (b.pick ?? 0));
  const editingComp = comps.find((c) => c.id === editing) ?? null;

  const patchComp = (c: Comp) => setComps((cs) => cs.map((x) => (x.id === c.id ? c : x)));

  const toggle = (c: Comp) => {
    setError('');
    patchComp({ ...c, selected: !c.selected, pick: c.selected ? undefined : Math.max(0, ...selected.map((s) => s.pick ?? 0)) + 1 });
  };

  const addComp = (templateId?: string, withCapture?: Capture) => {
    if (!job || !offered.length) return;
    const tpl = (templateId && tplOf(templateId)) || offered.find((t) => t.screens.some((s) => deviceOf(s.kind) === (withCapture?.device ?? 'desktop')))!;
    const used = new Set(comps.flatMap((c) => Object.values(c.slots).map((s) => s.captureId)));
    const slots = fillSlots(job, tpl, {}, used);
    if (withCapture) {
      const target = tpl.screens.find((s) => deviceOf(s.kind) === withCapture.device);
      if (target) slots[target.id] = { captureId: withCapture.id, crop: { ...DEFAULT_CROP } };
    }
    const c = newComp(tpl, slots);
    setComps((cs) => [...cs, c]);
    setEditing(c.id);
    setDraft({ id: c.id, kind: 'new' });
  };

  /** A template in the editor's strip: every device has its own mockup, so its picture and video stay its own. */
  const openTemplate = (t: TemplateMeta) => {
    if (!job || !editingComp) return;
    const next = pickTemplate({ job, comps, templates, current: editingComp, target: t, draft });
    setComps(next.comps);
    setEditing(next.editing);
    setDraft(next.draft);
  };

  // ── downloads ───────────────────────────────────────────────
  async function fileOf(c: Comp, fmt: 'png' | 'webp', idx: number) {
    const r = await renderFinal(job!.id, c, scale, fmt);
    const res = await fetch(r.url);
    if (!res.ok) throw new StudioError('render_failed');
    return { blob: await res.blob(), name: `rimov-mockup-${fileSlug(host(job!.url))}-${String(idx + 1).padStart(2, '0')}-${c.templateId}.${fmt}` };
  }

  async function downloadOne(c: Comp, fmt: 'png' | 'webp') {
    setBusy('מרנדר ברזולוציה גבוהה…');
    setError('');
    try {
      const f = await fileOf(c, fmt, Math.max(0, comps.findIndex((x) => x.id === c.id)));
      saveBlob(f.blob, f.name);
    } catch (x) {
      setError(errText(x instanceof StudioError ? x.code : 'render_failed'));
    } finally {
      setBusy(null);
    }
  }

  async function downloadZip(list: Comp[]) {
    if (!job || !list.length) return;
    setError('');
    try {
      const files: { name: string; data: Blob }[] = [];
      for (let i = 0; i < list.length; i++) {
        setBusy(`מרנדר ${i + 1} מתוך ${list.length}…`);
        const f = await fileOf(list[i]!, format, comps.findIndex((x) => x.id === list[i]!.id));
        files.push({ name: `mockups/${f.name}`, data: f.blob });
      }
      if (withOriginals) {
        const ids = new Set(list.flatMap((c) => Object.values(c.slots).map((s) => s.captureId)));
        let n = 0;
        for (const cap of job.captures.filter((c) => ids.has(c.id))) {
          setBusy(`מוסיף צילומי מקור ${++n} מתוך ${ids.size}…`);
          const res = await fetch(cap.src);
          if (res.ok) files.push({ name: `originals/${cap.device}-${String(n).padStart(2, '0')}-${cap.kind}.webp`, data: await res.blob() });
        }
      }
      setBusy('אורז קובץ ZIP…');
      saveBlob(await makeZip(files), `rimov-mockups-${fileSlug(host(job.url))}.zip`);
    } catch (x) {
      setError(errText(x instanceof StudioError ? x.code : 'render_failed'));
    } finally {
      setBusy(null);
    }
  }

  const reset = () => {
    abort.current?.abort();
    setPhase('start');
    setJob(null);
    setComps([]);
    setEditing(null);
    setError('');
    getJobs().then(setRecent).catch(() => {});
  };

  // ───────────────────────── start ─────────────────────────
  if (phase === 'start' || phase === 'scanning') {
    return (
      <div className="mk-shell">
        <main className="mk-start">
          <div className="mk-start__copy">
            <span className="mk-eyebrow"><Sparkles size={13} /> Mockup Studio</span>
            <h1>האתר שבנית, <em>על המכשיר הנכון.</em></h1>
            <p className="mk-lead">מזינים כתובת. המערכת מצלמת את האתר האמיתי בדסקטופ ובמובייל, ומרכיבה אותו על מסך מחשב, מקבוק ואייפון, בלי לגעת בעיצוב.</p>

            <form className="mk-form" onSubmit={start}>
              <label className="mk-field">
                <Globe size={18} aria-hidden />
                <span className="sr-only">כתובת האתר</span>
                <input
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="example.com"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  dir="ltr"
                  disabled={phase === 'scanning'}
                  aria-describedby="mk-url-help"
                />
              </label>
              <div className="mk-modes" role="radiogroup" aria-label="מצב עבודה">
                <button type="button" role="radio" aria-checked={mode === 'auto'} onClick={() => setMode('auto')} disabled={phase === 'scanning'}>
                  <Wand2 size={17} />
                  <b>אוטומטי</b>
                  <span>הדמיה מוכנה מכל תבנית. אתה בוחר את 3 הטובות.</span>
                </button>
                <button type="button" role="radio" aria-checked={mode === 'manual'} onClick={() => setMode('manual')} disabled={phase === 'scanning'}>
                  <ScanSearch size={17} />
                  <b>ידני</b>
                  <span>בוחר סקשנים, אזורים ועמודים פנימיים בעצמך.</span>
                </button>
              </div>
              <button className="mk-btn mk-btn--primary mk-btn--xl" disabled={!url.trim() || phase === 'scanning'}>
                {phase === 'scanning' ? <Loader2 className="mk-spin" size={18} /> : <ArrowRight size={18} className="mk-flip" />}
                {phase === 'scanning' ? 'סורק…' : 'צלם והרכב'}
              </button>
              <p id="mk-url-help" className="mk-note">אפשר לצלם רק אתרים ציבוריים. כתובות פנימיות וכתובות IP פרטיות חסומות.</p>
              <button type="button" className="mk-btn mk-btn--sm mk-btn--ghost" onClick={() => setMaking(true)}><Plus size={14} /> תבנית מהתמונה שלי</button>
              {error && <p className="mk-error" role="alert">{error}</p>}
            </form>
          </div>

          <div className="mk-start__stage" aria-hidden={phase === 'start'}>
            {phase === 'scanning' ? (
              <Scanning log={log} elapsed={elapsed} onCancel={reset} />
            ) : (
              <div className="mk-rail">
                {offered.map((t, i) => (
                  <figure key={t.id} className="mk-rail__item" style={{ ['--i' as string]: i }}>
                    <img src={templatePreviewUrl(t.id)} alt={t.name} loading={i < 3 ? 'eager' : 'lazy'} data-tall={t.height > t.width || undefined} />
                    <figcaption>{t.name}</figcaption>
                  </figure>
                ))}
              </div>
            )}
          </div>

          {phase === 'start' && recent.length > 0 && (
            <section className="mk-recent" aria-label="סשנים אחרונים">
              <h2>סשנים אחרונים</h2>
              <ul>
                {recent.slice(0, 8).map((r) => (
                  <li key={r.id}>
                    <button
                      className="mk-recent__open"
                      onClick={async () => {
                        setPhase('scanning');
                        setLog(['טוען את הסשן…']);
                        try {
                          openJob(await getJob(r.id), false);
                        } catch {
                          setError('הסשן לא נמצא.');
                          setPhase('start');
                        }
                      }}
                    >
                      <span className="mk-recent__thumb">{r.thumb && <img src={r.thumb} alt="" loading="lazy" />}</span>
                      <span><b dir="ltr">{host(r.url)}</b><small>{when(r.createdAt)} · {r.captures} צילומים</small></span>
                    </button>
                    <button
                      className="mk-icon"
                      aria-label={`מחק את הסשן ${host(r.url)}`}
                      onClick={async () => {
                        if (!confirm('למחוק את הסשן ואת כל הצילומים וההדמיות שלו? אי אפשר לשחזר.')) return;
                        await deleteJob(r.id).catch(() => {});
                        setRecent((x) => x.filter((y) => y.id !== r.id));
                      }}
                    ><Trash2 size={16} /></button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </main>
      </div>
    );
  }

  // ───────────────────────── work ─────────────────────────
  if (!job) return null;
  const exportList = selected.length ? selected : shown;
  return (
    <div className="mk-shell">
      <main className="mk-work">
        <header className="mk-work__head">
          <div>
            <span className="mk-eyebrow">{job.mode === 'auto' ? 'מצב אוטומטי' : 'מצב ידני'}</span>
            <h1 dir="ltr" className="mk-work__title">{host(job.url)}</h1>
            <p className="mk-lead mk-lead--sm">{job.captures.length} צילומי מסך אמיתיים נשמרו · {shown.length} הדמיות</p>
          </div>
          <div className="mk-work__tools">
            <div className="mk-seg" role="tablist" aria-label="תצוגה">
              <button role="tab" aria-selected={tab === 'mockups'} onClick={() => setTab('mockups')}>הדמיות</button>
              <button role="tab" aria-selected={tab === 'library'} onClick={() => setTab('library')}>האתר והצילומים</button>
            </div>
            <button className="mk-btn mk-btn--ghost mk-new" onClick={reset} aria-label="סשן חדש"><ImagePlus size={15} /> <span>סשן חדש</span></button>
          </div>
        </header>

        {error && <p className="mk-error" role="alert">{error}</p>}

        {tab === 'mockups' ? (
          <>
            <div className="mk-pickbar" role="status">
              <div>
                <b>{selected.length}</b>
                <span>{selected.length ? 'נבחרו, לפי הסדר שסימנת' : 'סמן כמה הדמיות שתרצה'}</span>
              </div>
              <div className="mk-pickbar__opts">
                <label>רזולוציה
                  <select value={scale} onChange={(e) => setScale(Number(e.target.value))}>
                    <option value={2}>2× · 1524px</option>
                    <option value={3}>3× · 2286px</option>
                    <option value={4}>4× · 3048px</option>
                  </select>
                </label>
                <label>פורמט
                  <select value={format} onChange={(e) => setFormat(e.target.value as 'png' | 'webp')}>
                    <option value="png">PNG</option>
                    <option value="webp">WebP</option>
                  </select>
                </label>
                <label className="mk-check"><input type="checkbox" checked={withOriginals} onChange={(e) => setWithOriginals(e.target.checked)} /> כולל צילומי מקור</label>
              </div>
              <div className="mk-pickbar__go">
                {selected.length > 0 && <button className="mk-btn mk-btn--ghost" disabled={!!busy} onClick={() => downloadZip(shown)}><FolderArchive size={16} /> הכל ב־ZIP</button>}
                <button className="mk-btn mk-btn--ghost" disabled={!!busy || !exportList.length} onClick={() => downloadZip(exportList)}>
                  {busy ? <Loader2 size={16} className="mk-spin" /> : <ArrowDownToLine size={16} />}
                  {busy ?? (selected.length ? `הורד ${selected.length} נבחרות (ZIP)` : 'הורד הכל (ZIP)')}
                </button>
                <button className="mk-btn mk-btn--primary" disabled={!!busy || !exportList.length} onClick={() => setSending(exportList)}>
                  <FolderInput size={16} /> {selected.length ? `שליחת ${selected.length} לפרויקט` : 'שליחת הכל לפרויקט'}
                </button>
              </div>
            </div>

            <ul className="mk-gallery">
              {shown.map((c, i) => (
                <li key={c.id} className="mk-card-li" style={{ ['--i' as string]: i }}>
                  <CompCard
                    job={job}
                    comp={c}
                    name={tplOf(c.templateId)?.name ?? ''}
                    index={i + 1}
                    order={selected.indexOf(c) + 1}
                    onToggle={() => toggle(c)}
                    onEdit={() => setEditing(c.id)}
                    onDownload={() => downloadOne(c, format)}
                    onSend={() => setSending([c])}
                    onRemove={() => setComps((cs) => cs.filter((x) => x.id !== c.id))}
                    disabled={!!busy}
                  />
                </li>
              ))}
              <li className="mk-card-li">
                <button className="mk-add" onClick={() => addComp()}>
                  <Plus size={26} />
                  <b>הדמיה חדשה</b>
                  <span>בחר תבנית וצילומים</span>
                </button>
              </li>
            </ul>
          </>
        ) : (
          <Library
            job={job}
            onJob={setJob}
            onCreateFrom={(cap) => { setTab('mockups'); addComp(undefined, cap); }}
            onScanPage={(u) => start(undefined, u)}
            busy={!!busy}
          />
        )}
        {busy && tab === 'library' && <p className="mk-note" role="status"><Loader2 size={14} className="mk-spin" /> {busy}</p>}
      </main>

      {making && <TemplateMaker onClose={() => setMaking(false)} onCreated={(t) => { setTemplates((ts) => [...ts, t]); setMaking(false); }} />}

      {sending && <ToProject job={job} comps={sending} templates={templates} onClose={() => setSending(null)} />}

      {editingComp && (
        <Editor
          job={job}
          templates={templates}
          onTemplates={setTemplates}
          comp={editingComp}
          onChange={(c) => { patchComp(c); setDraft(null); }}
          onTemplate={openTemplate}
          onClose={() => { setEditing(null); setDraft(null); }}
          onJob={setJob}
          onDownload={downloadOne}
          busy={busy}
          videos={videos[editingComp.id] ?? {}}
          onVideos={(v) => { setVideos((all) => ({ ...all, [editingComp.id]: v })); setDraft(null); }}
        />
      )}
    </div>
  );
}

function Scanning({ log, elapsed, onCancel }: { log: string[]; elapsed: number; onCancel: () => void }) {
  const last = log[log.length - 1] ?? 'מתחיל…';
  return (
    <div className="mk-scan" role="status" aria-live="polite">
      <div className="mk-scan__device" aria-hidden>
        <i />
        <span className="mk-scan__line" />
      </div>
      <p className="mk-scan__now">{last}</p>
      <div className="mk-scan__bar" aria-hidden><span /></div>
      <ol className="mk-scan__log">
        {log.slice(-5, -1).map((m, i) => <li key={`${i}-${m}`}><Check size={13} /> {m}</li>)}
      </ol>
      <small dir="ltr">{elapsed}s</small>
      <button className="mk-btn mk-btn--sm mk-btn--ghost" onClick={onCancel}>ביטול</button>
    </div>
  );
}

function CompCard({
  job, comp, name, index, order, onToggle, onEdit, onDownload, onSend, onRemove, disabled,
}: {
  job: JobDto; comp: Comp; name: string; index: number; /** 1 = chosen first, 0 = not chosen */ order: number; onToggle: () => void; onEdit: () => void; onDownload: () => void; onSend: () => void; onRemove: () => void; disabled: boolean;
}) {
  const { url, loading, error } = useMockupPreview(job.id, comp);
  const img = useMemo(() => url, [url]);
  return (
    <article className="mk-card" data-selected={comp.selected}>
      <button className="mk-card__media" onClick={onEdit} aria-label={`ערוך הדמיה ${index}: ${name}`}>
        {img && <img src={img} alt={`הדמיה ${index}: ${name}`} onLoad={(e) => e.currentTarget.toggleAttribute('data-tall', e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)} />}
        {(loading || !img) && !error && <span className="mk-card__load"><Loader2 size={20} className="mk-spin" /></span>}
        {error && <span className="mk-card__load">שגיאה בהרכבה</span>}
      </button>
      <div className="mk-card__bar">
        <button className="mk-pick-toggle" role="checkbox" aria-checked={comp.selected} onClick={onToggle}>
          <span aria-hidden>{order || ''}</span>
          {comp.selected ? 'נבחרה' : 'בחר'}
        </button>
        <span className="mk-card__name"><small dir="ltr">{String(index).padStart(2, '0')}</small> {name}</span>
        <button className="mk-icon" onClick={onEdit} aria-label="ערוך"><Pencil size={16} /></button>
        <button className="mk-icon" onClick={onDownload} disabled={disabled} aria-label="הורד"><ArrowDownToLine size={16} /></button>
        <button className="mk-icon" onClick={onSend} disabled={disabled} aria-label="שליחה לפרויקט" title="שליחה לפרויקט"><FolderInput size={16} /></button>
        <button className="mk-icon" onClick={onRemove} aria-label="הסר מהגלריה"><Trash2 size={16} /></button>
      </div>
    </article>
  );
}
