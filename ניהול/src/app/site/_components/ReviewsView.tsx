'use client';

import { Check, ExternalLink, Minus, Plus, Search, Star, Trash2, Upload, WandSparkles } from 'lucide-react';
import Link from 'next/link';
import { useRef, useState } from 'react';
import { Toast, useToast } from '@/app/references/_components/ui';
import { autoPick, isSample, MAX_SHOW, mergeGoogle, monthOf, parseGoogleReviews, SAMPLES, TEST_LINK, withSamples, type Review, type ReviewsDoc } from '@/lib/site/reviews';
import type { SiteDoc } from '@/lib/site/types';
import { jsonsIn } from './unzip';
import { SaveBar, useDoc } from './useDoc';
import './reviews.css';

type Row = Review & { role?: string };
const FILTERS = [['all', 'הכול'], ['on', 'נבחרו'], ['five', '5 כוכבים'], ['client', 'מלקוחות']] as const;

/** Pick the reviews the site shows: a tap puts one on the site, the number says how many appear. */
export function ReviewsView({ initial, clients }: { initial: SiteDoc<ReviewsDoc>; clients: Row[] }) {
  const { toast, show, hide } = useToast();
  const e = useDoc<ReviewsDoc>(initial, show);
  const [f, setF] = useState<(typeof FILTERS)[number][0]>('all');
  const [q, setQ] = useState('');
  const [help, setHelp] = useState(!initial.draft.google.length);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const d = e.draft;
  const all: Row[] = [...(d.samples ? SAMPLES : []), ...clients, ...d.google];
  const picked = d.picked.filter((id) => all.some((r) => r.id === id));
  const live = Math.min(picked.length, d.show);
  const rows = all.filter((r) => (f === 'all' || (f === 'on' ? picked.includes(r.id) : f === 'five' ? r.stars === 5 : r.id.startsWith('t:'))) && (!q.trim() || `${r.name} ${r.text}`.includes(q.trim())));
  if (f === 'on') rows.sort((a, b) => picked.indexOf(a.id) - picked.indexOf(b.id));

  const toggle = (id: string) => e.setDraft((x) => {
    const has = x.picked.includes(id);
    const next = has ? picked.filter((i) => i !== id) : [...picked, id];
    return { ...x, picked: next, show: has ? x.show : Math.min(MAX_SHOW, Math.max(x.show, next.length)) };
  });
  const setShow = (n: number) => e.setDraft((x) => ({ ...x, show: Math.min(MAX_SHOW, Math.max(1, n)) }));
  async function load(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      const found = new Map<string, Review>();
      for (const one of Array.from(files)) for (const j of await jsonsIn(one)) for (const r of parseGoogleReviews(j)) found.set(r.id, r);
      if (!found.size) return show({ text: 'לא מצאתי ביקורות בקובץ. צריך את הקובץ של פרופיל העסק מגוגל', tone: 'error' }, 6000);
      const list = [...found.values()];
      e.setDraft((x) => mergeGoogle(x, list, new Date().toISOString().slice(0, 10)));
      setHelp(false);
      show({ text: `נטענו ${list.length} ביקורות. עכשיו מסמנים מה יופיע` }, 4000);
    } catch {
      show({ text: 'הקובץ לא נקרא. אפשר לנסות להוריד אותו שוב', tone: 'error' }, 5000);
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  }

  return (
    <>
      <header className="ph">
        <div className="ph__text"><h1 className="ph__title">המלצות</h1><p className="ph__sub">{d.stats ? `${d.stats.total} ביקורות בגוגל, דירוג ${d.stats.rating.toFixed(1)}. ` : ''}מסמנים מה יופיע באתר.</p></div>
        <div className="ph__actions">
          <a className="btn btn--glass btn--sm" href="https://rimov-technologies.com/#reviews" target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden /> לראות באתר</a>
          <button type="button" className="btn btn--lime btn--sm" onClick={() => setHelp((v) => !v)} aria-expanded={help}><Upload size={15} aria-hidden /> טעינה מגוגל</button>
        </div>
      </header>
      <SaveBar changed={e.changed} dirty={e.doc.dirty} pending={e.pending} version={e.doc.version} publishedAt={e.doc.publishedAt} updatedBy={e.doc.updatedBy} onSave={e.save} onPublish={e.publish} onDiscard={e.discard} />

      {help ? (
        <section className="rvs-load">
          <ol>
            <li><b>פותחים את Google Takeout</b><span>עם חשבון גוגל של העסק</span><a href="https://takeout.google.com/" target="_blank" rel="noopener noreferrer">לפתוח<ExternalLink size={14} aria-hidden /></a></li>
            <li><b>מסמנים רק ״פרופיל העסק ב־Google״</b><span>קודם לוחצים ״ביטול הבחירה בכל האפשרויות״. בסוף ״יצירת ייצוא״, והקובץ מגיע במייל</span></li>
            <li><b>טוענים כאן את הקובץ</b><span>ה־ZIP כמו שהוא, בלי לפתוח</span><button type="button" onClick={() => file.current?.click()} disabled={busy}><Upload size={16} aria-hidden />{busy ? 'קורא…' : 'בחירת קובץ'}</button></li>
          </ol>
          <input ref={file} type="file" accept=".zip,.json,application/zip,application/json" multiple hidden onChange={(x) => void load(x.target.files)} />
        </section>
      ) : null}

      {d.samples ? (
        <section className="rvs-test">
          <p><b>ביקורות לדוגמה</b> מסמנים, מפרסמים ורואים בקישור הבדיקה. מבקרים באתר לא רואים אותן.</p>
          <a href={TEST_LINK} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden />לקישור הבדיקה</a>
          <button type="button" onClick={() => e.setDraft((x) => withSamples(x, false))}><Trash2 size={16} aria-hidden />מחיקת הדוגמאות</button>
        </section>
      ) : null}

      {all.length ? (
        <>
          <section className="rvs-bar" aria-label="כמה יופיעו">
            <div className="rvs-n"><span>כמה יופיעו באתר</span><button type="button" onClick={() => setShow(d.show - 1)} disabled={d.show <= 1} aria-label="פחות"><Minus size={18} aria-hidden /></button><b aria-live="polite">{d.show}</b><button type="button" onClick={() => setShow(d.show + 1)} disabled={d.show >= MAX_SHOW} aria-label="יותר"><Plus size={18} aria-hidden /></button></div>
            <p><b>{live}</b> יופיעו{picked.length > live ? ` · ${picked.length - live} בהמתנה` : picked.length < d.show ? ` · חסרות ${d.show - picked.length}` : ''}</p>
            <button type="button" className="rvs-auto" onClick={() => e.setDraft((x) => ({ ...x, picked: [...picked, ...autoPick(all.filter((r) => !picked.includes(r.id)), Math.max(0, x.show - picked.length))] }))} disabled={picked.length >= d.show || picked.length >= all.length}><WandSparkles size={17} aria-hidden />להשלים לבד</button>
          </section>
          <div className="rvs-find">
            <div role="group" aria-label="סינון">{FILTERS.filter(([k]) => k !== 'client' || clients.length).map(([k, t]) => <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)}>{t}{k === 'on' && picked.length ? ` ${picked.length}` : ''}</button>)}</div>
            <label><Search size={17} aria-hidden /><input value={q} onChange={(x) => setQ(x.target.value)} placeholder="שם או מילה" aria-label="חיפוש בביקורות" /></label>
          </div>
          {rows.length ? (
            <ul className="rvs">{rows.map((r) => {
              const at = picked.indexOf(r.id);
              return (
                <li key={r.id}>
                  <button type="button" aria-pressed={at >= 0} data-wait={at >= d.show || undefined} onClick={() => toggle(r.id)}>
                    <span className="rvs__h"><span><b>{r.name}</b><small>{isSample(r.id) ? 'דוגמה' : r.role || monthOf(r.at)}</small></span><i aria-hidden>{at >= 0 ? at < d.show ? at + 1 : <Check size={16} /> : <Plus size={17} />}</i></span>
                    {r.stars ? <span className="rvs__s" role="img" aria-label={`${r.stars} מתוך 5 כוכבים`}>{[1, 2, 3, 4, 5].map((k) => <Star key={k} size={16} data-on={k <= r.stars} aria-hidden />)}</span> : <span className="rvs__c">כתבו לנו ישירות</span>}
                    <span className="rvs__t">{r.text}</span>
                  </button>
                </li>
              );
            })}</ul>
          ) : <p className="rvs-none">{f === 'on' && !q ? 'עוד לא סימנת אף המלצה.' : 'אין ביקורות שמתאימות לחיפוש.'}</p>}
        </>
      ) : null}
      <p className="rvs-foot"><Link href="/site/testimonials">המלצות שלקוחות כתבו לנו ישירות</Link>{d.samples ? null : <button type="button" onClick={() => e.setDraft((x) => withSamples(x, true))}>לנסות עם ביקורות לדוגמה</button>}</p>
      <Toast toast={toast} onClose={hide} />
    </>
  );
}
