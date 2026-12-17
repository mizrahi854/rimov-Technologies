'use client';

import { ArrowRight, EyeOff, Send, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Sheet, Toast, useToast } from '@/app/references/_components/ui';
import { collectionFields, COLLECTIONS, itemTitle, type Data, type ItemType } from '@/lib/site/content';
import { siteFileUrl } from '@/lib/site/media-url';
import type { SiteItem } from '@/lib/site/types';
import { deleteItem, publishItem, restoreItem, saveItem } from '../actions';
import { ago } from './format';
import { ProjectShots } from './ProjectShots';
import { SchemaForm } from './SchemaForm';
import { Versions } from './useDoc';

type Ctx = { templates: { value: string; label: string }[]; projects: { value: string; label: string }[]; categories: string[] };

export function ItemEditor({ type, slug, initial, ctx }: { type: ItemType; slug: string; initial: SiteItem | null; ctx: Ctx }) {
  const router = useRouter();
  const { toast, show, hide } = useToast();
  const [item, setItem] = useState(initial);
  const [draft, setDraft] = useState<Data>(initial?.draft ?? {});
  const [pending, run] = useTransition();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fields = collectionFields(type, ctx);
  const meta = COLLECTIONS[type];
  const changed = JSON.stringify(draft) !== JSON.stringify(item?.draft ?? {});
  const hasTitle = !!String(draft[meta.titleKey] ?? '').trim();

  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [changed]);

  const persist = async () => {
    const r = await saveItem(item?.id ?? null, type, draft);
    if (!r.ok) {
      show({ text: r.error, tone: 'error' });
      return null;
    }
    setItem(r.data);
    setDraft(r.data.draft);
    if (!item) router.replace(`/site/${slug}/${r.data.id}`);
    return r.data;
  };

  const save = () => run(async () => {
    if (await persist()) show({ text: 'הטיוטה נשמרה. עוד לא באתר' }, 2400);
  });
  const publish = (live: boolean) => run(async () => {
    const saved = changed || !item ? await persist() : item;
    if (!saved) return;
    const r = await publishItem(saved.id, live);
    if (!r.ok) return show({ text: r.error, tone: 'error' });
    setItem(r.data);
    setDraft(r.data.draft);
    show({ text: live ? 'פורסם באתר' : 'הוסתר מהאתר. נשמר כטיוטה' }, 2600);
  });

  const state = !item ? 'חדש, עוד לא נשמר' : changed ? 'יש שינויים שלא נשמרו' : item.published ? (item.dirty ? 'באתר · יש טיוטה שלא פורסמה' : 'באתר ומעודכן') : 'טיוטה, לא מופיע באתר';
  const cover = String(draft.cover ?? draft.image ?? draft.photo ?? '');

  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <p className="ph__eyebrow"><Link href={`/site/${slug}`}><ArrowRight size={14} aria-hidden /> {meta.title}</Link></p>
          <h1 className="ph__title">{hasTitle ? itemTitle(type, draft) : `${meta.single} חדש${type === 'testimonial' || type === 'post' ? 'ה' : ''}`}</h1>
        </div>
      </header>

      <div className="savebar g g--solid" role="region" aria-label="שמירה ופרסום">
        <span className="savebar__state" aria-live="polite">
          <span className={`state-dot ${changed || item?.dirty ? 'state-dot--draft' : item?.published ? 'state-dot--live' : ''}`} />
          <span><b>{state}</b>{item?.publishedAt ? ` · פורסם ${ago(item.publishedAt)}` : ''}</span>
        </span>
        {item?.published && <button type="button" className="btn btn--ghost btn--sm" onClick={() => publish(false)} disabled={pending}><EyeOff size={15} aria-hidden /> הסתרה מהאתר</button>}
        <button type="button" className="btn btn--glass btn--sm" onClick={save} disabled={pending || !changed || !hasTitle}>שמירת טיוטה</button>
        <button type="button" className="btn btn--lime btn--sm" onClick={() => publish(true)} disabled={pending || !hasTitle || (!!item?.published && !item.dirty && !changed)}>
          <Send size={15} aria-hidden /> {item?.published ? 'עדכון באתר' : 'פרסום לאתר'}
        </button>
      </div>

      <div className="editor" style={{ marginTop: 12 }}>
        <div className="editor__main">
          {type === 'project' && <ProjectShots draft={draft} onChange={setDraft} notify={(text, error) => show({ text, tone: error ? 'error' : 'ok' }, error ? undefined : 3200)} />}
          <section className="g sect"><SchemaForm fields={fields} value={draft} onChange={setDraft} /></section>
          {item && (
            <button type="button" className="btn btn--ghost btn--sm" style={{ justifySelf: 'start', color: 'var(--danger)' }} onClick={() => setConfirmDelete(true)}>
              <Trash2 size={15} aria-hidden /> מחיקת ה{meta.single}
            </button>
          )}
        </div>
        <aside className="editor__aside">
          <section className="g pv" aria-label="תצוגה מקדימה">
            <b style={{ fontSize: 15 }}>כך זה ייראה בכרטיס</b>
            <div className="pv__stage">
              <div className="pv__frame">
                {cover && (/\.(mp4|webm|mov)$/.test(cover)
                  ? <video className="pv__img" style={{ marginTop: 0, borderRadius: 0 }} src={siteFileUrl(cover)} muted />
                  // eslint-disable-next-line @next/next/no-img-element
                  : <img className="pv__img" style={{ marginTop: 0, borderRadius: 0 }} src={siteFileUrl(cover)} alt="" />)}
                <div className="pv__sec" style={{ borderBottom: 0 }}>
                  {type === 'testimonial' ? (
                    <>
                      <p className="pv__h" style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.4 }}>״{String(draft.quote ?? '') || 'הציטוט יופיע כאן'}״</p>
                      <p className="pv__p"><b>{String(draft.name ?? '')}</b>{draft.role ? ` · ${String(draft.role)}` : ''}</p>
                    </>
                  ) : (
                    <>
                      {(draft.field || draft.category) ? <p className="pv__k">{String(draft.field ?? draft.category)}</p> : null}
                      <p className="pv__h" style={{ fontSize: 22 }}>{itemTitle(type, draft)}</p>
                      <p className="pv__p">{String(draft.summary ?? draft.excerpt ?? '')}</p>
                      {Array.isArray(draft.built) && draft.built.length > 0 && <p className="pv__p" style={{ fontSize: 12.5 }}>{(draft.built as string[]).join(' · ')}</p>}
                      {draft.ctaLabel ? <span className="pv__btn">{String(draft.ctaLabel)}</span> : null}
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>
          {item && (
            <Versions versions={item.versions ?? []} current={item.published ? item.version : -1} pending={pending}
              onRestore={(v) => run(async () => {
                const r = await restoreItem(item.id, v);
                if (!r.ok) return show({ text: r.error, tone: 'error' });
                setItem(r.data);
                setDraft(r.data.draft);
                show({ text: `גרסה ${v} נטענה לטיוטה` }, 3000);
              })} />
          )}
        </aside>
      </div>

      <Sheet open={confirmDelete} onClose={() => setConfirmDelete(false)} title={`מחיקת ה${meta.single}`} labelId="del-item">
        {confirmDelete && (
          <div className="form">
            <p className="prose">ה{meta.single} ״{itemTitle(type, draft)}״ יימחק מהניהול ומהאתר, יחד עם כל הגרסאות שלו. אי אפשר לבטל.</p>
            <div className="form__row">
              <button type="button" className="btn btn--ghost" onClick={() => setConfirmDelete(false)}>ביטול</button>
              <button type="button" className="btn btn--danger" disabled={pending} onClick={() => run(async () => {
                const r = await deleteItem(item!.id);
                if (!r.ok) return show({ text: r.error, tone: 'error' });
                router.push(`/site/${slug}`);
              })}>מחיקה</button>
            </div>
          </div>
        )}
      </Sheet>
      <Toast toast={toast} onClose={hide} />
    </>
  );
}
