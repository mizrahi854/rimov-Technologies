import { AgreementEditor } from '@/components/agreements/AgreementEditor';
import { agreementFor, KIND_NAME } from '@/lib/agreements/templates';
import type { ClientDetail, ProjectDetail } from '@/lib/crm/types';
import { adminTemplates, crmPicks, savedSignature } from '@/server/agreements/data';
import { rpc } from '@/server/session';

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
  const name = picks.find((p) => p.id === owner)?.name;
  const [detail, person] = await Promise.all([
    project ? rpc<ProjectDetail>('crm_project_get', { p_id: project }).catch(() => null) : null,
    owner ? rpc<ClientDetail>('crm_client_get', { p_id: owner }).catch(() => null) : null,
  ]);
  const ctx = { client: name, project: detail?.title, priceAgorot: detail?.priceAgorot, dueOn: detail?.dueOn, scope: detail?.scope };
  const kind = detail?.kind ?? 'other';
  // The project's own kind first, then the other kinds, then texts the owner saved.
  const kinds = [kind, ...Object.keys(KIND_NAME).filter((k) => k !== kind)];
  const ready = kinds.map((k) => ({ id: `ready:${k}`, name: KIND_NAME[k]!, content: agreementFor(k, ctx) as unknown, updatedAt: '' }));
  const email = (person?.contacts.find((c) => c.primary && c.email) ?? person?.contacts.find((c) => c.email))?.email ?? '';
  return (
    <main className="agmain agmain--wide">
      <AgreementEditor mode="create" initial={agreementFor(kind, ctx)} inviteEmail={email} expiresInDays={14} templates={[...ready, ...templates]} picks={picks}
        clientId={owner} projectId={project} hasSavedSignature={!!sig.signature} />
    </main>
  );
}
