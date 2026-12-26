'use client';

import { MessageCircle, Printer } from 'lucide-react';
import { useEffect } from 'react';
import { quoteSeen } from './actions';

/** Marks the first look (a real browser only, so a link preview does not count) and lets the customer answer or save. */
export function QuoteActions({ token, title, count }: { token: string; title: string; count: boolean }) {
  useEffect(() => { if (count) void quoteSeen(token); }, [token, count]);
  return (
    <div className="qs-acts">
      <a href={`https://wa.me/972505120820?text=${encodeURIComponent(`היי ינאי, ראיתי את הצעת המחיר ל${title}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={22} aria-hidden />לענות בוואטסאפ</a>
      <button type="button" onClick={() => window.print()}><Printer size={20} aria-hidden />הדפסה או PDF</button>
    </div>
  );
}
