import type { Metadata } from 'next';
import type { Demos } from '@/lib/site/demos';
import type { Quiz } from '@/lib/site/quiz';
import { getDoc, getMe, listDemoLinks } from '../actions';
import { DemosView } from '../_components/DemosView';

export const metadata: Metadata = { title: 'הדמיות' };
export const dynamic = 'force-dynamic';

export default async function DemosPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const [demos, quiz, links, me] = await Promise.all([getDoc<Demos>('demos'), getDoc<Quiz>('quiz'), listDemoLinks(), getMe()]);
  if (!demos.ok) return <div className="err" role="alert">{demos.error}</div>;
  return (
    <DemosView
      tab={tab === 'templates' ? 'templates' : 'links'}
      initial={demos.data}
      capabilities={quiz.ok ? quiz.data.draft.capabilities : []}
      links={links.ok ? links.data : []}
      role={me.ok && me.data ? me.data.role : 'sales'}
    />
  );
}
