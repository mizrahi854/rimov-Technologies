import '@/components/agreements/michal.css';
import { Wordmark } from '@/components/Wordmark';
import { renderDocumentBody } from '@/lib/crm/doc-render';
import { DOC_KIND, date, dateTime } from '@/lib/crm/format';
import type { DocBlock, DocData, DocKind } from '@/lib/crm/types';

/**
 * A4 sheet. Header (brand, number, date, draft mark) sits outside the hashed body; the body HTML
 * comes from the deterministic renderer whose sha256 is frozen at publish.
 */
export function DocSheet({ kind, title, blocks, data, number, frozenAt, draft, cancelled, sha256, signature }: {
  kind: DocKind; title: string; blocks: DocBlock[]; data: DocData; number: string | null; frozenAt: string | null; draft: boolean;
  cancelled?: string | null; sha256?: string | null; signature?: { signedAt: string; name: string; evidence: string } | null;
}) {
  const html = renderDocumentBody(kind, title, blocks, data);
  return (
    <div className="docsheet">
      <div className="docsheet__top">
        <div className="stack" style={{ gap: 4 }}><Wordmark /><span className="small" style={{ color: '#555' }}>{String(data['business.display_name'] ?? '')}</span></div>
        <div className="docsheet__meta">
          <span>{DOC_KIND[kind]}</span>
          {number ? <b><bdi dir="ltr">{number}</bdi></b> : null}
          <span>{frozenAt ? `הופק ${date(frozenAt)}` : `טיוטה · ${date(new Date().toISOString())}`}</span>
          {draft ? <span className="docsheet__draft">טיוטה · לא נשלח</span> : null}
          {cancelled ? <span className="docsheet__draft" style={{ borderColor: '#9f2626', color: '#9f2626' }}>בוטל</span> : null}
        </div>
      </div>
      {/* escaped, deterministic renderer output */}
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <div className="docsheet__foot">
        <span>{signature ? `נחתם אלקטרונית ע״י ${signature.name} · ${dateTime(signature.signedAt)} (שעון ישראל)` : kind === 'payment_notice' ? 'אישור קבלת תשלום בלבד. אינו קבלה או חשבונית מס.' : 'מסמך דיגיטלי מפורטל RIMOV'}</span>
        {sha256 ? <code title="sha256 של תוכן המסמך">sha256 {sha256}</code> : null}
        {signature ? <code title="sha256 של ראיית החתימה">evidence {signature.evidence}</code> : null}
      </div>
    </div>
  );
}
