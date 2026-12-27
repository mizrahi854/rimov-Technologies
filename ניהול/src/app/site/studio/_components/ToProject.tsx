'use client';
/* eslint-disable @next/next/no-img-element -- library files and blob URLs; next/image does not apply */

import { Check, ExternalLink, ImagePlus, Loader2, Plus, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Sheet } from '@/app/references/_components/ui';
import { BASE_PATH } from '@/config/base-path';
import { siteFileUrl } from '@/lib/site/media-url';
import type { SiteItem } from '@/lib/site/types';
import { siteWrites } from '@/lib/site/writes';
import { listItems } from '../../actions';
import { useSiteUpload } from '../../_components/media';
import { renderFinal } from '../_lib/api';
import { PLACES, picsAt, placeAll, roomFor, sameSite, type Place } from '../_lib/to-project';
import type { Comp, JobDto, TemplateMeta } from '../_lib/types';

const NEW = 'new';
const WIDTH = 2000;
type Extra = { id: string; file: File; url: string };
type Done = { id: string; title: string; count: number; live: boolean };

const titleOf = (i: SiteItem) => String(i.draft.title ?? '').trim() || 'ללא שם';
const coverOf = (i: SiteItem) => picsAt(i.draft, 'cover')[0]?.src ?? picsAt(i.draft, 'shots')[0]?.src ?? picsAt(i.draft, 'gallery')[0]?.src ?? '';

