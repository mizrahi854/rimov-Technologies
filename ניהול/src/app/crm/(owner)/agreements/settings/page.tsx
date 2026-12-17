import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SavedSignature } from '@/components/agreements/SavedSignature';
import { savedSignature } from '@/server/agreements/data';

export const metadata = { title: 'החתימה שלי' };

export default async function SignatureSettingsPage() {
  const s = await savedSignature().catch(() => ({ signature: null as string | null }));
  return (
    <main className="agmain agmain--wide">
      <p><Link className="aglink" href="/crm/agreements"><ArrowRight size={16} aria-hidden /> כל ההסכמים</Link></p>
      <SavedSignature image={s.signature ? `data:image/png;base64,${s.signature}` : null} />
    </main>
  );
}
