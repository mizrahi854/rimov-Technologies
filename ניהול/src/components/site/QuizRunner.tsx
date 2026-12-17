'use client';

import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { evaluate, isAnswered, missingIn, visibleSteps, type Answers, type Quiz, type QuizQuestion, type QuizResult } from '@/lib/site/quiz';

export type SubmitResult = { ok: true; token?: string } | { ok: false; error: string };

/**
 * The matching questionnaire, one step per screen. The same component runs on the
 * public page (saves progress and opens a demo) and in the admin as a test run.
 */
export function QuizRunner({
  quiz,
  onStart,
  onSubmit,
  onResultAction,
  testMode = false,
}: {
  quiz: Quiz;
  onStart?: () => void;
  onSubmit: (answers: Answers, result: QuizResult) => Promise<SubmitResult>;
  onResultAction: (result: QuizResult, token?: string) => void;
  testMode?: boolean;
}) {
  const [answers, setAnswers] = useState<Answers>({});
  const [at, setAt] = useState(-1); // -1 = intro
  const [done, setDone] = useState<{ result: QuizResult; token?: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [showMissing, setShowMissing] = useState(false);
  const started = useRef(false);
  const top = useRef<HTMLDivElement>(null);

  const steps = useMemo(() => visibleSteps(quiz, answers), [quiz, answers]);
  const step = at >= 0 ? steps[Math.min(at, steps.length - 1)] : null;
  const missing = step ? missingIn(step, answers) : [];
  const live = useMemo(() => evaluate(quiz, answers), [quiz, answers]);

  const set = (q: QuizQuestion, value: string | string[]) => {
    if (!started.current) {
      started.current = true;
      onStart?.();
    }
    setAnswers((a) => ({ ...a, [q.id]: value }));
  };
  const toggle = (q: QuizQuestion, id: string) => {
    const cur = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
    set(q, cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  };
  const scrollTop = () => top.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const next = async () => {
    if (missing.length) {
      setShowMissing(true);
      return;
    }
    setShowMissing(false);
    if (at < steps.length - 1) {
      setAt(at + 1);
      scrollTop();
      return;
    }
    setSending(true);
    setError(null);
    const result = evaluate(quiz, answers);
    const r = await onSubmit(answers, result);
    setSending(false);
    if (!r.ok) return setError(r.error);
    setDone({ result, token: r.token });
    scrollTop();
  };

  if (done) {
    const caps = done.result.capabilities.map((id) => quiz.capabilities.find((c) => c.id === id)).filter(Boolean);
    return (
      <div className="qr" ref={top}>
        <div className="qr__card g g--solid qr__result">
          <span className="qr__spark" aria-hidden><Sparkles size={22} /></span>
          <h2 className="qr__title">{quiz.result.title}</h2>
          <p className="qr__lead">{quiz.result.intro}</p>
          <ul className="qr__caps">
            {caps.map((c, i) => (
              <li key={c!.id} className="qr__cap" style={{ animationDelay: `${i * 70}ms` }}>
                <i aria-hidden><Check size={15} strokeWidth={2.6} /></i>
                <div><b>{c!.label}</b><p>{c!.description}</p></div>
              </li>
            ))}
          </ul>
          {done.result.discovery.length > 0 && (
            <div className="qr__disc">
              <b>{quiz.result.discoveryTitle}</b>
              <ul>{done.result.discovery.map((d) => <li key={d}>{d}</li>)}</ul>
            </div>
          )}
          {testMode && (
            <p className="qr__test">בדיקה בלבד · תבנית הדמיה: <b>{done.result.template}</b>{done.result.industryLabel ? ` (${done.result.industryLabel})` : ''} · לא נשמר כלום</p>
          )}
          <button type="button" className="btn btn--lime qr__cta" onClick={() => onResultAction(done.result, done.token)}>
            {quiz.result.cta} <ArrowLeft size={18} aria-hidden />
          </button>
        </div>
      </div>
    );
  }

  if (!step) {
    return (
      <div className="qr" ref={top}>
        <div className="qr__card g g--solid qr__intro">
          <p className="qr__kicker">שאלון התאמה · {steps.length} שלבים קצרים</p>
          <h1 className="qr__h1">{quiz.title}</h1>
          <p className="qr__lead">{quiz.intro}</p>
          <button type="button" className="btn btn--lime qr__cta" onClick={() => setAt(0)}>מתחילים <ArrowLeft size={18} aria-hidden /></button>
        </div>
      </div>
    );
  }

  const last = at >= steps.length - 1;
  return (
    <div className="qr" ref={top}>
      <div className="qr__progress" aria-label={`שלב ${at + 1} מתוך ${steps.length}`}>
        {steps.map((s, i) => (
          <span key={s.id} className={i < at ? 'is-done' : i === at ? 'is-on' : ''}><b>{i + 1}</b>{s.title}</span>
        ))}
      </div>
      <div className="qr__card g g--solid">
        <h2 className="qr__title">{step.title}</h2>
        <div className="qr__qs">
          {step.questions.map((q) => {
            const bad = showMissing && missing.includes(q.id);
            return (
              <fieldset key={q.id} className={`qr__q${bad ? ' is-bad' : ''}`}>
                <legend>{q.label}{!q.required && <span className="qr__opt">לא חובה</span>}</legend>
                {q.help && <p className="qr__help">{q.help}</p>}
                {q.type === 'text' || q.type === 'business' ? (
                  <input className="input" value={typeof answers[q.id] === 'string' ? (answers[q.id] as string) : ''} onChange={(e) => set(q, e.target.value)}
                    maxLength={q.type === 'business' ? 120 : 300} placeholder={q.type === 'business' ? 'למשל: קליניקת שקד' : ''} aria-invalid={bad || undefined} />
                ) : (
                  <div className={`qr__opts${q.type === 'multi' ? ' is-multi' : ''}`} role={q.type === 'single' ? 'radiogroup' : 'group'}>
                    {q.options.map((o) => {
                      const on = q.type === 'single' ? answers[q.id] === o.id : Array.isArray(answers[q.id]) && (answers[q.id] as string[]).includes(o.id);
                      return (
                        <button key={o.id} type="button" role={q.type === 'single' ? 'radio' : 'checkbox'} aria-checked={on}
                          className={`qr__o${on ? ' is-on' : ''}`} onClick={() => (q.type === 'single' ? set(q, o.id) : toggle(q, o.id))}>
                          <span className="qr__mark" aria-hidden>{on && <Check size={14} strokeWidth={2.8} />}</span>
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                )}
                {bad && <p className="qr__err">{isAnswered(q, answers) ? '' : q.type === 'multi' ? 'בחרו לפחות תשובה אחת' : 'צריך תשובה כדי להמשיך'}</p>}
              </fieldset>
            );
          })}
        </div>
        {testMode && live.capabilities.length > 0 && (
          <p className="qr__test">עד עכשיו ממליץ על: {live.capabilities.map((id) => quiz.capabilities.find((c) => c.id === id)?.label ?? id).join(' · ')}</p>
        )}
        {error && <p className="qr__err" role="alert">{error}</p>}
        <div className="qr__nav">
          <button type="button" className="btn btn--ghost" onClick={() => { setAt(at - 1); scrollTop(); }} disabled={sending}>
            <ArrowRight size={17} aria-hidden /> {at === 0 ? 'לפתיחה' : 'הקודם'}
          </button>
          <button type="button" className={`btn ${last ? 'btn--lime' : 'btn--primary'}`} onClick={next} disabled={sending}>
            {sending ? 'מכינים את ההמלצה…' : last ? 'לתוצאה' : 'הבא'} <ArrowLeft size={17} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
