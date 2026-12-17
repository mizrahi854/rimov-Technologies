import { redirect } from 'next/navigation';
import { Wordmark } from '@/components/Wordmark';
import { backendMode } from '@/server/env';

export default function SetupPage() {
  if (backendMode() !== 'unconfigured') redirect('/');
  return (
    <main className="login">
      <div className="login__inner">
        <Wordmark className="login__mark" />
        <h1 className="login__title">המערכת עדיין לא מחוברת</h1>
        <p className="prose">
          חסרים פרטי Supabase. הגדר <code dir="ltr">NEXT_PUBLIC_SUPABASE_URL</code> ו־<code dir="ltr">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> לפי
          {' '}<code dir="ltr">.env.example</code>, או הרץ מקומית עם <code dir="ltr">RIMOV_LOCAL_DB=1</code>. ההוראות ב־README.
        </p>
      </div>
    </main>
  );
}
