import { AgreementEditor } from '@/components/agreements/AgreementEditor';
import { DEFAULT_CONTENT, type AgreementContent } from '@/lib/agreements/content';
import { adminTemplates, crmPicks, savedSignature } from '@/server/agreements/data';

export const metadata = { title: 'הסכם חדש' };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function NewAgreementPage({ searchParams }: { searchParams: Promise<{ client?: string; project?: string }> }) {
  const q = await searchParams;
  const [templates, picks, sig] = await Promise.all([
    adminTemplates().catch(() => []),
    crmPicks(),
    savedSignature().catch(() => ({ signature: null as string | null })),
  ]);
  const client = q.client && UUID.test(q.client) ? q.client : null;
  const project = q.project && UUID.test(q.project) ? q.project : null;
  const owner = project ? picks.find((p) => p.projects.some((x) => x.id === project))?.id ?? client : client;
  const base = (templates[0]?.content as AgreementContent | undefined) ?? DEFAULT_CONTENT;
  const initial = structuredClone(base);
  const name = picks.find((p) => p.id === owner)?.name;
  const row = initial.parties.rows.find((r) => r.label.trim() === 'הלקוח');
  if (name && row) row.value = name;
  return (
    <main className="agmain agmain--wide">
      <AgreementEditor mode="create" initial={initial} inviteEmail="" expiresInDays={14} templates={templates} picks={picks}
        clientId={owner} projectId={project} hasSavedSignature={!!sig.signature} />
    </main>
  );
}
