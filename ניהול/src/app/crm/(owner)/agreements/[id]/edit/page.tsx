import { notFound, redirect } from 'next/navigation';
import { AgreementEditor } from '@/components/agreements/AgreementEditor';
import { adminGet } from '@/server/agreements/data';
import { DbError } from '@/server/session';

export const metadata = { title: 'עריכת הסכם' };

const daysLeft = (iso: string) => Math.max(1, Math.round((new Date(iso).getTime() - Date.now()) / 864e5));

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const a = await adminGet(id).catch((e) => { if (e instanceof DbError) return null; throw e; });
  if (!a) notFound();
  if (a.agreement.status === 'superseded') redirect(`/crm/agreements/${id}`);
  const signed = Object.keys(a.signatures).length > 0;
  const days = a.invite ? daysLeft(a.invite.expiresAt) : 14;
  return (
    <main className="agmain agmain--wide">
      <AgreementEditor mode="edit" id={id} initial={a.agreement.content} inviteEmail={a.invite?.inviteEmail ?? ''} expiresInDays={Math.min(days, 90)}
        hasSignatures={signed} version={a.agreement.version} publicId={a.agreement.publicId} />
    </main>
  );
}
