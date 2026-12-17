import type { Metadata } from 'next';
import type { Demos } from '@/lib/site/demos';
import type { Quiz } from '@/lib/site/quiz';
import { getDoc } from '../actions';
import { QuizEditor } from '../_components/QuizEditor';

export const metadata: Metadata = { title: 'שאלון ההתאמה' };
export const dynamic = 'force-dynamic';

export default async function QuizPage() {
  const [quiz, demos] = await Promise.all([getDoc<Quiz>('quiz'), getDoc<Demos>('demos')]);
  if (!quiz.ok) return <div className="err" role="alert">{quiz.code === 'unauthorized' ? 'אין לך הרשאה לערוך את השאלון.' : quiz.error}</div>;
  return <QuizEditor initial={quiz.data} demos={demos.ok ? demos.data.draft : null} />;
}
