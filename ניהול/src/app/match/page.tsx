import type { Metadata } from 'next';
import { Wordmark } from '@/components/Wordmark';
import type { Demos } from '@/lib/site/demos';
import type { Quiz } from '@/lib/site/quiz';
import { anonRpc } from '@/server/session';
import { MatchClient } from './MatchClient';
import '../site/admin.css';
import '@/components/site/site-public.css';

export const metadata: Metadata = {
  title: { absolute: 'איזו מערכת מתאימה לעסק שלך? · RIMOV' },
  description: 'שאלון קצר על העסק, ובסופו הדמיה של מערכת עם השם של העסק שלך.',
  robots: { index: true, follow: true },
};
export const dynamic = 'force-dynamic';

export default async function MatchPage() {
  let pub: { version: number; quiz: Quiz; demos: Demos | null } | null = null;
  try {
    pub = await anonRpc('site_public_quiz');
  } catch {
    pub = null;
  }
  return (
    <div className="adm pub">
      <div className="pub__bar">
        <a href="../" aria-label="RIMOV Technologies, לאתר"><Wordmark /></a>
        <small>שאלון התאמה</small>
      </div>
      {pub?.quiz ? <MatchClient quiz={pub.quiz} /> : (
        <div className="qr"><div className="qr__card g g--solid"><h1 className="qr__title">השאלון לא זמין כרגע</h1><p className="qr__lead">אפשר לפנות אלינו דרך טופס יצירת הקשר באתר.</p></div></div>
      )}
    </div>
  );
}