/** Sends mockups (and pictures from the computer) straight into a portfolio project, with nothing to download. */
export function ToProject({ job, comps, templates, onClose }: { job: JobDto; comps: Comp[]; templates: TemplateMeta[]; onClose: () => void }) {
  const [items, setItems] = useState<SiteItem[] | null>(null);
  const [target, setTarget] = useState('');
  const [name, setName] = useState('');
  const [places, setPlaces] = useState<Place[]>(['gallery']);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState<Done | null>(null);
  const { upload } = useSiteUpload();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  /** what already reached the library, so trying again does not upload it twice */
  const sent = useRef(new Map<string, string>());
  /** a new project already created by an attempt that then failed */
  const made = useRef<string | null>(null);
  const urls = useRef<string[]>([]);

  useEffect(() => {
    let live = true;
    void listItems('project').then((r) => {
      if (!live) return;
      if (!r.ok) { setItems([]); setError(r.error); return; }
      // the project of this very site comes first, already chosen
      const own = r.data.filter((i) => sameSite(i.draft.url, job.url));
      setItems([...own, ...r.data.filter((i) => !own.includes(i))]);
      setTarget(own[0]?.id ?? '');
    });
    const made = urls.current;
    return () => { live = false; made.forEach((u) => URL.revokeObjectURL(u)); };
  }, [job.url]);

  const item = items?.find((i) => i.id === target);
  const total = comps.length + extras.length;
  const fitsAt = (p: Place) => roomFor(item?.draft ?? {}, p, total);
  /** how many pictures the chosen places need between them */
  const fits = Math.max(0, ...places.map(fitsAt));
  const galleryFull = places.includes('gallery') && !!total && !fitsAt('gallery');
  const ready = !!total && !!fits && (target === NEW ? !!name.trim() : !!item);

  const addFiles = (files: FileList | null) => {
    const fresh = [...(files ?? [])].filter((f) => f.type.startsWith('image/')).map((file) => {
      const url = URL.createObjectURL(file);
      urls.current.push(url);
      return { id: url, file, url };
    });
    setExtras((x) => [...x, ...fresh]);
  };

  const send = async (live: boolean) => {
    setError('');
    try {
      const paths: string[] = [];
      const queue = [...comps.map((c) => ({ comp: c })), ...extras.map((x) => ({ extra: x }))].slice(0, fits);
      for (const [i, q] of queue.entries()) {
        setBusy(`מעלה ${i + 1} מתוך ${queue.length}…`);
        const key = 'comp' in q ? JSON.stringify([q.comp.templateId, q.comp.slots, q.comp.background, q.comp.backdrop]) : q.extra.id;
        let path = sent.current.get(key);
        if (!path) {
          let file: File;
          if ('comp' in q) {
            const tpl = templates.find((t) => t.id === q.comp.templateId);
            const r = await renderFinal(job.id, q.comp, WIDTH / (tpl?.width ?? 762), 'webp');
            const res = await fetch(r.url);
            if (!res.ok) throw new Error('ההדמיה לא נוצרה. אפשר לנסות שוב.');
            file = new File([await res.blob()], `mockup-${new URL(job.url).hostname}-${i + 1}.webp`, { type: 'image/webp' });
          } else file = q.extra.file;
          const f = await upload(file);
          if (!f) throw new Error('תמונה אחת לא עלתה. סוגים נתמכים: JPG, PNG, WebP, GIF, SVG.');
          path = f.path;
          sent.current.set(key, path);
        }
        paths.push(path);
      }
      setBusy('שומר בפרויקט…');
      // read again just before writing: the project may have been edited since the list was opened
      let id = target === NEW ? made.current : target;
      let draft: SiteItem['draft'] = { title: name.trim(), url: job.url, year: String(new Date().getFullYear()) };
      if (id) {
        const cur = await siteWrites.getItem(id);
        if (!cur.ok) throw new Error(cur.error);
        draft = cur.data.draft;
      }
      // an attempt that saved but failed to publish does not add the same pictures again
      const next = placeAll(draft, places, paths);
      const count = paths.filter((p) => places.some((pl) => picsAt(next, pl).some((x) => x.src === p))).length;
      if (!count) throw new Error('הגלריה של הפרויקט כבר מלאה (20 תמונות).');
      const saved = await siteWrites.saveItem(id, 'project', next);
      if (!saved.ok) throw new Error(saved.error);
      id = saved.data.id;
      if (target === NEW) made.current = id;
      if (live) {
        const p = await siteWrites.publishItem(id, true);
        if (!p.ok) throw new Error(`התמונות נשמרו בטיוטה, אבל הפרסום נכשל: ${p.error}`);
      }
      setDone({ id, title: titleOf(saved.data), count, live });
    } catch (e) {
      setError(e instanceof Error && /[א-ת]/.test(e.message) ? e.message : 'השליחה נכשלה. אפשר לנסות שוב.');
    } finally {
      setBusy('');
    }
  };

  // pages already visited are kept for a while: after a send they are read again
  const close = () => { if (busy) return; onClose(); if (done) router.refresh(); };

  return (
    <Sheet open onClose={close} title={done ? 'התמונות בפרויקט' : 'שליחה לפרויקט'} labelId="mk-send-h">
      {done ? (
        <div className="mk-send mk-send--done" role="status">
          <span className="mk-send__ok" aria-hidden><Check size={26} strokeWidth={2.5} /></span>
          <b>{done.count === 1 ? 'תמונה אחת נוספה' : `${done.count} תמונות נוספו`} ל{done.title}</b>
          <p>{done.live ? 'הפרויקט עודכן באתר.' : 'נשמר כטיוטה. באתר עוד לא השתנה כלום.'}</p>
          <div className="mk-send__go">
            <a className="mk-btn mk-btn--primary" href={`${BASE_PATH}/site/projects/${done.id}`}><ExternalLink size={16} aria-hidden /> פתיחת הפרויקט</a>
            <button type="button" className="mk-btn" onClick={close}>חזרה להדמיות</button>
          </div>
        </div>
      ) : (
        <div className="mk-send" aria-busy={!!busy}>
          <fieldset disabled={!!busy}>
            <legend>לאיזה פרויקט {total > 1 && <small>{total} תמונות</small>}</legend>
            {!items ? <p className="mk-note"><Loader2 size={15} className="mk-spin" aria-hidden /> טוען פרויקטים…</p> : (
              <div className="mk-send__projects">
                {items.map((i) => (
                  <label key={i.id} className="mk-send__row">
                    <input type="radio" name="mk-project" checked={target === i.id} onChange={() => setTarget(i.id)} />
                    <span className="mk-send__thumb">{coverOf(i) && <img src={siteFileUrl(coverOf(i))} alt="" loading="lazy" />}</span>
                    <span className="mk-send__name"><b>{titleOf(i)}</b><small>{i.published ? 'באתר' : 'טיוטה'}{sameSite(i.draft.url, job.url) ? ' · אותו אתר' : ''}</small></span>
                  </label>
                ))}
                <label className="mk-send__row">
                  <input type="radio" name="mk-project" checked={target === NEW} onChange={() => setTarget(NEW)} />
                  <span className="mk-send__thumb"><Plus size={18} aria-hidden /></span>
                  <span className="mk-send__name"><b>פרויקט חדש</b></span>
                </label>
              </div>
            )}
            {target === NEW && <input className="mk-send__new" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="שם הפרויקט" aria-label="שם הפרויקט" autoFocus />}
          </fieldset>

          <fieldset disabled={!!busy}>
            <legend>לאן בפרויקט <small>אפשר לסמן כמה מקומות</small></legend>
            <div className="mk-send__places">
              {PLACES.map((p) => (
                <label key={p.id} className="mk-send__row">
                  <input type="checkbox" checked={places.includes(p.id)} onChange={() => setPlaces((l) => (l.includes(p.id) ? l.filter((x) => x !== p.id) : [...l, p.id]))} />
                  <span className="mk-send__name"><b>{p.label}</b><small>{p.hint}{item && picsAt(item.draft, p.id).length ? ` · יש ${picsAt(item.draft, p.id).length}` : ''}</small></span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mk-send__files">
            <button type="button" className="mk-btn mk-btn--sm" onClick={() => input.current?.click()} disabled={!!busy}><ImagePlus size={15} aria-hidden /> תמונות מהמחשב</button>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            {extras.map((x) => (
              <span key={x.id} className="mk-send__extra">
                <img src={x.url} alt={x.file.name} />
                <button type="button" aria-label={`הסרת ${x.file.name}`} disabled={!!busy} onClick={() => setExtras((l) => l.filter((y) => y.id !== x.id))}><X size={13} aria-hidden /></button>
              </span>
            ))}
          </div>

          {(target === NEW || item) && (galleryFull
            ? <p className="mk-note" role="status">הגלריה של הפרויקט כבר מלאה (20 תמונות).</p>
            : !!fits && fits < total && <p className="mk-note" role="status">{fits === 1 ? 'תיכנס רק התמונה הראשונה' : `ייכנסו רק ${fits} הראשונות`} מתוך {total}.{!places.includes('gallery') && ' כדי להכניס את כולן, סמן גם את הגלריה.'}</p>)}
          {item?.published && item.dirty && <p className="mk-note">בפרויקט הזה יש שינויים שעוד לא פורסמו. ״שליחה ופרסום״ יפרסם גם אותם.</p>}
          {error && <p className="mk-error" role="alert">{error}</p>}

          <div className="mk-send__go">
            <button type="button" className="mk-btn mk-btn--primary" disabled={!ready || !!busy} onClick={() => void send(true)}>
              {busy ? <><Loader2 size={16} className="mk-spin" aria-hidden /> {busy}</> : 'שליחה ופרסום באתר'}
            </button>
            <button type="button" className="mk-btn" disabled={!ready || !!busy} onClick={() => void send(false)}>שמירה כטיוטה</button>
          </div>
        </div>
      )}
    </Sheet>
  );
}
