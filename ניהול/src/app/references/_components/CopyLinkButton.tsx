'use client';

import { Check, Link2 } from 'lucide-react';
import { useState } from 'react';

/** Copies text. Falls back to a hidden textarea where the Clipboard API is unavailable (plain http on the LAN). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function CopyLinkButton({ url, variant = 'icon' }: { url: string; variant?: 'icon' | 'button' }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const onClick = async () => {
    const ok = await copyText(url);
    setState(ok ? 'copied' : 'failed');
    setTimeout(() => setState('idle'), 1800);
  };
  const label = state === 'copied' ? 'הקישור הועתק' : state === 'failed' ? 'ההעתקה נכשלה' : 'העתק קישור';
  const Icon = state === 'copied' ? Check : Link2;

  if (variant === 'button') {
    return (
      <button type="button" className="btn btn--line btn--sm" onClick={onClick} aria-live="polite">
        <Icon size={16} strokeWidth={1.6} aria-hidden /> {label}
      </button>
    );
  }
  return (
    <button type="button" className={`iconbtn iconbtn--sm${state === 'copied' ? ' is-done' : ''}`} onClick={onClick} aria-label={label} title={label}>
      <Icon size={16} strokeWidth={state === 'copied' ? 2.2 : 1.6} aria-hidden />
      <span className="sr-only" aria-live="polite">{state === 'idle' ? '' : label}</span>
    </button>
  );
}
