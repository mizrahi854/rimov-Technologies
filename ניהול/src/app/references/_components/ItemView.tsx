'use client';

import { ChevronRight, Film, FolderPlus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { formatSize, type Category, type RefItem } from '@/lib/types';
import { attachMedia, detachMedia, discardUpload, setItemCategories, updateItem } from '../actions';
import { AssignSheet, type AssignResult } from './AssignSheet';
import { CopyLinkButton } from './CopyLinkButton';
import { DeleteItemSheet } from './DeleteItemSheet';
import { kindLabel, MediaStage } from './Preview';
import { Toast, Url, useToast } from './ui';
import { ACCEPT, MAX_MB, useUpload } from './useUpload';

const SOURCE: Record<RefItem['source'], string> = {
  shortcut: 'קיצור אייפון', paste: 'הדבקה', import: 'ייבוא', share_target: 'שיתוף מהדפדפן', upload: 'העלאה',
};

export function ItemView({ initial, categories: initialCats }: { initial: RefItem; categories: Category[] }) {
  const router = useRouter();
  const [item, setItem] = useState(initial);
  const [cats, setCats] = useState(initialCats);
  const [title, setTitle] = useState(initial.title ?? '');
  const [note, setNote] = useState(initial.note ?? '');
  const [assign, setAssign] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [mediaBusy, startMedia] = useTransition();
  const { upload, progress, error: uploadError } = useUpload();
  const fileInput = useRef<HTMLInputElement>(null);
  const { toast, show, hide } = useToast();
  const dirty = title !== (item.title ?? '') || note !== (item.note ?? '');

  const undo = async (r: AssignResult) => {
    const res = await setItemCategories(r.item.id, r.previous);
    if (!res.ok) return show({ text: res.error, tone: 'error', action: { label: 'נסה שוב', run: () => void undo(r) } });
    setItem(res.data.item);
    show({ text: 'השיוך בוטל' }, 3000);
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    startMedia(async () => {
      const up = await upload(file);
      if (!up) return;
      const r = await attachMedia(item.id, up.path, up.type, up.size);
      if (!r.ok) {
        await discardUpload(up.path);
        return show({ text: `הסרטון לא צורף: ${r.error}`, tone: 'error' });
      }
      setItem(r.data);
      show({ text: item.media ? 'הסרטון הוחלף' : 'הסרטון נשמר. הוא ינוגן כאן בתוך RIMOV' });
    });
  };

  const removeFile = () =>
    startMedia(async () => {
      const r = await detachMedia(item.id);
      if (!r.ok) return show({ text: r.error, tone: 'error' });
      setItem(r.data);
      show({ text: 'הסרטון הוסר. הכריכה מאינסטגרם תוצג במקומו' }, 3500);
    });

  const goBack = () => (history.length > 1 ? router.back() : router.push('/references'));
  return (
    <div className="detail">
      <div className="detail__media">
        <MediaStage item={item} autoStart />
        <button type="button" className="glass-dot glass-dot--lg detail__back" onClick={goBack} aria-label="חזרה לרפרנסים">
          <ChevronRight size={22} strokeWidth={2.2} aria-hidden />
        </button>
      </div>

      <main className="detail__body">
        <header className="detail__head">
          <h1 className="detail__title">{item.title || kindLabel(item)}</h1>
          <p className="meta">
            {kindLabel(item)} · נשמר {new Date(item.createdAt).toLocaleDateString('he-IL')} · {SOURCE[item.source]}
          </p>
        </header>

        <section className="block">
          <h2 className="block__label">קטגוריות</h2>
          <div className="block__card">
            {item.categories.length ? (
              <ul className="chips">
                {item.categories.map((c) => <li key={c.id}><Link className="chip chip--link" href={`/references/c/${c.id}`}>{c.name}</Link></li>)}
              </ul>
            ) : <p className="muted">ממתין למיון</p>}
            <button type="button" className="btn btn--tinted btn--sm" onClick={() => setAssign(true)}>
              <FolderPlus size={16} strokeWidth={1.8} aria-hidden /> שייך לקטגוריה
            </button>
          </div>
        </section>

        <form
          className="block"
          onSubmit={(e) => {
            e.preventDefault();
            startSave(async () => {
              setError(null);
              const r = await updateItem(item.id, title, note);
              if (!r.ok) return setError(`${r.error}. השינויים לא נשמרו.`);
              setItem(r.data);
              show({ text: 'התיאור נשמר' }, 2500);
            });
          }}
        >
          <h2 className="block__label">תיאור</h2>
          <div className="block__card block__card--fields">
            <input className="field-inset" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={300} placeholder="כותרת" aria-label="כותרת" />
            <textarea className="field-inset field-inset--area" rows={4} value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="מה אהבת כאן, למה לשמור את זה" aria-label="תיאור" />
          </div>
          {error && <p className="form__error" role="alert">{error}</p>}
          {dirty && <button className="btn btn--primary btn--block" disabled={saving}>{saving ? 'שומר…' : 'שמור תיאור'}</button>}
        </form>

        <section className="block">
          <h2 className="block__label">סרטון בתוך RIMOV</h2>
          <div className="block__card">
            <p className="muted small">
              {item.media
                ? `שמור כקובץ (${formatSize(item.media.size)}). מתנגן כאן בלי לעבור לאינסטגרם.`
                : 'הורד את הסרטון באינסטגרם (שיתוף ← הורדה) וצרף אותו כאן כדי שיתנגן בתוך RIMOV.'}
            </p>
            <div className="row">
              <button type="button" className="btn btn--tinted btn--sm" onClick={() => fileInput.current?.click()} disabled={mediaBusy}>
                <Film size={16} strokeWidth={1.8} aria-hidden />
                {progress !== null ? `מעלה ${Math.round(progress * 100)}%` : item.media ? 'החלף סרטון' : 'צרף סרטון'}
              </button>
              {item.media && item.url && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={removeFile} disabled={mediaBusy}>הסר סרטון</button>
              )}
            </div>
            <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
            {progress !== null && (
              <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="העלאת סרטון">
                <span style={{ transform: `scaleX(${progress})` }} />
              </div>
            )}
            {uploadError && <p className="form__error" role="alert">{uploadError}</p>}
            <p className="form__hint">סרטון עד <bdi>{MAX_MB}MB</bdi></p>
          </div>
        </section>

        {item.url && (
          <section className="block">
            <h2 className="block__label">קישור</h2>
            <div className="block__card block__card--row">
              <Url href={item.url} />
              <CopyLinkButton url={item.url} />
            </div>
          </section>
        )}

        <ul className="group">
          <li>
            <button type="button" className="group__row group__row--danger" onClick={() => setConfirmDel(true)}>
              <Trash2 size={19} strokeWidth={1.8} aria-hidden /> <span>מחק רפרנס</span>
            </button>
          </li>
        </ul>
      </main>

      <AssignSheet
        item={assign ? item : null}
        categories={cats}
        onClose={() => setAssign(false)}
        onSaved={(r) => {
          setAssign(false);
          setItem(r.item);
          show({ text: r.item.categories.length ? `שויך ל־${r.item.categories.map((c) => c.name).join(', ')}` : 'הוחזר לממתינים', action: { label: 'בטל', run: () => void undo(r) } });
        }}
        onCategoryCreated={(c) => setCats((cs) => [c, ...cs])}
      />
      <DeleteItemSheet item={confirmDel ? item : null} onClose={() => setConfirmDel(false)} onDeleted={() => router.replace('/references')} />
      <Toast toast={toast} onClose={hide} />
    </div>
  );
}
