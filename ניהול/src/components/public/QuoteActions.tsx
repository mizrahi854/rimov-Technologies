'use client';

import { Download, MessageCircle } from 'lucide-react';
import { useEffect } from 'react';
import { quoteSeen } from './actions';

/** Print dialog of the browser: on a phone and on a computer it also saves a PDF. */
export function QuotePrint({ small }: { small?: boolean }) {
  return <button type="button" className={`agb agb--ghost${small ? ' agb--sm' : ''}`} onClick={() => window.print()}><Download size={small ? 16 : 18} aria-hidden />{small ? 'הורדת PDF' : 'הדפסה או PDF'}</button>;
}

/** Marks the first look (a real browser only, so a link preview does not count) and lets the customer answer or save. */
const wa = (text: string) => `https://wa.me/972505120820?text=${encodeURIComponent(text)}`;

export function QuoteActions({ token, title, count, tracks }: { token: string; title: string; count: boolean; tracks?: { label: string; name: string }[] }) {
  useEffect(() => { if (count) void quoteSeen(token); }, [token, count]);
  return (
    <div className="qs-acts">
      {tracks ? tracks.map((t) => (
        <a className="agb" key={t.label} href={wa(`היי ינאי, לגבי ההצעה ל${title}: אשמח להתקדם עם ${t.label}, ${t.name}`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden />לבחור ב{t.label}</a>
      )) : <a className="agb" href={wa(`היי ינאי, ראיתי את הצעת המחיר ל${title}`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} aria-hidden />לענות בוואטסאפ</a>}
      <QuotePrint />
    </div>
  );
}
