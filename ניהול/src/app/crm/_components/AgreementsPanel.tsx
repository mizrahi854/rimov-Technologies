import { FileSignature, Plus } from 'lucide-react';
import Link from 'next/link';
import { fmtDateTime } from '@/lib/agreements/format';
import { badgeKind, badgeText } from '@/lib/agreements/types';
import { adminList } from '@/server/agreements/data';

/** Agreements linked to a client or project, with a way to open a new one pre-linked. Latest version of each only. */
export async function AgreementsPanel({ clientId, projectId }: { clientId?: string; projectId?: string }) {
  const all = await adminList().catch(() => null);
  if (all === null) return null;
  const mine = all.filter((a) => a.status !== 'superseded' && (projectId ? a.projectId === projectId : a.clientId === clientId));
  const href = `/crm/agreements/new?${projectId ? `project=${projectId}` : `client=${clientId}`}`;
  return (
    <section className="card" style={{ marginTop: 'var(--s5)' }} aria-label="הסכמים לחתימה">
      <div className="card__head">
        <h2 className="h3" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><FileSignature size={18} aria-hidden />הסכמים לחתימה</h2>
        <span className="end"><Link className="cb cb--line cb--sm" href={href}><Plus size={16} aria-hidden />הסכם חדש</Link></span>
      </div>
      <div className="card__body">
        {mine.length === 0 ? <p className="small faint" style={{ margin: 0 }}>עדיין אין הסכמים מקושרים. ההסכם נוצר מתבנית, נחתם מראש בחתימה שלך ונשלח ללקוח בקישור אישי.</p> : (
          <ul className="list" style={{ margin: 0, padding: 0, listStyle: 'none' }}>
            {mine.map((a) => {
              const kind = badgeKind(a.status, { client: a.clientSigned || undefined, provider: a.providerSigned || undefined });
              return (
                <li key={a.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--c-line)' }}>
                  <Link href={`/crm/agreements/${a.id}`} style={{ minWidth: 0 }}>
                    <b>{a.title}</b> <span className="small faint" dir="ltr">{a.publicId} · v{a.version}</span>
                    <span className="small faint" style={{ display: 'block' }}>נוצר {fmtDateTime(a.createdAt)}{a.projectTitle && !projectId ? ` · ${a.projectTitle}` : ''}</span>
                  </Link>
                  <span className="small" style={{ whiteSpace: 'nowrap' }}>{badgeText(kind)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
