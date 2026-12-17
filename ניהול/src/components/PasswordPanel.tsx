'use client';

import { LockKeyhole } from 'lucide-react';
import { useState, useTransition } from 'react';
import { changePassword } from '@/app/login/actions';

export function PasswordPanel() {
  const [editing, setEditing] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [pending, start] = useTransition();
  const mismatch = again.length > 0 && again !== next;
  const ready = current.length > 0 && next.length >= 10 && next === again;
  const reset = () => { setCurrent(''); setNext(''); setAgain(''); };

  return (
    <section className="panel">
      <h2 className="panel__title"><LockKeyhole size={18} strokeWidth={1.7} aria-hidden style={{ verticalAlign: '-3px', marginInlineEnd: 6 }} />סיסמה</h2>
      {!editing ? (
        <>
          <p className="muted">הסיסמה שאיתה נכנסים עם המייל.</p>
          <div className="row">
            <button type="button" className="btn btn--primary btn--sm" onClick={() => { setEditing(true); setMsg(null); }}>החלפת סיסמה</button>
          </div>
        </>
      ) : (
        <form className="pinset" onSubmit={(e) => { e.preventDefault(); start(async () => {
          const r = await changePassword(current, next);
          if (!r.ok) return setMsg({ text: r.error, bad: true });
          reset();
          setEditing(false);
          setMsg({ text: r.pinCleared ? 'הסיסמה הוחלפה. קוד הכניסה כובה, אפשר להגדיר קוד חדש למטה' : 'הסיסמה הוחלפה' });
        }); }}>
          <label className="field"><span className="field__label">הסיסמה הנוכחית</span>
            <input className="input" type="password" autoComplete="current-password" dir="ltr" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </label>
          <label className="field"><span className="field__label">סיסמה חדשה (לפחות 10 תווים)</span>
            <input className="input" type="password" autoComplete="new-password" dir="ltr" minLength={10} value={next} onChange={(e) => setNext(e.target.value)} required />
          </label>
          <label className="field"><span className="field__label">הסיסמה החדשה שוב, לאימות</span>
            <input className="input" type="password" autoComplete="new-password" dir="ltr" value={again} onChange={(e) => setAgain(e.target.value)} required aria-invalid={mismatch} />
          </label>
          {mismatch && <p className="form__error">הסיסמאות לא זהות</p>}
          <div className="row">
            <button className="btn btn--primary btn--sm" disabled={!ready || pending}>{pending ? 'שומר…' : 'שמירת הסיסמה'}</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setEditing(false); reset(); setMsg(null); }}>ביטול</button>
          </div>
        </form>
      )}
      {msg && <p className={msg.bad ? 'form__error' : 'muted small'} role={msg.bad ? 'alert' : 'status'}>{msg.text}</p>}
    </section>
  );
}
