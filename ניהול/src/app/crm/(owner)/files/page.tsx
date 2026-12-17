import type { Metadata } from 'next';
import Link from 'next/link';
import type { FileRow } from '@/lib/crm/types';
import { FileItem, Uploader } from '../../_components/files';
import { load } from '../../_lib/load';

export const metadata: Metadata = { title: 'קבצים' };
export const dynamic = 'force-dynamic';

export default async function FilesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const r = await load<FileRow[]>('crm_files_list', { p_query: q ?? null });
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>קבצים</h1><p className="muted">כל הקבצים פרטיים. ״שתף״ מציג קובץ לאנשי הקשר של הלקוח בפורטל.</p></div></div>
      <section className="card">
        <form className="card__head" action="/app/crm/files" role="search">
          <label style={{ flex: 1 }}><span className="sr">חיפוש קבצים</span><input className="ci" name="q" defaultValue={q ?? ''} placeholder="חיפוש לפי שם קובץ" /></label>
          <button className="cb cb--line">חיפוש</button>
          {q ? <Link className="cb cb--ghost" href="/crm/files">ניקוי</Link> : null}
        </form>
        <div className="card__body"><Uploader label="העלאת קובץ כללי" /><p className="small faint" style={{ marginTop: 6 }}>קובץ ללקוח או לפרויקט מעלים מתוך הכרטיס שלו.</p></div>
        {!r.ok ? <div className="card__body"><div className="alert alert--err" role="alert">{r.error}</div></div>
          : r.data.length ? <div className="list">{r.data.map((f) => <FileItem key={f.id} f={f} showClient />)}</div>
          : <div className="empty"><b>{q ? `אין קבצים בשם ״${q}״` : 'אין קבצים עדיין'}</b></div>}
      </section>
    </>
  );
}
