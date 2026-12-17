'use client';

import { Film, X } from 'lucide-react';
import { useRef, useState, useTransition } from 'react';
import { parseLinkInput } from '@/lib/links';
import { formatSize, type RefItem } from '@/lib/types';
import { addFileItem, addLink, attachMedia, discardUpload, updateItem } from '../actions';
import { Sheet } from './ui';
import { ACCEPT, MAX_MB, useUpload } from './useUpload';

export function AddLinkSheet({
  open,
  initial = '',
  source = 'paste',
  onClose,
  onAdded,
}: {
  open: boolean;
  initial?: string;
  source?: 'paste' | 'share_target';
  onClose: () => void;
  onAdded: (status: 'created' | 'exists', item: RefItem, match?: 'link' | 'visual') => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="הוסף רפרנס" labelId="add-title">
      {open && <AddBody initial={initial} source={source} onAdded={onAdded} />}
    </Sheet>
  );
}

const KIND_HE = { post: 'פוסט', reel: 'Reel', video: 'סרטון', tiktok: 'TikTok' } as const;

function AddBody({ initial, source, onAdded }: { initial: string; source: 'paste' | 'share_target'; onAdded: (s: 'created' | 'exists', i: RefItem, match?: 'link' | 'visual') => void }) {
  const [value, setValue] = useState(initial);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { upload, progress, error: uploadError } = useUpload();
  const fileInput = useRef<HTMLInputElement>(null);
  const hint = value.trim() ? parseLinkInput(value) : null;
  const canSave = !!value.trim() || !!file;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      setError(null);
      const up = file ? await upload(file) : null;
      if (file && !up) return; // upload error is shown by the hook

      // File only → new file item.
      if (!value.trim() && up) {
        const r = await addFileItem(up.path, up.type, up.size, note);
        if (!r.ok) {
          await discardUpload(up.path);
          return setError(`${r.error}. הרפרנס לא נשמר.`);
        }
        return onAdded('created', r.data.item);
      }

      const r = await addLink(value, source);
      if (!r.ok) {
        if (up) await discardUpload(up.path);
        return setError(r.error);
      }
      let item = r.data.item;
      if (r.data.status === 'exists') {
        // Already saved (same link, or the same video under another link): add nothing.
        if (up) await discardUpload(up.path);
        return onAdded('exists', item, r.data.match);
      }
      if (up) {
        const a = await attachMedia(item.id, up.path, up.type, up.size);
        if (!a.ok) {
          await discardUpload(up.path);
          return setError(`הקישור נשמר, אבל הסרטון לא צורף: ${a.error}`);
        }
        item = a.data;
      }
      if (note.trim() && !item.note) {
        const u = await updateItem(item.id, item.title ?? '', note);
        if (u.ok) item = u.data;
      }
      onAdded(r.data.status, item);
    });
  };

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) setValue(t);
    } catch {
      setError('אין הרשאה לקרוא מהלוח. הדבק ידנית.');
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span className="field__label">קישור מאינסטגרם או מטיקטוק</span>
        <textarea
          className="input input--area"
          dir="ltr"
          rows={2}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="https://www.tiktok.com/@…/video/…"
          data-autofocus
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          inputMode="url"
          aria-describedby="add-hint"
        />
      </label>
      <p id="add-hint" className="form__hint">
        {hint?.ok ? `זוהה ${KIND_HE[hint.link.kind]}${hint.link.kind === 'tiktok' ? ' · יתנגן בתוך RIMOV' : ''}`
          : hint && !hint.ok && hint.reason === 'share_link' ? 'קישור שיתוף. ננסה לזהות אותו בשמירה.'
          : 'סרטוני טיקטוק מתנגנים בתוך RIMOV. מאינסטגרם תוצג הכריכה.'}
      </p>

      <div className="field">
        <span className="field__label">סרטון שהורדת (לא חובה)</span>
        {file ? (
          <div className="filechip">
            <Film size={18} strokeWidth={1.5} aria-hidden />
            <span className="filechip__name">{file.name}</span>
            <span className="filechip__size">{formatSize(file.size)}</span>
            <button type="button" className="iconbtn iconbtn--sm" onClick={() => setFile(null)} aria-label="הסר קובץ" disabled={pending}>
              <X size={16} strokeWidth={1.75} aria-hidden />
            </button>
          </div>
        ) : (
          <button type="button" className="filepick" onClick={() => fileInput.current?.click()}>
            <Film size={20} strokeWidth={1.4} aria-hidden />
            <span>בחר סרטון או תמונה מהטלפון</span>
          </button>
        )}
        <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        <span className="form__hint">עד {MAX_MB}MB. באינסטגרם: שיתוף ← הורדה, ואז בחר את הסרטון מהגלריה.</span>
      </div>

      <label className="field">
        <span className="field__label">תיאור (לא חובה)</span>
        <textarea className="input input--area" rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="מה אהבת כאן" />
      </label>

      {progress !== null && (
        <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="העלאת סרטון">
          <span style={{ transform: `scaleX(${progress})` }} />
        </div>
      )}
      {(error || uploadError) && <p className="form__error" role="alert">{error ?? uploadError}</p>}
      <div className="form__row">
        <button type="button" className="btn btn--ghost" onClick={paste}>הדבק מהלוח</button>
        <button className="btn btn--primary" disabled={pending || !canSave}>
          {progress !== null ? `מעלה ${Math.round(progress * 100)}%` : pending ? 'שומר…' : 'שמור לממתינים'}
        </button>
      </div>
    </form>
  );
}
