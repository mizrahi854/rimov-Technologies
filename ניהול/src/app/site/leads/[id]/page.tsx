import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDoc, getLead } from '../../actions';
import { LeadCard } from '../../_components/LeadCard';
import { leadLink } from '@/app/crm/actions';
import { rpc } from '@/server/session';
import type { Quiz } from '@/lib/site/quiz';
import type { Demos } from '@/lib/site/demos';

export const metadata: Metadata = { title: 'פנייה' };
export const dynamic = 'force-dynamic';

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [lead, quiz, demos, link, crmMe] = await Promise.all([getLead(id), getDoc<Quiz>('quiz'), getDoc<Demos>('demos'), leadLink(id),
    rpc<{ role: string } | null>('crm_me').catch(() => null)]);
  if (!lead.ok && lead.code === 'not_found') notFound();
  if (!lead.ok) return <div className="err" role="alert">{lead.error}</div>;
  return (
    <LeadCard
      initial={lead.data}
      crm={{ link: link.ok ? link.data : null, isOwner: crmMe?.role === 'owner' }}
      capabilities={quiz.ok ? (quiz.data.published ?? quiz.data.draft).capabilities : []}
      templates={demos.ok ? (demos.data.published ?? demos.data.draft).templates.filter((t) => t.enabled).map((t) => ({ id: t.id, name: t.name })) : []}
    />
  );
}
