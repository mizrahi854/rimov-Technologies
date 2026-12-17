'use client';

import { Delete } from 'lucide-react';
import { useActionState, useEffect, useRef, useState } from 'react';
import { signIn, signInWithPin, type LoginState, type PinState } from './actions';

export function LoginForm({ next, local, pinFirst }: { next: string; local: boolean; pinFirst: boolean }) {
  const [mode, setMode] = useState<'pin' | 'password'>(pinFirst ? 'pin' : 'password');
  return (
    <div className="form">
      <div className="logintabs" role="tablist" aria-label="דרך הכניסה">
        <button type="button" role="tab" aria-selected={mode === 'pin'} className={mode === 'pin' ? 'is-on' : ''} onClick={() => setMode('pin')}>קוד</button>
        <button type="button" role="tab" aria-selected={mode === 'password'} className={mode === 'password' ? 'is-on' : ''} onClick={() => setMode('password')}>מייל וסיסמה</button>
      </div>
      {mode === 'pin' ? <PinForm next={next} /> : <PasswordForm next={next} local={local} />}
    </div>
  );
}

function PasswordForm({ next, local }: { next: string; local: boolean }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(signIn, { error: null, email: '' });
  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="next" value={next} />
      <label className="field">
        <span className="field__label">אימייל</span>
        <input className="input" name="email" type="email" dir="ltr" autoComplete="username" inputMode="email" required defaultValue={state.email} aria-invalid={!!state.error} />
      </label>
      <label className="field">
        <span className="field__label">סיסמה</span>
        <input className="input" name="password" type="password" dir="ltr" autoComplete="current-password" required aria-invalid={!!state.error} />
      </label>
      {state.error && <p className="form__error" role="alert">{state.error}</p>}
      <button className="btn btn--primary btn--block" disabled={pending}>{pending ? 'מתחבר…' : 'כניסה'}</button>
      <p className="form__hint">{local ? 'סביבת פיתוח מקומית · משתמשים מוגדרים ב־RIMOV_LOCAL_USERS' : 'הגישה בהזמנה בלבד. אין הרשמה פתוחה.'}</p>
    </form>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

function PinForm({ next }: { next: string }) {
  const [code, setCode] = useState('');
  // A wrong code clears the dots so the next try starts fresh.
  const [state, action, pending] = useActionState<PinState, FormData>(async (prev, fd) => {
    const r = await signInWithPin(prev, fd);
    if (r.error) setCode('');
    return r;
  }, { error: null });
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // Four digits → sign in right away.
  useEffect(() => {
    if (code.length === 4 && !pending) form.current?.requestSubmit();
  }, [code, pending]);

  const press = (k: string) => {
    if (pending) return;
    if (k === 'del') setCode((c) => c.slice(0, -1));
    else if (k && code.length < 4) setCode((c) => c + k);
  };

  return (
    <form ref={form} action={action} className="pin" noValidate>
      <input type="hidden" name="next" value={next} />
      <label className="pin__label" htmlFor="pin-input">הקוד שלך</label>
      {/* Real input under the dots: the phone keyboard, paste and one-time-code autofill all work. */}
      <div className={`pin__dots${state.error ? ' is-bad' : ''}`} onClick={() => input.current?.focus()}>
        {Array.from({ length: 4 }, (_, i) => <span key={i} className={i < code.length ? 'is-on' : ''} />)}
        <input ref={input} id="pin-input" name="code" className="pin__input" value={code} inputMode="numeric" autoComplete="one-time-code" maxLength={4}
          pattern="[0-9]*" aria-invalid={!!state.error} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} />
      </div>
      <p className="pin__msg" role={state.error ? 'alert' : 'status'}>{pending ? 'מתחבר…' : state.error ?? 'מקלידים 4 ספרות'}</p>
      <div className="pin__pad">
        {KEYS.map((k, i) => k === '' ? <span key={i} /> : (
          <button key={i} type="button" className="pin__key" onClick={() => press(k)} aria-label={k === 'del' ? 'מחיקת ספרה' : k} disabled={pending}>
            {k === 'del' ? <Delete size={22} strokeWidth={1.7} aria-hidden /> : k}
          </button>
        ))}
      </div>
    </form>
  );
}
