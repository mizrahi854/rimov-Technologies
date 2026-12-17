'use client';

import { Download, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

/**
 * Download / share of the final PDF. The blob is fetched ahead of time, so the share sheet opens
 * inside the click (iOS Safari drops user activation across an await). Without file sharing it falls back to a download.
 */
type Phase = 'idle' | 'loading' | 'ready' | 'error';

export function usePdfBlob(url: string, enabled: boolean) {
  const [state, setState] = useState<{ phase: Phase; blob: Blob | null }>({ phase: enabled ? 'loading' : 'idle', blob: null });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    fetch(url, { signal: ctrl.signal, cache: 'no-store' })
      .then(async (r) => {
        if (!r.ok || !(r.headers.get('content-type') ?? '').includes('pdf')) throw new Error('pdf');
        setState({ phase: 'ready', blob: await r.blob() });
      })
      .catch((e) => { if (e?.name !== 'AbortError') setState({ phase: 'error', blob: null }); });
    return () => ctrl.abort();
  }, [url, enabled, attempt]);
  const retry = () => { setState({ phase: 'loading', blob: null }); setAttempt((n) => n + 1); };
  return { phase: state.phase, blob: state.blob, retry };
}

export function PdfActions({ url, fileName, enabled, variant = 'panel' }: { url: string; fileName: string; enabled: boolean; variant?: 'bar' | 'panel' }) {
  const { phase, blob, retry } = usePdfBlob(url, enabled);
  const [note, setNote] = useState('');
  const dl = `${url}${url.includes('?') ? '&' : '?'}dl=1`;
  const link = useRef<HTMLAnchorElement>(null);

  const share = async () => {
    setNote('');
    if (!blob) return;
    const file = new File([blob], fileName, { type: 'application/pdf' });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: fileName });
      } else {
        link.current?.click();
        setNote('השיתוף של קבצים לא נתמך בדפדפן הזה, הקובץ ירד למכשיר.');
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        link.current?.click();
        setNote('לא הצלחנו לפתוח את השיתוף, הקובץ ירד למכשיר.');
      }
    }
  };

  if (variant === 'bar') {
    return enabled ? (
      <a ref={link} className="agb agb--ghost agb--sm" href={dl} download={fileName}>
        <Download size={16} aria-hidden /> הורדת PDF
      </a>
    ) : (
      <button type="button" className="agb agb--ghost agb--sm" disabled aria-disabled title="זמין אחרי ששני הצדדים חתמו">
        <Download size={16} aria-hidden /> הורדת PDF
      </button>
    );
  }
  return (
    <div className="agpdf">
      <div className="agpdf__row">
        <a ref={link} className="agb agb--solid" href={dl} download={fileName} data-testid="pdf-download">
          <Download size={18} aria-hidden /> הורדת העותק
        </a>
        <button type="button" className="agb agb--ghost" onClick={share} disabled={phase !== 'ready'} data-testid="pdf-share">
          <Share2 size={18} aria-hidden /> {phase === 'loading' ? 'מכין לשליחה…' : 'שליחה'}
        </button>
      </div>
      {phase === 'error' ? (
        <p className="agf__error" role="alert">הכנת הקובץ נכשלה. <button type="button" className="aglink" onClick={retry}>ניסיון חוזר</button></p>
      ) : null}
      {note ? <p className="agf__help" role="status">{note}</p> : null}
    </div>
  );
}
