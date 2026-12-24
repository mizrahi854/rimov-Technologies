'use client';

import { ArrowRight, Link2, Loader2, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { saveMockups } from '@/app/crm/flow-actions';
import { Toast, useToast } from '@/app/references/_components/ui';
import { BASE_PATH } from '@/config/base-path';
import type { Data } from '@/lib/site/content';
import { siteFileUrl } from '@/lib/site/media-url';
import { getItem, publishItem, saveItem } from '../actions';
import { Generator } from '../_components/ProjectShots';

interface Crm { id: string; title: string; client: string; siteUrl: string; images: string[]; itemId: string | null }
interface Text { title: string; field: string; summary: string; built: string[] }
const VALID = /^(https?:\/\/)?[^\s/]+\.[a-z\u0590-\u05ff]{2,}(\/\S*)?$/i;

/** Paste a link: the text is read from the site and the mockups are made from it. Then one button publishes. */
export function ShowcaseView({ crm }: { crm: Crm | null }) {
  const router = useRouter();
  const { toast, show, hide } = useToast();
  const [url, setUrl] = useState(crm?.siteUrl ?? '');
  const [run, setRun] = useState<string | null>(null);
  const [text, setText] = useState<Text>({ title: crm?.title ?? '', field: '', summary: '', built: [] });
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState('');
  const [images, setImages] = useState<string[]>(crm?.images ?? []);
  const [remake, setRemake] = useState(!crm?.images.length);
  const [pending, go] = useTransition();

  const read = async (target: string) => {
    setReading(true); setReadError('');
    try {
      const r = await fetch(`${BASE_PATH}/api/site/describe?url=${encodeURIComponent(target)}`);
      const d = (await r.json()) as { title?: string; summary?: string; field?: string; built?: string[] };
      if (!r.ok) throw new Error();
      setText((t) => ({ title: crm?.title || d.title || t.title, field: d.field || t.field, summary: d.summary || t.summary, built: d.built?.length ? d.built : t.built }));
    } catch {
      setReadError('לא הצלחנו לקרוא טקסט מהאתר. אפשר לכתוב אותו כאן.');
    } finally { setReading(false); }
  };
  const begin = (e: React.FormEvent) => {
    e.preventDefault();
    const u = url.trim();
    if (!VALID.test(u)) return show({ text: 'הקישור לא נראה תקין. למשל: example.co.il', tone: 'error' });
    const full = /^https?:\/\//i.test(u) ? u : `https://${u}`;
    setUrl(full); setRun(full); setRemake(true); void read(full);
  };

  /** Mockups are kept on the client's project as soon as they are chosen. */
  const onImages = (paths: string[]) => {
    setImages(paths); setRemake(false);
    if (crm) go(async () => { const r = await saveMockups(crm.id, run ?? url, paths, crm.itemId); if (!r.ok) show({ text: r.error, tone: 'error' }); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const finish = (live: boolean) => go(async () => {
    const old = crm?.itemId ? await getItem(crm.itemId) : null;
    const base: Data = old?.ok ? old.data.draft : { year: String(new Date().getFullYear()) };
    const r = await saveItem(old?.ok ? crm!.itemId : null, 'project', { ...base, ...text, client: crm?.client ?? base.client ?? '', url: run ?? url, cover: images[0] ?? '', shots: images.slice(0, 3).map((src) => ({ src })) });
    if (!r.ok) return show({ text: r.error, tone: 'error' });
    if (crm) await saveMockups(crm.id, run ?? url, images, r.data.id);
    if (live) { const x = await publishItem(r.data.id, true); if (!x.ok) return show({ text: x.error, tone: 'error' }); }
    router.push(crm ? `/crm/projects/${crm.id}` : `/site/projects/${r.data.id}`);
  });

  const working = !!run || images.length > 0;
  return (
    <div className="sc">
      {crm ? <p className="sc__back"><Link href={`/crm/projects/${crm.id}`}><ArrowRight size={16} aria-hidden /> {crm.title}</Link></p> : null}
      <h1>{images.length && !remake ? 'ההדמיות מוכנות' : 'מדביקים קישור, מקבלים פרויקט'}</h1>
      {!working ? <p className="sc__lead">המערכת קוראת את הטקסט מהאתר ומכינה ממנו הדמיות במחשב ובטלפון.</p> : null}
      <form className="sc__url" onSubmit={begin}>
        <Link2 size={20} aria-hidden />
        <input dir="ltr" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="example.co.il" aria-label="קישור לאתר" autoComplete="off" />
        <button className="btn btn--lime btn--big" disabled={!url.trim() || reading}>{run ? 'שוב' : 'להתחיל'}</button>
      </form>

      {images.length && !remake ? (
        <div className="sc__shots" data-n={images.length}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {images.map((s, i) => <img key={s} src={siteFileUrl(s)} alt={`הדמיה ${i + 1}`} />)}
          <button type="button" className="btn btn--glass" onClick={() => { const u = run ?? url; if (!u) return; setRun(u); setRemake(true); if (!text.summary) void read(u); }}><RefreshCw size={16} aria-hidden /> ליצור אחרות</button>
        </div>
      ) : null}
      {run && remake ? <section className="g sc__gen" aria-label="הדמיות"><Generator key={run} url={run} room={3} onDone={onImages} /></section> : null}

      {working ? (
        <section className="g sc__text" aria-label="הנוסח לאתר">
          <h2>הנוסח לאתר{reading ? <Loader2 size={18} className="spin" aria-label="קורא מהאתר" /> : null}</h2>
          {readError ? <p role="alert">{readError}</p> : null}
          <label>שם הפרויקט<input className="input" value={text.title} maxLength={80} onChange={(e) => setText({ ...text, title: e.target.value })} /></label>
          <label>תחום<input className="input" value={text.field} maxLength={80} onChange={(e) => setText({ ...text, field: e.target.value })} /></label>
          <label>תיאור<textarea className="input" rows={5} value={text.summary} maxLength={800} onChange={(e) => setText({ ...text, summary: e.target.value })} /></label>
          {text.built.length ? <div className="sc__tags">{text.built.map((b) => <button type="button" key={b} onClick={() => setText({ ...text, built: text.built.filter((x) => x !== b) })} aria-label={`הסרת ${b}`}>{b} ×</button>)}</div> : null}
          <button type="button" className="btn btn--lime btn--big" disabled={pending || !text.title.trim() || !images.length} onClick={() => finish(true)}>{pending ? 'שומר…' : 'לפרסם באתר'}</button>
          <button type="button" className="btn btn--glass" disabled={pending || !text.title.trim()} onClick={() => finish(false)}>לשמור כטיוטה</button>
          {!images.length ? <p className="sc__hint">קודם בוחרים הדמיות, ואז אפשר לפרסם.</p> : null}
        </section>
      ) : null}
      <Toast toast={toast} onClose={hide} />
    </div>
  );
}
