import { redirect } from 'next/navigation';
import { LinkGone } from '@/components/public/PublicFrame';
import { reviewUrl } from '@/lib/crm/flow';

export const dynamic = 'force-dynamic';

/** Links that were sent before the public reviews page keep working there. */
export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{32}$/.test(token)) return <LinkGone />;
  redirect(reviewUrl(token));
}
