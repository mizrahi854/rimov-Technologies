'use client';

import { ArrowDown, ArrowUp, Plus, Star } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Toast, useToast } from '@/app/references/_components/ui';
import { COLLECTIONS, itemTitle, type ItemType } from '@/lib/site/content';
import type { SiteItem } from '@/lib/site/types';
import { arrangeItems } from '../actions';
import { ago } from './format';
import { Thumb } from './media';

const INTRO: Record<ItemType, string> = {
  project: 'תיק העבודות. הכוכב קובע מה מופיע בדף הבית, עד שלושה; בלי כוכב, שלושת הראשונים ברשימה. פרויקט חדש נוסף בסוף ומופיע רק בעמוד העבודות. החצים קובעים את הסדר.',
  service: 'השירותים שהאתר מציג. לכל שירות יש תיאור, תמונה, הדמיה קשורה וכפתור פנייה.',
  testimonial: 'רק המלצות אמיתיות שקיבלתם אישור לפרסם. לכל המלצה בוחרים איפה היא מופיעה.',
  post: 'מאמרים לבלוג. אפשר לכתוב ולפרסם מראש, והם יופיעו באתר כשאזור המאמרים יופעל בהגדרות.',
};

function cover(it: SiteItem) {
  const d = it.draft;
  return String(d.cover ?? d.image ?? d.photo ?? '');
}

export function CollectionList({ type, slug, initial, error }: { type: ItemType; slug: string; initial: SiteItem[]; error: string | null }) {
  const [items, setItems] = useState(initial);
  const [pending, run] = useTransition();
  const { toast, show, hide } = useToast();
  const meta = COLLECTIONS[type];

  const save = (next: SiteItem[]) => {
    setItems(next);
    run(async () => {
      const r = await arrangeItems(type, next.map((i) => i.id), next.filter((i) => i.featured).map((i) => i.id));
      if (!r.ok) {
        setItems(items);
        show({ text: r.error, tone: 'error' });
      }
    });
  };
  const move = (i: number, d: number) => {
    const n = [...items];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x!);
    save(n);
  };

  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <h1 className="ph__title">{meta.title}</h1>
          <p className="ph__sub">{INTRO[type]}</p>
        </div>
        <div className="ph__actions"><Link href={`/site/${slug}/new`} className="btn btn--lime btn--sm"><Plus size={16} aria-hidden /> {meta.single} חדש{type === 'testimonial' || type === 'post' ? 'ה' : ''}</Link></div>
      </header>
      {error && <p className="err" role="alert">{error}</p>}
      <section className="g tbl" aria-busy={pending}>
        {items.length === 0 ? (
          <div className="empty"><span className="empty__icon"><Plus size={22} aria-hidden /></span><b>עוד אין {meta.title}</b><p>מוסיפים את הראשון בכפתור למעלה.</p></div>
        ) : items.map((it, i) => (
          <div key={it.id} className="trow">
            <span className="trow__thumb"><Thumb path={cover(it)} /></span>
            <div className="trow__body">
              <Link href={`/site/${slug}/${it.id}`} className="trow__title">{itemTitle(type, it.draft)}</Link>
              <span className="trow__meta">
                {it.published ? (it.dirty ? <span className="state-dot state-dot--draft">באתר · יש שינויים בטיוטה</span> : <span className="state-dot state-dot--live">באתר</span>) : <span className="state-dot">טיוטה</span>}
                {type === 'project' && it.draft.field ? <span>{String(it.draft.field)}</span> : null}
                <span>עודכן {ago(it.updatedAt)}</span>
              </span>
            </div>
            <div className="trow__tools">
              {meta.featuredLabel && (
                <button type="button" className={`star${it.featured ? ' is-on' : ''}`} aria-pressed={it.featured} aria-label={`${meta.featuredLabel}: ${itemTitle(type, it.draft)}`} title={meta.featuredLabel}
                  onClick={() => save(items.map((x) => (x.id === it.id ? { ...x, featured: !x.featured } : x)))}>
                  <Star size={17} fill={it.featured ? 'currentColor' : 'none'} aria-hidden />
                </button>
              )}
              <button type="button" className="iconbtn iconbtn--sm" onClick={() => move(i, -1)} disabled={i === 0 || pending} aria-label="למעלה"><ArrowUp size={16} /></button>
              <button type="button" className="iconbtn iconbtn--sm" onClick={() => move(i, 1)} disabled={i === items.length - 1 || pending} aria-label="למטה"><ArrowDown size={16} /></button>
            </div>
          </div>
        ))}
      </section>
      <Toast toast={toast} onClose={hide} />
    </>
  );
}
