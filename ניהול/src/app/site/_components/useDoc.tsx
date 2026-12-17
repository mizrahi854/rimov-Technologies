'use client';

import { History, RotateCcw, Send } from 'lucide-react';
import { useEffect, useState, useTransition } from 'react';
import type { SiteDoc, VersionRef } from '@/lib/site/types';
import { publishDoc, restoreDoc, saveDoc } from '../actions';
import { ago, dateTime } from './format';

type Show = (t: { text: string; tone?: 'ok' | 'error' }, ms?: number) => void;

/**
 * Editing state for a doc (page, settings, questionnaire, demos): a local draft,
 * "save draft", "publish" and "restore version". Unsaved changes block leaving the page.
 */
export function useDoc<T>(initial: SiteDoc<T>, show: Show, validate?: (draft: T) => string[]) {
  const [doc, setDoc] = useState(initial);
  const [draft, setDraft] = useState<T>(initial.draft);
  const [pending, run] = useTransition();
  const changed = JSON.stringify(draft) !== JSON.stringify(doc.draft);

  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed]);

  const save = () =>
    run(async () => {
      const r = await saveDoc<T>(doc.key, draft);
      if (!r.ok) return show({ text: r.error, tone: 'error' });
      setDoc(r.data);
      show({ text: 'הטיוטה נשמרה. עוד לא באתר' }, 2400);
    });

  const publish = () =>
    run(async () => {
      const problems = validate?.(draft) ?? [];
      if (problems.length) return show({ text: `אי אפשר לפרסם: ${problems[0]}`, tone: 'error' }, 6000);
      if (changed) {
        const s = await saveDoc<T>(doc.key, draft);
        if (!s.ok) return show({ text: s.error, tone: 'error' });
      }
      const r = await publishDoc<T>(doc.key);
      if (!r.ok) return show({ text: r.error, tone: 'error' });
      setDoc(r.data);
      setDraft(r.data.draft);
      show({ text: `פורסם · גרסה ${r.data.version}` }, 2800);
    });

  const restore = (version: number) =>
    run(async () => {
      const r = await restoreDoc<T>(doc.key, version);
      if (!r.ok) return show({ text: r.error, tone: 'error' });
      setDoc(r.data);
      setDraft(r.data.draft);
      show({ text: `גרסה ${version} נטענה לטיוטה. כדי שתעלה לאתר צריך לפרסם` }, 4000);
    });

  return { doc, draft, setDraft, changed, pending, save, publish, restore, discard: () => setDraft(doc.draft) };
}

export function SaveBar({ changed, dirty, pending, version, publishedAt, updatedBy, onSave, onPublish, onDiscard, publishLabel = 'פרסום לאתר' }: {
  changed: boolean;
  dirty: boolean;
  pending: boolean;
  version: number;
  publishedAt: string | null;
  updatedBy: string | null;
  onSave: () => void;
  onPublish: () => void;
  onDiscard: () => void;
  publishLabel?: string;
}) {
  const state = changed ? 'יש שינויים שלא נשמרו' : dirty ? 'טיוטה שמורה שעוד לא פורסמה' : version ? 'מפורסם ומעודכן' : 'עוד לא פורסם';
  return (
    <div className="savebar g g--solid" role="region" aria-label="שמירה ופרסום">
      <span className="savebar__state" aria-live="polite">
        <span className={`state-dot ${changed || dirty ? 'state-dot--draft' : version ? 'state-dot--live' : ''}`} />
        <span><b>{state}</b>{publishedAt ? ` · גרסה ${version} פורסמה ${ago(publishedAt)}` : ''}{updatedBy && changed === false && dirty ? ` · ${updatedBy.split('@')[0]}` : ''}</span>
      </span>
      {changed && <button type="button" className="btn btn--ghost btn--sm" onClick={onDiscard} disabled={pending}>ביטול שינויים</button>}
      <button type="button" className="btn btn--glass btn--sm" onClick={onSave} disabled={!changed || pending}>שמירת טיוטה</button>
      <button type="button" className="btn btn--lime btn--sm" onClick={onPublish} disabled={pending || (!changed && !dirty)}>
        <Send size={15} aria-hidden /> {pending ? 'רגע…' : publishLabel}
      </button>
    </div>
  );
}

export function Versions({ versions, current, onRestore, pending }: { versions: VersionRef[]; current: number; onRestore: (v: number) => void; pending: boolean }) {
  return (
    <section className="g sect">
      <p className="sect__title"><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><History size={17} aria-hidden /> היסטוריית פרסומים</span><small>{versions.length ? `${versions.length} גרסאות` : ''}</small></p>
      {versions.length === 0 ? <p className="note">עוד לא פורסם. אחרי כל פרסום נשמרת כאן גרסה שאפשר לחזור אליה.</p> : (
        <ul className="versions">
          {versions.map((v) => (
            <li key={v.id}>
              <b>גרסה {v.version}</b>
              <span>{dateTime(v.at)}{v.by ? ` · ${v.by.includes('@') ? v.by.split('@')[0] : v.by}` : ''}</span>
              {v.version === current ? <span className="tag-mini tag-mini--lime" style={{ flex: 'none' }}>באתר</span> : (
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => onRestore(v.version)} disabled={pending}><RotateCcw size={14} aria-hidden /> שחזור</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
