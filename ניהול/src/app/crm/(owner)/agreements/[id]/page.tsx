import { ArrowRight, Pencil } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AgreementDocument } from '@/components/agreements/AgreementDocument';
import { PdfActions } from '@/components/agreements/PdfActions';
import { TopBar } from '@/components/agreements/TopBar';
import { BASE_PATH } from '@/config/base-path';
import { fmtDateTime } from '@/lib/agreements/format';
import { badgeKind, pdfFileName, toSignatureMap, type AgreementEvent } from '@/lib/agreements/types';
import { adminGet, savedSignature } from '@/server/agreements/data';
import { DbError } from '@/server/session';
import { LinkTools } from './LinkTools';
import { ProviderSign } from './ProviderSign';
import { Regenerate } from './Regenerate';

export const metadata = { title: 'הסכם' };

const EVENT: Record<AgreementEvent['kind'], string> = {
  created: 'ההסכם נוצר',
  updated: 'הנוסח עודכן',
  link_created: 'נוצר קישור ללקוח',
  link_opened: 'הלקוח פתח את הקישור',
  signed: 'נחתם',
  completed: 'שני הצדדים חתמו',
  pdf_generated: 'הופק קובץ PDF',
  pdf_failed: 'הפקת ה־PDF נכשלה',
  downloaded: 'הועבר קובץ ה־PDF',
  superseded: 'הוחלף בגרסה חדשה',
};
const WHO = { owner: 'ינאי', client: 'הלקוח', system: 'המערכת' } as const;

function describe(e: AgreementEvent) {
  const role = e.details.role;
  if (e.kind === 'signed') return `${role === 'client' ? 'הלקוח' : 'ינאי'} חתם`;
  if (e.kind === 'downloaded') return `${WHO[e.actor]} הוריד את ה־PDF`;
  if (e.kind === 'superseded') return `הוחלף בגרסה ${String(e.details.version ?? '')}`;
  if (e.kind === 'link_created' && e.details.regenerated) return 'נוצר קישור חדש ללקוח (הקודם בוטל)';
  return EVENT[e.kind];
}

