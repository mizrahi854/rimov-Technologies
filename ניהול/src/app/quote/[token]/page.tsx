import type { Metadata } from 'next';
import '@/components/agreements/agreements.css';
import { Wordmark } from '@/components/Wordmark';
import { LinkGone } from '@/components/public/PublicFrame';
import { QuoteActions, QuotePrint } from '@/components/public/QuoteActions';
import { QuoteSheet } from '@/components/public/QuoteSheet';
import { isChoice, packTitle, TRACKS, type QuoteData } from '@/lib/crm/quote';
import { anonRpc, getUser } from '@/server/session';

export const metadata: Metadata = { title: { absolute: 'הצעת מחיר · RIMOV' }, robots: { index: false, follow: false }, referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

export default async function QuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [q, me] = await Promise.all([
    /^[0-9a-f]{32}$/.test(token) ? anonRpc<{ data: QuoteData; at: string } | null>('crm_quote_public_get', { p_token: token }).catch(() => null) : null,
    getUser().catch(() => null),
  ]);
  if (!q) return <LinkGone />;
  return (
    <div className="agp">
      <div className="agbar"><div className="agbar__in">
        <div className="agbar__start"><Wordmark className="agbar__logo" title="RIMOV" /></div>
        <div className="agbar__end"><span className="agchip">הצעת מחיר</span><QuotePrint small /></div>
      </div></div>
      <main className="agmain">
        {me ? <p className="qs-own">כך הלקוח רואה את ההצעה. הצפייה שלך לא נספרת.</p> : null}
        <QuoteSheet d={q.data} at={q.at} id={token} />
        <QuoteActions token={token} title={q.data.title} count={!me} tracks={isChoice(q.data) ? q.data.packs!.map((p, i) => ({ label: TRACKS[i]!, name: packTitle(p) })) : undefined} />
      </main>
    </div>
  );
}
