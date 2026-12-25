import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { LEAD_GROUPS } from '@/lib/crm/flow';
import { SOURCE_LABEL, type Lead } from '@/lib/site/types';
import { ago } from './format';
import './live.css';

/** What people sent from the site. The same record is the lead in the CRM, so the state here is always the CRM's. */
export function FormsInbox({ leads, limit }: { leads: Lead[]; limit?: number }) {
  if (!leads.length) return <section className="g empty"><b>עוד לא נשלח טופס מהאתר</b><p>כל טופס שנשלח מופיע כאן, ונפתח לבד כליד ב־CRM.</p></section>;
  return (
    <ul className="inbox">{leads.slice(0, limit).map((l) => (
      <li key={l.id}>
        <div><b>{l.contactName || l.businessName || l.phone || l.email}</b><small>{SOURCE_LABEL[l.source]}{l.page ? <> · <span dir="ltr">{l.page}</span></> : null} · {ago(l.createdAt)}</small></div>
        <p>{l.message || <small>בלי הודעה</small>}</p>
        <em data-new={l.status === 'new'}>{l.status === 'won' ? 'הפך ללקוח' : l.status === 'new' ? 'חדש' : LEAD_GROUPS.find((g) => g.status === l.status)?.label ?? 'לא רלוונטי'}</em>
        <Link href={`/crm/leads?open=${l.id}`}>לפתוח ב־CRM<ArrowLeft size={16} aria-hidden /></Link>
      </li>
    ))}</ul>
  );
}
