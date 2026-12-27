'use client';

import { Film, ImageIcon, Search, Upload } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Sheet } from '@/app/references/_components/ui';
import { siteFileUrl } from '@/lib/site/media-url';
import type { MediaFile } from '@/lib/site/types';
import { siteWrites } from '@/lib/site/writes';
import { listMedia } from '../actions';
import { size } from './format';

export const SITE_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,image/svg+xml,video/mp4,video/webm,video/quicktime';
const MAX_MB = 200;

/** Uploads straight from the browser to the site bucket, then registers the file in the library. */
export function useSiteUpload() {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const upload = useCallback(async (file: File): Promise<MediaFile | null> => {
    setError(null);
    const type = file.type || (file.name.toLowerCase().endsWith('.mov') ? 'video/quicktime' : '');
    if (!SITE_ACCEPT.split(',').includes(type)) {
      setError('סוג הקובץ לא נתמך. אפשר תמונה (JPG, PNG, WebP, SVG) או סרטון (MP4, WebM, MOV).');
      return null;
    }
    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`הקובץ גדול מ־${MAX_MB}MB.`);
      return null;
    }
    const target = await siteWrites.requestSiteUpload(type, file.size);
    if (!target.ok) {
      setError(target.error);
      return null;
    }
    setProgress(0);
    const ok = await new Promise<boolean>((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', target.data.url);
      xhr.setRequestHeader('content-type', type);
      if (target.data.kind === 'supabase') xhr.setRequestHeader('x-upsert', 'false');
      xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(e.loaded / e.total);
      xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
      xhr.onerror = () => resolve(false);
      xhr.send(file);
    });
    if (!ok) {
      setProgress(null);
      setError('ההעלאה נכשלה. אפשר לנסות שוב.');
      return null;
    }
    const r = await siteWrites.registerMedia(target.data.path, file.name.replace(/\.[^.]+$/, ''), type, file.size);
    setProgress(null);
    if (!r.ok) {
      await siteWrites.discardSiteUpload(target.data.path);
      setError(r.error);
      return null;
    }
    return r.data;
  }, []);
  return { upload, progress, error, setError };
}

export function Thumb({ file, path }: { file?: MediaFile | null; path?: string }) {
  const p = file?.path ?? path ?? '';
  const src = file?.url || siteFileUrl(p);
  if (!p || !src) return <ImageIcon size={20} aria-hidden />;
  // eslint-disable-next-line @next/next/no-img-element
  return /\.(mp4|webm|mov)$/.test(p) ? <video src={`${src}#t=0.1`} muted preload="metadata" /> : <img src={src} alt="" loading="lazy" />;
}

export function MediaGrid({ files, picked, onPick }: { files: MediaFile[]; picked?: string; onPick: (f: MediaFile) => void }) {
  return (
    <div className="mgrid">
      {files.map((f) => (
        <button key={f.id} type="button" className={`mtile g${picked === f.path ? ' is-picked' : ''}`} onClick={() => onPick(f)} aria-pressed={picked === f.path}>
          <span className="mtile__img">
            <Thumb file={f} />
            {f.usage.length > 0 && <span className="mtile__use">בשימוש · {f.usage.length}</span>}
          </span>
          <span className="mtile__name">{f.name}</span>
          <span className="mtile__meta"><span>{f.type.startsWith('video') ? <Film size={12} aria-label="סרטון" /> : <ImageIcon size={12} aria-label="תמונה" />}</span>{size(f.size)}</span>
        </button>
      ))}
    </div>
  );
}

export function UploadDrop({ onUploaded, compact = false }: { onUploaded: (f: MediaFile) => void; compact?: boolean }) {
  const { upload, progress, error } = useSiteUpload();
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const handle = async (files: FileList | null) => {
    for (const f of Array.from(files ?? [])) {
      const r = await upload(f);
      if (r) onUploaded(r);
    }
  };
  return (
    <div
      className={`drop${over ? ' is-over' : ''}`}
      style={compact ? { padding: 16 } : undefined}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); void handle(e.dataTransfer.files); }}
    >
      <Upload size={22} aria-hidden />
      <span>{progress !== null ? `מעלה… ${Math.round(progress * 100)}%` : 'גוררים לכאן תמונה או סרטון'}</span>
      <button type="button" className="btn btn--glass btn--sm" onClick={() => input.current?.click()} disabled={progress !== null}>בחירת קבצים</button>
      <input ref={input} type="file" accept={SITE_ACCEPT} multiple hidden onChange={(e) => { void handle(e.target.files); e.target.value = ''; }} />
      {error && <p className="form__error" role="alert">{error}</p>}
    </div>
  );
}

/** Pick an existing file from the library or upload a new one. */
export function MediaPicker({ value, accept, onChange }: { value: string; accept: 'image' | 'video' | 'any'; onChange: (path: string) => void }) {
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<MediaFile[] | null>(null);
  const [q, setQ] = useState('');
  const current = files?.find((f) => f.path === value) ?? null;

  const load = useCallback(async (term = '') => {
    const r = await listMedia(term);
    if (r.ok) setFiles(r.data);
  }, []);

  const fits = (f: MediaFile) => accept === 'any' || f.type.startsWith(accept);
  return (
    <>
      <div className="mpick">
        <span className="mpick__thumb">{value ? <Thumb path={value} /> : <ImageIcon size={20} aria-hidden />}</span>
        <span className="mpick__info">{value ? current?.name ?? 'קובץ מהספרייה' : accept === 'video' ? 'לא נבחר סרטון' : 'לא נבחר קובץ'}</span>
        <button type="button" className="btn btn--glass btn--sm" onClick={() => { setOpen(true); void load(q); }}>{value ? 'החלפה' : 'בחירה'}</button>
        {value && <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange('')}>הסרה</button>}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="ספריית מדיה" labelId="media-pick">
        {open && (
          <div className="form">
            <UploadDrop compact onUploaded={(f) => { onChange(f.path); setOpen(false); setFiles((x) => [f, ...(x ?? [])]); }} />
            <form className="adm__search" style={{ margin: 0 }} onSubmit={(e) => { e.preventDefault(); void load(q); }}>
              <Search size={16} aria-hidden />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש לפי שם או תיאור" aria-label="חיפוש בספרייה" />
            </form>
            {files === null ? <p className="note">טוען…</p> : files.filter(fits).length === 0 ? <p className="note">אין עדיין קבצים מתאימים. אפשר להעלות למעלה.</p> : (
              <MediaGrid files={files.filter(fits)} picked={value} onPick={(f) => { onChange(f.path); setOpen(false); }} />
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}
