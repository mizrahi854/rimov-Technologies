import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowUpLeft, Globe2, LayoutTemplate } from 'lucide-react';
import { DEFAULT_PAGES, PAGE_KEYS } from '@/lib/site/content';
import { listDocs } from '../actions';
import { ago } from '../_components/format';

export const metadata: Metadata = { title: 'עמודים' };
export const dynamic = 'force-dynamic';

export default async function PagesList() {
  const r = await listDocs();
  const docs = r.ok ? r.data : [];
  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <h1 className="ph__title">עמודי האתר</h1>
          <p className="ph__sub">כותרות, טקסטים, תמונות, כפתורים וסדר הסקשנים בכל עמוד, וגם הכותרת והתיאור שמופיעים בגוגל. כל שינוי נשמר כטיוטה עד שמפרסמים.</p>
        </div>
        <div className="ph__actions"><Link href="/site/settings" className="btn btn--glass btn--sm"><Globe2 size={15} aria-hidden /> תפריט, פוטר ופרטי קשר</Link></div>
      </header>
      {!r.ok && <p className="err" role="alert">{r.error}</p>}
      <section className="g tbl">
        {PAGE_KEYS.map((key) => {
          const d = docs.find((x) => x.key === key);
          const def = DEFAULT_PAGES[key];
          return (
            <div key={key} className="trow">
              <span className="trow__thumb"><LayoutTemplate size={20} aria-hidden /></span>
              <div className="trow__body">
                <Link href={`/site/pages/${key.slice(5)}`} className="trow__title">{d?.title ?? def.title}</Link>
                <span className="trow__meta">
                  <span dir="ltr">{def.path}</span>
                  {!def.live && <span className="tag-mini">העמוד עוד לא קיים באתר</span>}
                  {d && (d.dirty ? <span className="state-dot state-dot--draft">יש טיוטה</span> : d.version ? <span className="state-dot state-dot--live">מפורסם</span> : <span className="state-dot">לא פורסם</span>)}
                  {d?.updatedAt && <span>עודכן {ago(d.updatedAt)}{d.updatedBy ? ` · ${d.updatedBy.split('@')[0]}` : ''}</span>}
                </span>
              </div>
              <Link href={`/site/pages/${key.slice(5)}`} className="btn btn--glass btn--sm">עריכה <ArrowUpLeft size={15} aria-hidden /></Link>
            </div>
          );
        })}
      </section>
    </>
  );
}
