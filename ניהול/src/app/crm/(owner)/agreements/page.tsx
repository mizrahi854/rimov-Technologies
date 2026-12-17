import { PenLine, Plus } from 'lucide-react';
import Link from 'next/link';
import { fmtDateTime } from '@/lib/agreements/format';
import { badgeKind, badgeText } from '@/lib/agreements/types';
import { adminList } from '@/server/agreements/data';

export default async function AgreementsPage() {
  const list = await adminList().catch(() => null);
  return (
    <main className="agmain agmain--wide">
      <header className="aghead">
        <div className="aghead__row">
          <h1 className="agcard__title">הסכמים לחתימה</h1>
          <span className="agcard__actions--row">
            <Link href="/crm/agreements/settings" className="agb agb--ghost"><PenLine size={16} aria-hidden /> החתימה שלי</Link>
            <Link href="/crm/agreements/new" className="agb agb--solid"><Plus size={18} aria-hidden /> הסכם חדש</Link>
          </span>
        </div>
      </header>

      {list === null ? <div className="agalert" role="alert">הרשימה לא נטענה. ייתכן שהמיגרציה של ההסכמים עוד לא הופעלה על מסד הנתונים.</div> : null}
      {list && list.length === 0 ? (
        <section className="agcard"><p className="agcard__lead">עדיין אין הסכמים. ההסכם הראשון ייווצר עם הנוסח של Rentus, ואפשר לערוך אותו לפני שמשתפים.</p></section>
      ) : null}
      {list && list.length > 0 ? (
        <ul className="aglist" aria-label="רשימת הסכמים">
          {list.map((a) => {
            const kind = badgeKind(a.status, { client: a.clientSigned || undefined, provider: a.providerSigned || undefined });
            return (
              <li key={a.id}>
                <Link href={`/crm/agreements/${a.id}`} className="aglist__item" data-testid="agreement-row">
                  <span className="aglist__main">
                    <b dir="ltr" className="aglist__id">{a.publicId}</b>
                    <span className="aglist__title">{a.title} · גרסה {a.version}</span>
                    {a.clientName ? <span className="aglist__meta">{a.clientName}{a.projectTitle ? ` · ${a.projectTitle}` : ''}</span> : null}
                    <span className="aglist__meta">נוצר {fmtDateTime(a.createdAt)}{a.completedAt ? ` · נחתם ${fmtDateTime(a.completedAt)}` : ''}</span>
                  </span>
                  <span className="aglist__side">
                    <span className="agchip" data-kind={kind}>{badgeText(kind)}</span>
                    <span className="aglist__meta">לקוח {a.clientSigned ? 'חתם' : '—'} · ינאי {a.providerSigned ? 'חתם' : '—'}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </main>
  );
}
