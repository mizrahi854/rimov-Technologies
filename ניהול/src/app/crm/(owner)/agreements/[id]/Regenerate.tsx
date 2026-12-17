'use client';

import { RefreshCw } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BASE_PATH } from '@/config/base-path';

/** "הפקה מחדש": only offered while the PDF is not ready (after a failure). A ready PDF is never replaced. */
export function Regenerate({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${BASE_PATH}/api/admin/agreements/${id}/pdf`, { method: 'POST' });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) setError(data?.error ?? 'ההפקה נכשלה');
      router.refresh();
    } catch {
      setError('אין חיבור לשרת');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="agstack">
      <button type="button" className="agb agb--solid agb--sm" onClick={run} disabled={busy} data-testid="regenerate">
        <RefreshCw size={16} aria-hidden /> {busy ? 'מפיק…' : 'הפקה מחדש'}
      </button>
      {error ? <p className="agf__error" role="alert">{error}</p> : null}
    </div>
  );
}
