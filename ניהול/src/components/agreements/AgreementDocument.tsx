import type { ReactNode } from 'react';
import { Wordmark } from '@/components/Wordmark';
import type { AgreementContent, Role } from '@/lib/agreements/content';
import { fmtDate, fmtDateTime } from '@/lib/agreements/format';
import { badgeKind, badgeText, type AgreementStatus, type SignatureMap } from '@/lib/agreements/types';

/**
 * The ONE rendering of an agreement. Pure (no hooks, no data fetching): the public signing page,
 * the preview step, the admin view and the PDF all render this same component.
 * Strings come from the stored content; only chrome (badge, "ממתין לחתימה"…) is fixed here.
 */
export interface AgreementDocumentProps {
  content: AgreementContent;
  publicId: string;
  version: number;
  contentHash: string;
  status: AgreementStatus;
  signatures: SignatureMap;
  /** Details the client typed but has not signed with yet (preview step). */
  draftClient?: { fullName: string; company: string } | null;
  /** Interactive slot per role (e.g. the sign button), shown only while that role has not signed. */
  actions?: Partial<Record<Role, ReactNode>>;
  mode?: 'screen' | 'pdf';
}

export function AgreementDocument({ content, publicId, version, contentHash, status, signatures, draftClient, actions, mode = 'screen' }: AgreementDocumentProps) {
  const kind = badgeKind(status, signatures);
  const lastSigned = [signatures.client?.signedAt, signatures.provider?.signedAt].filter(Boolean).sort().pop();
  const complete = status === 'completed' && !!signatures.client && !!signatures.provider;
  const dateLine = complete && lastSigned ? fmtDate(lastSigned) : null;

  return (
    <article className="agd" data-mode={mode} dir="rtl" lang="he" aria-label={content.docTitle}>
      <header className="agd__head">
        <Wordmark className="agd__logo" title="RIMOV" />
        <dl className="agd__meta">
          <div><dt>מזהה הסכם</dt><dd dir="ltr">{publicId}</dd></div>
          <div><dt>גרסה</dt><dd>{version}</dd></div>
        </dl>
      </header>

      <p className="agd__badge" data-kind={kind} role="status">{badgeText(kind)}</p>

      <div className="agd__title">
        <h1>{content.docTitle}</h1>
        <p className="agd__sub">{content.subtitle}</p>
        <p className="agd__date">
          שנערך ונחתם ביום {dateLine ? <b>{dateLine}</b> : <span className="agd__blank" aria-label="טרם נחתם">____</span>}
        </p>
      </div>

      <section className="agd__sec" aria-labelledby="agd-parties">
        <h2 id="agd-parties">{content.parties.heading}</h2>
        <dl className="agd__parties">
          {content.parties.rows.map((r, i) => (
            <div key={i}>
              <dt>{r.label}</dt>
              <dd>{r.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="agd__sec" aria-labelledby="agd-body">
        <h2 id="agd-body">{content.body.heading}</h2>
        <ol className="agd__clauses">
          {content.body.items.map((t, i) => (
            <li key={i}>
              <span className="agd__n" aria-hidden>{i + 1}.</span>
              <p>{t}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="agd__sec agd__signing" aria-labelledby="agd-sign">
        <h2 id="agd-sign">{content.signatures.heading}</h2>
        <p className="agd__intro">{content.signatures.intro}</p>
        <div className="agd__sigs">
          <SignatureColumn
            role="client"
            label={content.signatures.clientLabel}
            roleLabel={content.signers.client.roleLabel}
            name={signatures.client?.fullName ?? draftClient?.fullName ?? ''}
            company={signatures.client?.company ?? draftClient?.company ?? null}
            sig={signatures.client}
            action={actions?.client}
          />
          <SignatureColumn
            role="provider"
            label={content.signatures.providerLabel}
            roleLabel={content.signers.provider.roleLabel}
            name={signatures.provider?.fullName ?? content.signers.provider.name}
            company={content.signers.provider.company}
            sig={signatures.provider}
            action={actions?.provider}
          />
        </div>
      </section>

      <section className="agd__sec agd__services" aria-labelledby="agd-svc">
        <h2 id="agd-svc">{content.services.heading}</h2>
        <table className="agd__table">
          <thead>
            <tr>{content.services.columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr>
          </thead>
          <tbody>
            {content.services.rows.map((r, i) => (
              <tr key={i}>
                <th scope="row" data-label={content.services.columns[0]}>{r.service}</th>
                <td data-label={content.services.columns[1]}>{r.included}</td>
                <td data-label={content.services.columns[2]} className="agd__price">{r.price}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2}>{content.services.total.label}</th>
              <td data-label={content.services.columns[2]} className="agd__price">{content.services.total.price}</td>
            </tr>
          </tfoot>
        </table>
      </section>

      <footer className="agd__foot">
        <p>RIMOV · {content.footer.left.replace(' | ', ' ')} · מזהה {publicId} · גרסה {version}</p>
        <p>חתימה דיגיטלית מצוירת. כל שינוי בנוסח לאחר חתימה מחייב גרסה חדשה וחתימה מחדש.</p>
        <p dir="ltr" className="agd__hash">SHA-256: {contentHash.slice(0, 16)}</p>
      </footer>
    </article>
  );
}

function SignatureColumn({ role, label, roleLabel, name, company, sig, action }: {
  role: Role; label: string; roleLabel: string; name: string; company: string | null;
  sig: SignatureMap[Role]; action?: ReactNode;
}) {
  return (
    <div className="agd__sig" data-role={role} data-signed={sig ? 'true' : 'false'}>
      <p className="agd__sigLabel">{label}</p>
      <div className="agd__sigBox">
        {sig ? (
          // eslint-disable-next-line @next/next/no-img-element -- inline data URL, never a network image
          <img src={sig.image} alt={`חתימת ${sig.fullName}`} />
        ) : (
          <span className="agd__sigEmpty">ממתין לחתימה</span>
        )}
      </div>
      <div className="agd__sigLine" />
      <p className="agd__sigName">{name || '—'}</p>
      <p className="agd__sigRole">{roleLabel}{company ? ` · ${company}` : ''}</p>
      {sig ? <p className="agd__sigAt">נחתם: <span dir="ltr">{fmtDateTime(sig.signedAt)}</span></p> : null}
      <div className="agd__sigAct">
        {sig ? <span className="agd__chip" data-tone="ok">חתום</span> : action ?? null}
      </div>
    </div>
  );
}
