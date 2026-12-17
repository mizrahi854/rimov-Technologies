'use client';

import { PenLine } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { SignaturePad } from '@/components/agreements/SignaturePad';

/** Yanai signs from the admin page: same pad and confirmation as the client, authorised by the admin session. */
export function ProviderSign({ id, contentHash, name, savedImage }: { id: string; contentHash: string; name: string; savedImage?: string | null }) {
  const router = useRouter();
  const dlg = useRef<HTMLDialogElement>(null);
  const [sig, setSig] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const inflight = useRef(false);

  const submit = async () => {
    if (inflight.current || (!sig && !savedImage)) return;
    inflight.current = true;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`${BASE_PATH}/api/admin/agreements/${id}/sign`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(savedImage ? { useSaved: true, contentHash } : { signature: sig, contentHash }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && data?.ok) {
        dlg.current?.close();
        router.refresh();
        return;
      }
      setError(data?.error ?? 'החתימה נכשלה');
    } catch {
      setError('אין חיבור לשרת');
    } finally {
      inflight.current = false;
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="agb agb--solid agb--sm" onClick={() => dlg.current?.showModal()} data-testid="provider-sign-open">
        <PenLine size={16} aria-hidden /> {savedImage ? 'חתימה בחתימה השמורה' : `חתימה בתור ${name}`}
      </button>
      <dialog ref={dlg} className="agdlg" aria-labelledby="agdlg-h" onClose={() => { setError(''); }}>
        <div className="agdlg__in">
          <h2 id="agdlg-h" className="agcard__title agcard__title--sm">חתימה בתור {name}</h2>
          {savedImage ? (
            <div className="agsavedsig" data-testid="provider-saved-preview">
              {/* eslint-disable-next-line @next/next/no-img-element -- inline data URL */}
              <img src={savedImage} alt="החתימה השמורה שלך" />
            </div>
          ) : <SignaturePad typedName={name} onChange={setSig} disabled={busy} />}
          <label className="agcheck">
            <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} data-testid="provider-agree" />
            <span>קראתי את ההסכם במלואו ואני מסכים/ה לתנאיו</span>
          </label>
          {error ? <p className="agalert" role="alert">{error}</p> : null}
          <div className="agcard__actions agcard__actions--row">
            <button type="button" className="agb agb--solid" disabled={(!sig && !savedImage) || !agreed || busy} aria-busy={busy} onClick={submit} data-testid="provider-sign-submit">{busy ? 'שולח…' : 'חתימה'}</button>
            <button type="button" className="agb agb--ghost" onClick={() => dlg.current?.close()} disabled={busy}>ביטול</button>
          </div>
        </div>
      </dialog>
    </>
  );
}
