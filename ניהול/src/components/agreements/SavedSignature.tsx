'use client';

import { Check, PenLine, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { SignaturePad } from './SignaturePad';

/** The owner's saved signature: drawn once, applied automatically to every new agreement, replaceable here at any time. */
export function SavedSignature({ image }: { image: string | null }) {
  const router = useRouter();
  const [editing, setEditing] = useState(!image);
  const [sig, setSig] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const call = async (method: 'PUT' | 'DELETE') => {
    setBusy(true);
    setError('');
    setMsg('');
    try {
      const res = await fetch(`${BASE_PATH}/api/admin/agreements/signature`, {
        method, headers: { 'Content-Type': 'application/json' }, body: method === 'PUT' ? JSON.stringify({ signature: sig }) : undefined,
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) { setError(data?.error ?? 'השמירה נכשלה'); return; }
      setMsg(method === 'PUT' ? 'החתימה נשמרה. כל הסכם חדש ייחתם בה אוטומטית.' : 'החתימה נמחקה');
      setEditing(method === 'DELETE');
      setSig(null);
      router.refresh();
    } catch {
      setError('אין חיבור לשרת');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="agcard" aria-labelledby="sig-h">
      <h1 id="sig-h" className="agcard__title">החתימה שלי</h1>
      <p className="agcard__lead">החתימה נשמרת פעם אחת, והיא מוטבעת אוטומטית בכל הסכם חדש ובכל גרסה שנערכת לפני שהלקוח חתם. אפשר להחליף אותה כאן בכל עת. הסכמים שכבר נחתמו לא משתנים.</p>
      {image && !editing ? (
        <>
          <div className="agsavedsig" data-testid="saved-signature">
            {/* eslint-disable-next-line @next/next/no-img-element -- inline data URL */}
            <img src={image} alt="החתימה השמורה שלך" />
          </div>
          <div className="agcard__actions agcard__actions--row">
            <button type="button" className="agb agb--solid" onClick={() => setEditing(true)}><PenLine size={16} aria-hidden /> החלפת חתימה</button>
            <button type="button" className="agb agb--ghost" onClick={() => call('DELETE')} disabled={busy}><Trash2 size={16} aria-hidden /> מחיקה</button>
          </div>
        </>
      ) : (
        <>
          <SignaturePad typedName="ינאי מזרחי" onChange={setSig} disabled={busy} />
          <div className="agcard__actions agcard__actions--row">
            <button type="button" className="agb agb--solid" onClick={() => call('PUT')} disabled={!sig || busy} data-testid="save-signature"><Check size={16} aria-hidden /> שמירת חתימה</button>
            {image ? <button type="button" className="agb agb--ghost" onClick={() => { setEditing(false); setSig(null); }} disabled={busy}>ביטול</button> : null}
          </div>
        </>
      )}
      {error ? <p className="agalert" role="alert">{error}</p> : null}
      {msg ? <p className="agalert agalert--ok" role="status">{msg}</p> : null}
    </section>
  );
}
