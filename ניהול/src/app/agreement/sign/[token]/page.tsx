import { notFound } from 'next/navigation';
import { Wordmark } from '@/components/Wordmark';
import { badgeKind, pdfFileName, toSignatureMap } from '@/lib/agreements/types';
import { loadPublic } from '@/server/agreements/data';
import { SignFlow } from './SignFlow';

export const dynamic = 'force-dynamic';

export default async function SignPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = await loadPublic(token);
  if (p.state === 'superseded') {
    return (
      <main className="agmsg" role="main">
        <Wordmark className="agmsg__logo" title="RIMOV" />
        <h1>ההסכם עודכן — בקש קישור חדש</h1>
        <p>הנוסח שהקישור הזה מוביל אליו הוחלף בגרסה חדשה. מינאי אפשר לקבל קישור חתימה חדש.</p>
      </main>
    );
  }
  if (p.state !== 'ok') notFound();

  const signatures = toSignatureMap(p.signatures);
  const a = p.agreement;
  return (
    <SignFlow
      token={token}
      agreement={{ publicId: a.publicId, version: a.version, contentHash: a.contentHash, status: a.status, content: a.content }}
      signatures={signatures}
      kind={badgeKind(a.status, signatures)}
      pdfName={pdfFileName(a.publicId, a.version)}
      expiresAt={p.expiresAt}
    />
  );
}
