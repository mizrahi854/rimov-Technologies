import type { Metadata } from 'next';
import { BriefForm } from '@/components/public/BriefForm';
import { LinkGone, PublicFrame } from '@/components/public/PublicFrame';
import type { BriefQuestion } from '@/lib/crm/flow';
import { anonRpc } from '@/server/session';

export const metadata: Metadata = { title: { absolute: 'שאלון אפיון · RIMOV' }, robots: { index: false, follow: false }, referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

type Brief = { project: string; client: string; questions: BriefQuestion[]; answers: Record<string, string>; answeredAt: string | null } | null;

export default async function BriefPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const b = /^[0-9a-f]{32}$/.test(token) ? await anonRpc<Brief>('crm_brief_public_get', { p_token: token }).catch(() => null) : null;
  if (!b) return <LinkGone />;
  return (
    <PublicFrame>
      <h1>{b.answeredAt ? 'אפשר לעדכן את התשובות' : 'כמה שאלות לפני שמתחילים'}</h1>
      <p className="pb__lead">{b.project}. אין תשובות נכונות, כותבים כמו שמדברים.</p>
      <BriefForm token={token} questions={b.questions} answers={b.answers} />
    </PublicFrame>
  );
}
