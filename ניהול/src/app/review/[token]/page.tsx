import type { Metadata } from 'next';
import { LinkGone, PublicFrame } from '@/components/public/PublicFrame';
import { ReviewForm } from '@/components/public/ReviewForm';
import { anonRpc } from '@/server/session';

export const metadata: Metadata = { title: { absolute: 'המלצה · RIMOV' }, robots: { index: false, follow: false }, referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

type Review = { project: string; client: string; done: boolean } | null;

export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = /^[0-9a-f]{32}$/.test(token) ? await anonRpc<Review>('crm_review_public_get', { p_token: token }).catch(() => null) : null;
  if (!r) return <LinkGone />;
  return (
    <PublicFrame>
      <h1>{r.done ? 'ההמלצה כבר התקבלה' : 'נשמח לכמה מילים ממך'}</h1>
      <p className="pb__lead">{r.done ? 'תודה רבה, אין צורך לשלוח שוב.' : `על העבודה המשותפת: ${r.project}`}</p>
      {r.done ? null : <ReviewForm token={token} client={r.client} />}
    </PublicFrame>
  );
}
