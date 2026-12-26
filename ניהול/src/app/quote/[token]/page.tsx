import type { Metadata } from 'next';
import { LinkGone, PublicFrame } from '@/components/public/PublicFrame';
import { QuoteActions } from '@/components/public/QuoteActions';
import { QuoteSheet } from '@/components/public/QuoteSheet';
import type { QuoteData } from '@/lib/crm/quote';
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
    <PublicFrame>
      {me ? <p className="qs-own">כך הלקוח רואה את ההצעה. הצפייה שלך לא נספרת.</p> : null}
      <QuoteSheet d={q.data} at={q.at} />
      <QuoteActions token={token} title={q.data.title} count={!me} />
    </PublicFrame>
  );
}
