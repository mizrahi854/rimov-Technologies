'use client';

import { KeyRound } from 'lucide-react';
import { useState, useTransition } from 'react';
import { clearPin, setPin } from '@/app/login/actions';

export function PinPanel({ initial }: { initial: { enabled: boolean; createdAt: string | null; available: boolean } }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [editing, setEditing] = useState(false);
  const [code, setCode] = useState('');
  const [again, setAgain] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState<{ text: string; bad?: boolean } | null>(null);
  const [pending, start] = useTransition();
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 4);
  const ready = code.length === 4 && code === again && password.length > 0;

  return (
    <section className="panel">
      <h2 className="panel__title"><KeyRound size={18} strokeWidth={1.7} aria-hidden style={{ verticalAlign: '-3px', marginInlineEnd: 6 }} />כניסה עם קוד</h2>
      <p className="muted">
        במקום מייל וסיסמה, נכנסים עם קוד של 4 ספרות. אחרי 5 קודים שגויים הכניסה עם קוד ננעלת ל־30 דקות, ואחרי 20 היא נכבית. מייל וסיסמה תמיד ממשיכים לעבוד.
      </p>
      {!initial.available ? (
        <p className="muted small">הכניסה עם קוד עוד לא הופעלה בשרת.</p>
      ) : !editing ? (
        <div className="row" style={{ alignItems: 'center' }}>
          <span className={`pill-state${enabled ? ' is-on' : ''}`}>{enabled ? 'פעיל' : 'כבוי'}</span>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => { setEditing(true); setMsg(null); }}>{enabled ? 'החלפת הקוד' : 'הגדרת קוד'}</button>
          {enabled && (
            <button type="button" className="btn btn--ghost btn--sm" disabled={pending} onClick={() => start(async () => {
              const r = await clearPin();
              if (r.ok) { setEnabled(false); setMsg({ text: 'הכניסה עם קוד כובתה' }); } else setMsg({ text: 'הפעולה נכשלה', bad: true });
            })}>כיבוי</button>
          )}
        </div>
      ) : (
        <form className="pinset" onSubmit={(e) => { e.preventDefault(); start(async () => {
          const r = await setPin(code, password);
          if (!r.ok) return setMsg({ text: r.error, bad: true });
          setEnabled(true);
          setEditing(false);
          setCode(''); setAgain(''); setPassword('');
          setMsg({ text: 'הקוד נשמר. בפעם הבאה מסך הכניסה ייפתח על הקוד' });
        }); }}>
          <div className="row">
            <label className="field" style={{ flex: '1 1 140px' }}><span className="field__label">קוד חדש (4 ספרות)</span>
              <input className="input" type="password" inputMode="numeric" autoComplete="new-password" dir="ltr" value={code} onChange={(e) => setCode(digits(e.target.value))} required />
            </label>
            <label className="field" style={{ flex: '1 1 140px' }}><span className="field__label">שוב, לאימות</span>
              <input className="input" type="password" inputMode="numeric" autoComplete="new-password" dir="ltr" value={again} onChange={(e) => setAgain(digits(e.target.value))} required aria-invalid={again.length === 4 && again !== code} />
            </label>
          </div>
          <label className="field"><span className="field__label">הסיסמה הנוכחית שלך</span>
            <input className="input" type="password" autoComplete="current-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
          {again.length === 4 && again !== code && <p className="form__error">הקודים לא זהים</p>}
          <div className="row">
            <button className="btn btn--primary btn--sm" disabled={!ready || pending}>{pending ? 'שומר…' : 'שמירת הקוד'}</button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setEditing(false); setMsg(null); }}>ביטול</button>
          </div>
        </form>
      )}
      {msg && <p className={msg.bad ? 'form__error' : 'muted small'} role={msg.bad ? 'alert' : 'status'}>{msg.text}</p>}
    </section>
  );
}
