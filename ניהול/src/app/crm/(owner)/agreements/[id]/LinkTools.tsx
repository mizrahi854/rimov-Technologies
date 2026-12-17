'use client';

import { Link2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { CopyLink } from '@/components/agreements/CopyLink';

/** Regenerates Gilad's link. The old one stops working at once; the new one is shown a single time. */
export function LinkTools({ id }: { id: string }) {
  const router = useRouter();
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const make = async () => {
    if (!window.confirm('ליצור קישור חדש? הקישור הקודם יפסיק לעבוד מיד.')) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${BASE_PATH}/api/admin/agreements/${id}/link`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; link?: string; error?: string } | null;
      if (res.ok && data?.link) {
        setLink(data.link);
        router.refresh();
      } else setError(data?.error ?? 'יצירת הקישור נכשלה');
    } catch {
      setError('אין חיבור לשרת');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="agstack">
      {link ? (
        <>
          <p className="agf__help">הקישור החדש מוצג פעם אחת. העתק או שתף אותו עכשיו.</p>
          <CopyLink link={link} />
        </>
      ) : (
        <button type="button" className="agb agb--ghost agb--sm" onClick={make} disabled={busy} data-testid="new-link">
          <Link2 size={16} aria-hidden /> {busy ? 'יוצר…' : 'צור קישור חדש'}
        </button>
      )}
      {error ? <p className="agf__error" role="alert">{error}</p> : null}
    </div>
  );
}
