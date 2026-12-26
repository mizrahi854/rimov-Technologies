'use client';

import { ArrowLeft, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { leadName, type CrmLead } from '@/lib/crm/flow';
import { ils, relDay } from '@/lib/crm/format';
import { searchQuotes } from '@/lib/crm/quote-search';
import { isChoice, totals } from '@/lib/crm/quote';
import { Empty } from '../../_components/ui';

export function QuotesList({ leads }: { leads: CrmLead[] }) {
  const [q, setQ] = useState('');
  const rows = searchQuotes(leads, q);
  return (
    <>
      <div className="fl-head"><h1>הצעות מחיר</h1><Link className="cb cb--line" href="/crm/leads">הצעה חדשה, מתוך ליד</Link></div>
      {leads.length ? (
        <label className="fl-search"><Search size={18} aria-hidden /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="שם, טלפון, חבילה או מספר הצעה" aria-label="חיפוש הצעת מחיר" /></label>
      ) : null}
      {!leads.length ? <Empty title="עוד אין הצעות מחיר">פותחים ליד ולוחצים ״להכין הצעה״.</Empty> : !rows.length ? <Empty title="לא נמצאה הצעה כזאת" /> : (
        <div className="lgroups"><section className="lgroup qs-list"><ul>
          {rows.map((l) => {
            const quote = l.quote!, sum = totals(quote.data);
            const price = isChoice(quote.data) ? `לבחירה: ${quote.data.packs!.map((p) => (p.price ? `${ils(p.price)}${p.monthly ? ' בחודש' : ''}` : '₪')).join(' או ')}` : [sum.once ? ils(sum.once) : '', sum.monthly ? `${ils(sum.monthly)} בחודש` : ''].filter(Boolean).join(' + ') || 'בלי מחיר';
            const state = quote.sentAt ? `נשלחה ${relDay(quote.sentAt)}${quote.lastSeenAt ? ', נפתחה' : ''}` : 'טיוטה';
            return (
              <li className="lrow2" key={l.id}>
                <Link className="lrow2__main" href={`/crm/leads/quote/${l.id}`}>
                  <span className="lrow2__name"><bdi>{quote.data.to || leadName(l)}</bdi></span>
                  <span className="lrow2__sub">{quote.data.title} · <bdi>{price}</bdi></span>
                  <span className="lrow2__due">{state}</span>
                </Link>
                <div className="lrow2__go"><Link className="cb cb--line" href={`/crm/leads/quote/${l.id}`}>לפתוח<ArrowLeft aria-hidden /></Link></div>
              </li>
            );
          })}
        </ul></section></div>
      )}
    </>
  );
}
