'use client';

import { useEffect, useState, useTransition } from 'react';
import type { BriefQuestion } from '@/lib/crm/flow';
import { submitBrief } from './actions';

/** Answers are kept on the client's device while typing, so a closed tab loses nothing. */
export function BriefForm({ token, questions, answers }: { token: string; questions: BriefQuestion[]; answers: Record<string, string> }) {
  const key = `rimov-brief-${token.slice(0, 12)}`;
  const [a, setA] = useState(answers);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const [pending, start] = useTransition();
  useEffect(() => {
    const t = window.setTimeout(() => { try { const s = JSON.parse(localStorage.getItem(key) ?? 'null'); if (s) setA((x) => ({ ...x, ...s })); } catch { /* nothing saved */ } }, 0);
    return () => window.clearTimeout(t);
  }, [key]);
  const set = (id: string, v: string) => setA((x) => { const n = { ...x, [id]: v }; try { localStorage.setItem(key, JSON.stringify(n)); } catch { /* private mode */ } return n; });
  const filled = questions.filter((q) => a[q.id]?.trim()).length;

  if (done) return <div role="status"><h2>תודה, התשובות התקבלו</h2><p className="pb__lead">נעבור עליהן ונחזור אליך. אם נזכרת במשהו, אפשר לפתוח את אותו קישור ולעדכן.</p></div>;
  return (
    <form onSubmit={(e) => {
      e.preventDefault(); setError('');
      start(async () => {
        const r = await submitBrief(token, a);
        if (!r.ok) return setError(r.error);
        try { localStorage.removeItem(key); } catch { /* private mode */ }
        setDone(true); window.scrollTo({ top: 0 });
      });
    }}>
      {questions.map((q, i) => (
        <div key={q.id} style={{ display: 'contents' }}>
          {q.group && q.group !== questions[i - 1]?.group ? <h2>{q.group}</h2> : null}
          <div className="pb__f">
            <label htmlFor={q.id}>{q.label}</label>
            {q.hint ? <small id={`${q.id}-h`}>{q.hint}</small> : null}
            {q.long
              ? <textarea id={q.id} aria-describedby={q.hint ? `${q.id}-h` : undefined} value={a[q.id] ?? ''} onChange={(e) => set(q.id, e.target.value)} maxLength={3000} rows={3} />
              : <input id={q.id} type="text" aria-describedby={q.hint ? `${q.id}-h` : undefined} value={a[q.id] ?? ''} onChange={(e) => set(q.id, e.target.value)} maxLength={3000} />}
          </div>
        </div>
      ))}
      {error ? <p className="pb__err" role="alert">{error}</p> : null}
      <button className="pb__send" disabled={pending || !filled}>{pending ? 'שולח…' : 'שליחת התשובות'}</button>
      <p className="pb__note">ענית על {filled} מתוך {questions.length}. אפשר לדלג על מה שלא יודעים.</p>
    </form>
  );
}
