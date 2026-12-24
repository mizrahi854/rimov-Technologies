import { Search } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CLIENT_STATUS, relDay } from '@/lib/crm/format';
import type { Client } from '@/lib/crm/types';
import { NewClientButton } from '../../_components/forms';
import { load } from '../../_lib/load';

export const metadata: Metadata = { title: 'לקוחות' };
export const dynamic = 'force-dynamic';

const TONE: Record<string, string> = { active: 'bdg--ok', retainer: 'bdg--lime', finished: '', inactive: 'bdg--line' };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; tag?: string; archived?: string; new?: string }> }) {
  const sp = await searchParams;
  const r = await load<Client[]>('crm_clients_list', { p_query: sp.q ?? null, p_status: sp.status ?? null, p_tag: sp.tag ?? null, p_archived: sp.archived === '1' });
  const list = r.ok ? r.data : [];
  const tags = [...new Set(list.flatMap((c) => c.tags))].sort();
  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const all = { q: sp.q, status: sp.status, tag: sp.tag, archived: sp.archived, ...patch };
    for (const [k, v] of Object.entries(all)) if (v) p.set(k, v);
    const s = p.toString();
    return `/crm/clients${s ? `?${s}` : ''}`;
  };
  const filtered = !!(sp.q || sp.status || sp.tag);

  return (
    <>
      <div className="page-head">
        <div className="page-head__text"><h1>לקוחות</h1><p className="muted">{r.ok ? `${list.length} ${sp.archived === '1' ? 'בארכיון' : 'פעילים בתצוגה'}` : ''}</p></div>
        <div className="page-head__end"><NewClientButton autoOpen={sp.new === '1'} /></div>
      </div>

      <div className="card">
        <form className="card__head" action="/app/crm/clients" style={{ flexWrap: 'wrap' }} role="search">
          <label className="row" style={{ flex: '1 1 260px', flexWrap: 'nowrap' }}>
            <Search size={18} strokeWidth={1.6} aria-hidden className="faint" />
            <span className="sr">חיפוש לקוחות</span>
            <input className="ci" name="q" defaultValue={sp.q ?? ''} placeholder="שם, איש קשר, מייל או טלפון" />
          </label>
          <select className="ci" name="status" defaultValue={sp.status ?? ''} aria-label="סטטוס" style={{ width: 'auto', minWidth: 140 }}>
            <option value="">כל הסטטוסים</option>
            {Object.entries(CLIENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {tags.length ? <select className="ci" name="tag" defaultValue={sp.tag ?? ''} aria-label="תגית" style={{ width: 'auto', minWidth: 120 }}>
            <option value="">כל התגיות</option>{tags.map((t) => <option key={t} value={t}>{t}</option>)}</select> : null}
          {sp.archived === '1' ? <input type="hidden" name="archived" value="1" /> : null}
          <button className="cb cb--line">סינון</button>
          {filtered ? <Link className="cb cb--ghost" href={qs({ q: undefined, status: undefined, tag: undefined })}>ניקוי</Link> : null}
        </form>

        {!r.ok ? <div className="card__body"><div className="alert alert--err" role="alert">{r.error} <Link className="link" href={qs({})}>נסה שוב</Link></div></div>
          : !list.length ? (
            filtered ? <div className="empty">
              <b>אין לקוחות שמתאימים לסינון</b><p>נסה מילה אחרת או נקה את הסינון.</p></div>
            : <div className="empty empty--center">
              <b>עוד אין לקוחות</b>
              <p>הוסף לקוח ידנית, או המר ליד שנסגר מתוך ניהול האתר. ההמרה מעבירה איתה את כל השיחות והשאלון.</p>
              <div className="row"><NewClientButton /><Link className="cb cb--line" href="/site/leads">ללידים</Link></div>
            </div>
          ) : (
            <div className="list">
              {list.map((c) => (
                <Link key={c.id} href={`/crm/clients/${c.id}`} className="li">
                  <span className="ch__avatar" aria-hidden style={{ width: 40, height: 40, fontSize: 16, borderRadius: '50%' }}>{c.name.trim().charAt(0)}</span>
                  <span className="li__main">
                    <span className="li__title">{c.name}</span>
                    <span className="li__sub">
                      {c.primaryContact ? <>{c.primaryContact.name}{c.primaryContact.phoneDisplay ? <> · <bdi dir="ltr">{c.primaryContact.phoneDisplay}</bdi></> : null}</> : 'בלי איש קשר'}
                      {c.industry ? ` · ${c.industry}` : ''}
                    </span>
                  </span>
                  <span className="li__end">
                    {c.openTasks ? <span className="bdg bdg--line">{c.openTasks} משימות</span> : null}
                    {c.openProjects ? <span className="bdg">{c.openProjects} פרויקטים</span> : null}
                    <span className={`bdg ${TONE[c.status] ?? ''}`}>{CLIENT_STATUS[c.status]}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
      </div>
      <p className="small muted" style={{ marginTop: 12 }}>
        {sp.archived === '1' ? <Link className="link" href="/crm/clients">חזרה ללקוחות פעילים</Link> : <Link className="link" href="/crm/clients?archived=1">ארכיון</Link>}
        {list.length ? <> · עדכון אחרון {relDay(list.reduce((m, c) => (c.updatedAt > m ? c.updatedAt : m), list[0]!.updatedAt))}</> : null}
      </p>
    </>
  );
}