export default async function AgreementDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await adminGet(id).catch((e) => { if (e instanceof DbError) return null; throw e; });
  if (!data) notFound();
  const { agreement: a, signatures: raw, invite, events, versions } = data;
  const sv = await savedSignature().catch(() => ({ signature: null as string | null }));
  const saved = sv.signature ? `data:image/png;base64,${sv.signature}` : null;
  const signatures = toSignatureMap(raw);
  const kind = badgeKind(a.status, signatures);
  const complete = a.status === 'completed';
  const url = `${BASE_PATH}/api/admin/agreements/${a.id}/pdf`;
  const name = pdfFileName(a.publicId, a.version);
  const client = raw.client;
  const readOnly = a.status === 'superseded';
  const hasSig = Object.keys(raw).length > 0;
  const latest = versions[versions.length - 1];

  return (
    <>
      <TopBar kind={kind} back={{ href: '/crm/agreements', label: 'כל ההסכמים' }}
        pdf={<PdfActions variant="bar" url={url} fileName={name} enabled={complete} />} />
      <main className="agmain agmain--admin">
        <section className="agcard agcard--tight" aria-label="סטטוס ופעולות">
          <div className="agcard__row">
            <div>
              <p className="agcard__eyebrow">{a.content.docTitle}</p>
              <h1 className="agcard__title"><span dir="ltr">{a.publicId}</span> · גרסה {a.version}</h1>
              {a.clientId ? (
                <p className="agf__help">
                  <Link className="aglink" href={`/crm/clients/${a.clientId}`}>{a.clientName}</Link>
                  {a.projectId ? <> · <Link className="aglink" href={`/crm/projects/${a.projectId}`}>{a.projectTitle}</Link></> : null}
                </p>
              ) : null}
            </div>
            {!readOnly ? (
              <Link href={`/crm/agreements/${a.id}/edit`} className="agb agb--ghost agb--sm"><Pencil size={16} aria-hidden /> עריכת נוסח</Link>
            ) : latest && latest.id !== a.id ? (
              <Link href={`/crm/agreements/${latest.id}`} className="agb agb--solid agb--sm"><ArrowRight size={16} aria-hidden /> לגרסה הנוכחית ({latest.version})</Link>
            ) : null}
          </div>
          {readOnly ? <p className="agalert agalert--warn">גרסה ישנה, לקריאה בלבד. כל הגרסאות נשמרות בהיסטוריה.</p> : null}
          {complete ? (
            <div className="agstack">
              <PdfActions variant="panel" url={url} fileName={name} enabled />
              {a.pdfStatus !== 'ready' ? <Regenerate id={a.id} /> : null}
              <p className="agf__help">
                {a.pdfStatus === 'ready' ? <>הקובץ הופק פעם אחת ונשמר. SHA-256: <span dir="ltr" className="agmono">{a.pdfSha256?.slice(0, 16)}…</span></> : 'הקובץ עדיין לא הופק, או שההפקה נכשלה.'}
              </p>
            </div>
          ) : null}
        </section>

        <div className="agsplit">
          <div className="agsplit__doc">
            <AgreementDocument
              content={a.content} publicId={a.publicId} version={a.version} contentHash={a.contentHash} status={a.status} signatures={signatures}
              actions={!readOnly && !signatures.provider ? { provider: <ProviderSign id={a.id} contentHash={a.contentHash} name={a.content.signers.provider.name} savedImage={saved} /> } : undefined}
            />
          </div>

          <aside className="agsplit__side">
            <section className="agcard agcard--tight" aria-labelledby="agc-client">
              <h2 id="agc-client" className="agcard__h">פרטי הלקוח</h2>
              {client ? (
                <dl className="agdl" data-testid="client-details">
                  <div><dt>שם מלא</dt><dd>{client.fullName}</dd></div>
                  <div><dt>עסק / חברה</dt><dd>{client.company}</dd></div>
                  <div><dt>אימייל ליצירת קשר</dt><dd dir="ltr">{client.contactEmail}</dd></div>
                  <div><dt>נחתם</dt><dd dir="ltr">{fmtDateTime(client.signedAt)}</dd></div>
                  <div><dt>כתובת IP</dt><dd dir="ltr">{client.ip || '—'}</dd></div>
                  <div><dt>דפדפן</dt><dd dir="ltr" className="agdl__ua">{client.userAgent || '—'}</dd></div>
                </dl>
              ) : <p className="agf__help">הלקוח עוד לא חתם.</p>}
            </section>

            {!readOnly ? (
              <section className="agcard agcard--tight" aria-labelledby="agc-link">
                <h2 id="agc-link" className="agcard__h">הקישור של הלקוח</h2>
                {invite ? (
                  <dl className="agdl">
                    <div><dt>הוזמן במייל</dt><dd dir="ltr">{invite.inviteEmail}</dd></div>
                    <div><dt>תוקף עד</dt><dd dir="ltr">{fmtDateTime(invite.expiresAt)}{new Date(invite.expiresAt) < new Date() ? ' (פג)' : ''}</dd></div>
                    <div><dt>נפתח</dt><dd>{invite.openedAt ? fmtDateTime(invite.openedAt) : 'עדיין לא'}</dd></div>
                  </dl>
                ) : null}
                <p className="agf__help">מטעמי אבטחה הקישור לא נשמר ולא ניתן להציג אותו שוב. אפשר ליצור קישור חדש.</p>
                <LinkTools id={a.id} />
              </section>
            ) : null}

            <section className="agcard agcard--tight" aria-labelledby="agc-events">
              <h2 id="agc-events" className="agcard__h">ציר זמן</h2>
              <ol className="agtl" data-testid="timeline">
                {events.map((e) => (
                  <li key={e.id}><span className="agtl__t" dir="ltr">{fmtDateTime(e.at)}</span><span>{describe(e)}</span></li>
                ))}
              </ol>
            </section>

            {versions.length > 1 ? (
              <section className="agcard agcard--tight" aria-labelledby="agc-ver">
                <h2 id="agc-ver" className="agcard__h">גרסאות</h2>
                <ul className="agver">
                  {versions.map((v) => (
                    <li key={v.id}>
                      {v.id === a.id ? <b>גרסה {v.version} (מוצגת)</b> : <Link href={`/crm/agreements/${v.id}`} className="aglink">גרסה {v.version}</Link>}
                      <span className="agf__help">{v.status === 'superseded' ? 'הוחלפה' : v.status === 'completed' ? 'נחתמה במלואה' : 'פעילה'} · {fmtDateTime(v.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {hasSig && !readOnly && !complete ? <p className="agf__help">אחרי חתימה, כל שינוי בנוסח פותח גרסה חדשה וכולם חותמים מחדש.</p> : null}
          </aside>
        </div>
      </main>
    </>
  );
}
