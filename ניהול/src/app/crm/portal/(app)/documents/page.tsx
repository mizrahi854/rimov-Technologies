import type { Metadata } from 'next';
import Link from 'next/link';
import { BASE_PATH } from '@/config/base-path';
import { DOC_KIND, bytes, dateShort, ils, relDay } from '@/lib/crm/format';
import type { DocKind } from '@/lib/crm/types';
import { portalRpc } from '@/server/portal-auth';
import { portalClient } from '../../_lib/ctx';

export const metadata: Metadata = { title: 'מסמכים וקבצים' };
export const dynamic = 'force-dynamic';

type D = { id: string; kind: DocKind; title: string; number: string; status: string; purpose: string; publishedAt: string; signed: boolean; cancelledReason: string | null };
type F = { id: string; name: string; bytes: number; createdAt: string; projectTitle: string | null };
type C = { id: string; title: string; amountAgorot: number; dueOn: string; paidAgorot: number; balanceAgorot: number };

export default async function PortalDocuments() {
  const client = await portalClient();
  const [docs, files, money] = await Promise.all([
    portalRpc<D[]>('crm_portal_documents', { p_client: client.clientId }),
    portalRpc<F[]>('crm_portal_files', { p_client: client.clientId }),
    client.canFinance ? portalRpc<C[]>('crm_portal_finance', { p_client: client.clientId }) : Promise.resolve(null),
  ]);
  return (
    <>
      <h1>מסמכים וקבצים</h1>
      <section className="card"><div className="card__head"><h2 className="h3">מסמכים</h2></div>
        {docs.length ? <div className="list">{docs.map((d) => (
          <Link key={d.id} href={`/crm/portal/documents/${d.id}`} className="li"><span className="li__main"><span className="li__title">{d.title}</span>
            <span className="li__sub">{DOC_KIND[d.kind]} · <bdi dir="ltr">{d.number}</bdi> · {relDay(d.publishedAt)}</span></span>
            <span className={`bdg ${d.status === 'cancelled' ? 'bdg--line' : d.signed ? 'bdg--ok' : d.purpose === 'signer' ? 'bdg--warn' : ''}`}>
              {d.status === 'cancelled' ? 'בוטל' : d.signed ? 'נחתם' : d.purpose === 'signer' ? 'ממתין לחתימה' : 'לקריאה'}</span></Link>))}</div>
          : <div className="empty"><b>אין מסמכים זמינים</b></div>}</section>
      <section className="card"><div className="card__head"><h2 className="h3">קבצים ששותפו</h2></div>
        {files.length ? <div className="list">{files.map((f) => (
          <a key={f.id} href={`${BASE_PATH}/api/crm/files/${f.id}`} className="li"><span className="li__main"><span className="li__title">{f.name}</span>
            <span className="li__sub">{bytes(f.bytes)} · {relDay(f.createdAt)}{f.projectTitle ? ` · ${f.projectTitle}` : ''}</span></span><span className="cb cb--line cb--sm">הורדה</span></a>))}</div>
          : <div className="empty"><b>אין קבצים ששותפו</b></div>}</section>
      {money ? (
        <section className="card"><div className="card__head"><h2 className="h3">תשלומים</h2></div>
          {money.length ? <div className="list">{money.map((c) => (
            <div key={c.id} className="li"><span className="li__main"><span className="li__title">{c.title}</span><span className="li__sub">לתשלום {dateShort(c.dueOn)}{c.paidAgorot ? ` · שולם ${ils(c.paidAgorot)}` : ''}</span></span>
              <span className="li__end"><span className="num">{ils(c.balanceAgorot)}</span><span className={`bdg ${c.balanceAgorot <= 0 ? 'bdg--ok' : 'bdg--line'}`}>{c.balanceAgorot <= 0 ? 'שולם' : 'יתרה'}</span></span></div>))}</div>
            : <div className="empty"><b>אין חיובים פתוחים</b></div>}</section>
      ) : null}
    </>
  );
}
