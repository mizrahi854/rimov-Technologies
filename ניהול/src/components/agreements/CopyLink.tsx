'use client';

import { Check, Copy, Share2 } from 'lucide-react';
import { useState } from 'react';

/** Shows a personal link once, with copy and native share. */
export function CopyLink({ link, title = 'חתימה על הסכם — RIMOV' }: { link: string; title?: string }) {
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = link;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="agcopy">
      <input className="agf__input agcopy__url" readOnly value={link} dir="ltr" aria-label="קישור אישי לחתימה" onFocus={(e) => e.currentTarget.select()} data-testid="sign-link" />
      <div className="agcopy__row">
        <button type="button" className="agb agb--solid" onClick={copy}>
          {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />} {copied ? 'הועתק' : 'העתקת קישור'}
        </button>
        {canShare ? (
          <button type="button" className="agb agb--ghost" onClick={() => navigator.share({ title, text: title, url: link }).catch(() => {})}>
            <Share2 size={18} aria-hidden /> שיתוף
          </button>
        ) : null}
      </div>
    </div>
  );
}
