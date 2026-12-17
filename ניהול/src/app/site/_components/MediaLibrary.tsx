'use client';

import { Copy, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Sheet, Toast, useToast } from '@/app/references/_components/ui';
import type { MediaFile } from '@/lib/site/types';
import { deleteMedia, listMedia, updateMedia } from '../actions';
import { dateTime, size } from './format';
import { MediaGrid, Thumb, UploadDrop } from './media';

function usageHref(u: MediaFile['usage'][number]) {
  if (u.kind === 'doc') return u.key.startsWith('page:') ? `/site/pages/${u.key.slice(5)}` : `/site/settings?tab=${u.key}`;
  const [type, id] = u.key.split(':');
  return `/site/${type}s/${id}`;
}

export function MediaLibrary({ initial, error }: { initial: MediaFile[]; error: string | null }) {
  const [files, setFiles] = useState(initial);
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<MediaFile | null>(null);
  const { toast, show, hide } = useToast();
  const search = async (term: string) => {
    const r = await listMedia(term);
    if (r.ok) setFiles(r.data);
  };
  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <h1 className="ph__title">ספריית מדיה</h1>
          <p className="ph__sub">מעלים תמונה או סרטון פעם אחת ומשתמשים בהם בכל עמוד. לפני מחיקה רואים איפה הקובץ בשימוש.</p>
        </div>
      </header>
      <div style={{ display: 'grid', gap: 14 }}>
        <UploadDrop onUploaded={(f) => { setFiles((x) => [f, ...x]); show({ text: `״${f.name}״ עלה לספרייה` }, 2200); }} />
        <form className="adm__search" style={{ margin: 0, maxWidth: 420, background: 'rgba(255,255,255,.7)' }} role="search" onSubmit={(e) => { e.preventDefault(); void search(q); }}>
          <Search size={16} aria-hidden />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש לפי שם או תיאור" aria-label="חיפוש בספרייה" />
        </form>
        {error && <p className="err" role="alert">{error}</p>}
        {files.length === 0 ? <div className="g empty"><b>{q ? 'לא נמצאו קבצים' : 'הספרייה ריקה'}</b><p>קבצים שתעלו יופיעו כאן.</p></div> : (
          <MediaGrid files={files} onPick={setSel} />
        )}
      </div>
      <Sheet open={!!sel} onClose={() => setSel(null)} title="פרטי הקובץ" labelId="media-file">
        {sel && (
          <FileDetails key={sel.id} file={sel} show={show}
            onSaved={(f) => { setFiles((x) => x.map((y) => (y.id === f.id ? f : y))); setSel(null); }}
            onDeleted={(id) => { setFiles((x) => x.filter((y) => y.id !== id)); setSel(null); show({ text: 'הקובץ נמחק' }, 2200); }} />
        )}
      </Sheet>
      <Toast toast={toast} onClose={hide} />
    </>
  );
}

function FileDetails({ file, onSaved, onDeleted, show }: {
  file: MediaFile;
  onSaved: (f: MediaFile) => void;
  onDeleted: (id: string) => void;
  show: (t: { text: string; tone?: 'ok' | 'error' }, ms?: number) => void;
}) {
  const [name, setName] = useState(file.name);
  const [alt, setAlt] = useState(file.alt);
  const [pending, run] = useTransition();
  const [sure, setSure] = useState(false);
  return (
    <div className="form">
      <div className="mtile__img" style={{ aspectRatio: '16/10' }}><Thumb file={file} /></div>
      <p className="note">{file.type} · {size(file.size)} · הועלה {dateTime(file.createdAt)}{file.createdBy ? ` · ${file.createdBy.split('@')[0]}` : ''}</p>
      <label className="field"><span className="field__label">שם</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} /></label>
      <label className="field"><span className="field__label">תיאור לנגישות ולגוגל</span><input className="input" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={300} placeholder="מה רואים בתמונה" /></label>
      {file.url && (
        <button type="button" className="btn btn--glass btn--sm" style={{ justifySelf: 'start' }} onClick={async () => { try { await navigator.clipboard.writeText(file.url!); show({ text: 'הכתובת הועתקה' }, 1800); } catch { show({ text: 'ההעתקה נכשלה', tone: 'error' }); } }}>
          <Copy size={15} aria-hidden /> העתקת כתובת הקובץ
        </button>
      )}
      <div className="note--box">
        <b style={{ display: 'block', marginBottom: 6 }}>{file.usage.length ? `בשימוש ב־${file.usage.length} מקומות` : 'לא בשימוש באף עמוד'}</b>
        {file.usage.length > 0 && <ul style={{ paddingInlineStart: 18, display: 'grid', gap: 4 }}>{file.usage.map((u) => <li key={u.key}><Link href={usageHref(u)}>{u.title}</Link></li>)}</ul>}
      </div>
      <div className="form__row" style={{ justifyContent: 'space-between' }}>
        {sure ? (
          <button type="button" className="btn btn--danger btn--sm" disabled={pending} onClick={() => run(async () => {
            const r = await deleteMedia(file.id, true);
            if (!r.ok) return show({ text: r.error, tone: 'error' });
            onDeleted(file.id);
          })}>{file.usage.length ? 'למחוק בכל זאת' : 'מחיקה סופית'}</button>
        ) : (
          <button type="button" className="btn btn--ghost btn--sm" style={{ color: 'var(--danger)' }} onClick={() => setSure(true)}><Trash2 size={15} aria-hidden /> מחיקה</button>
        )}
        <button type="button" className="btn btn--primary btn--sm" disabled={pending} onClick={() => run(async () => {
          const r = await updateMedia(file.id, name, alt);
          if (!r.ok) return show({ text: r.error, tone: 'error' });
          onSaved({ ...file, name, alt });
        })}>שמירה</button>
      </div>
      {sure && file.usage.length > 0 && <p className="form__error">הקובץ בשימוש. אחרי המחיקה הוא ייעלם מהמקומות האלה באתר.</p>}
    </div>
  );
}
