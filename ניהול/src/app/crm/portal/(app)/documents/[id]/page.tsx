import Link from 'next/link';
import { notFound } from 'next/navigation';
import { dateTime } from '@/lib/crm/format';
import type { DocBlock, DocData, DocKind } from '@/lib/crm/types';
import { portalRpc } from '@/server/portal-auth';
import { DbError } from '@/server/session';
import { DocSheet } from '../../../../_components/DocSheet';
import { PrintButton } from '../../../../_components/PrintButton';
import { portalClient } from '../../../_lib/ctx';
import { SignBox } from '../../PortalBits';

export const dynamic = 'force-dynamic';
type O = { id: string; kind: DocKind; title: string; number: string; status: string; cancelledReason: string | null; versionId: string; version: number;
  blocks: DocBlock[]; data: DocData; htmlSha256: string; frozenAt: string; purpose: string; canSign: boolean;
  signature: { signedAt: string; evidenceSha256: string; preSignSha256: string; signer: { displayName: string } } | null };

export default async function PortalDocument({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await portalClient();
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  let d: O;
  try { d = await portalRpc<O>('crm_portal_document_open', { p_client: client.clientId, p_doc: id }); }
  catch (e) { if (e instanceof DbError && e.code === 'not_found') notFound(); throw e; }
  return (
    <>
      <div className="between noprint"><nav className="crumbs"><Link href="/crm/portal/documents">מסמכים</Link><span aria-hidden>/</span><span>{d.title}</span></nav><PrintButton /></div>
      {d.status === 'cancelled' ? <div className="alert alert--warn noprint"><span>המסמך בוטל{d.cancelledReason ? `: ${d.cancelledReason}` : ''}.</span></div> : null}
      {d.signature ? <div className="alert alert--ok noprint"><span>נחתם ע״י {d.signature.signer.displayName} · {dateTime(d.signature.signedAt)}</span></div> : null}
      <DocSheet kind={d.kind} title={d.title} blocks={d.blocks} data={d.data} number={d.number} frozenAt={d.frozenAt} draft={false} cancelled={d.status === 'cancelled' ? d.cancelledReason ?? '' : null}
        sha256={d.htmlSha256} signature={d.signature ? { signedAt: d.signature.signedAt, name: d.signature.signer.displayName, evidence: d.signature.evidenceSha256 } : null} />
      {d.canSign && !d.signature ? <SignBox clientId={client.clientId} docId={d.id} signerName={client.contactName} /> : null}
      <p className="small faint noprint">״הדפסה / PDF״ פותח את חלון ההדפסה של הדפדפן. באייפון: שיתוף ← הדפסה ← שמירה כ־PDF.</p>
    </>
  );
}
