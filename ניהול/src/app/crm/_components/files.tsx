'use client';

import { Download, Eye, EyeOff, FileText, Image as ImageIcon, Paperclip, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { bytes, relDay } from '@/lib/crm/format';
import type { FileRow } from '@/lib/crm/types';
import type { ActionResult } from '@/lib/types';
import { BASE_PATH } from '@/config/base-path';
import { beginUpload, finishUpload, setFile } from '../actions';
import { Button, useAction } from './ui';

export const ACCEPT = '.pdf,.jpg,.jpeg,.png,.webp,.heic,.txt,.csv,.zip,.docx,.xlsx,.pptx,.mp4,.mov,.ttf,.otf,.woff,.woff2';
export const fileUrl = (id: string, view = false) => `${BASE_PATH}/api/crm/files/${id}${view ? '?view=1' : ''}`;

/** One file into private storage. The caller shows progress and errors. */
export async function sendFile(file: File, to: { clientId?: string | null; projectId?: string | null; taskId?: string | null }, onProgress: (p: number) => void): Promise<ActionResult<{ id: string }>> {
  // browsers report font files in several ways, or not at all: the extension decides
  const font = /\.(ttf|otf|woff2?)$/i.exec(file.name)?.[1];
  const mime = font ? `font/${font.toLowerCase()}` : file.type || (file.name.toLowerCase().endsWith('.heic') ? 'image/heic' : '');
  const t = await beginUpload({ name: file.name, mime, bytes: file.size, ...to });
  if (!t.ok) return t;
  onProgress(0);
  const ok = await new Promise<boolean>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', t.data.url);
    xhr.setRequestHeader('content-type', mime);
    if (t.data.kind === 'supabase') xhr.setRequestHeader('x-upsert', 'false');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.send(file);
  });
  return ok ? { ok: true, data: { id: t.data.id } } : { ok: false, error: 'ההעלאה נכשלה. אפשר לנסות שוב.' };
}

/** Upload straight to private storage. A failure keeps nothing half-uploaded visible; retry is safe. */
export function Uploader({ clientId, projectId, taskId, onDone, label = 'העלאת קובץ' }: { clientId?: string | null; projectId?: string | null; taskId?: string | null; onDone?: (f: FileRow) => void; label?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const { run } = useAction();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pick = async (file: File) => {
    setError(null);
    const t = await sendFile(file, { clientId, projectId, taskId }, setProgress);
    setProgress(null);
    if (!t.ok) { setError(t.error); return; }
    const r = await run(() => finishUpload(t.data.id), { ok: 'הקובץ נשמר' });
    if (r.ok) onDone?.(r.data);
  };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <input ref={input} type="file" accept={ACCEPT} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pick(f); }} />
      <Button variant="line" onClick={() => input.current?.click()} busy={progress !== null} aria-describedby="upl-hint">
        <Upload aria-hidden />{progress !== null ? `מעלה ${Math.round(progress * 100)}%` : label}
      </Button>
      {progress !== null ? <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress * 100}%` }} /></div> : null}
      <span id="upl-hint" className="small faint">עד 15MB · PDF, תמונות, מסמכי Office, ZIP, וידאו. הקבצים פרטיים עד שמשתפים.</span>
      {error ? <p className="cf__err" role="alert">{error}</p> : null}
    </div>
  );
}

export function FileItem({ f, showClient }: { f: FileRow; showClient?: boolean }) {
  const { run, pending } = useAction();
  const Icon = f.mime.startsWith('image/') ? ImageIcon : f.mime === 'application/pdf' ? FileText : Paperclip;
  const viewable = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(f.mime);
  return (
    <div className="li">
      <span className="tl__icon" aria-hidden><Icon /></span>
      <span className="li__main">
        <a className="li__title link" href={fileUrl(f.id, viewable)} target={viewable ? '_blank' : undefined} rel="noopener">{f.name}</a>
        <span className="li__sub">{bytes(f.bytes)} · {relDay(f.createdAt)}{showClient && f.clientName ? ` · ${f.clientName}` : ''}{f.projectTitle ? ` · ${f.projectTitle}` : ''}{f.uploadedByKind === 'portal' ? ' · מהלקוח' : ''}</span>
      </span>
      <span className="li__end">
        <span className={`bdg ${f.visibility === 'client' ? 'bdg--lime' : 'bdg--line'}`}>{f.visibility === 'client' ? 'משותף ללקוח' : 'פנימי'}</span>
        {f.clientId ? (
          <Button size="sm" variant="ghost" icon busy={pending} aria-label={f.visibility === 'client' ? `הסתר מהלקוח: ${f.name}` : `שתף עם הלקוח: ${f.name}`}
            onClick={() => run(() => setFile(f.id, f.visibility === 'client' ? 'hide' : 'share'), { ok: f.visibility === 'client' ? 'הקובץ הוסתר מהפורטל' : 'הקובץ שותף בפורטל' })}>
            {f.visibility === 'client' ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
          </Button>
        ) : null}
        <a className="cb cb--ghost cb--sm cb--icon" href={fileUrl(f.id)} aria-label={`הורדה: ${f.name}`}><Download aria-hidden /></a>
        <Button size="sm" variant="ghost" icon disabled={pending} aria-label={`העבר לארכיון: ${f.name}`}
          onClick={() => { if (confirm(`להעביר את ״${f.name}״ לארכיון? הקובץ יוסתר מכל התצוגות.`)) void run(() => setFile(f.id, 'archive'), { ok: 'הועבר לארכיון' }); }}>
          <Trash2 aria-hidden />
        </Button>
      </span>
    </div>
  );
}
