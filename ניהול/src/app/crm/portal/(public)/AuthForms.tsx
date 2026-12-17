'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { Wordmark } from '@/components/Wordmark';
import { newPasswordAction, resetAction, signInAction, signUpAction, type AuthState } from '../actions';
import { PasswordInput } from '../../_components/ui';

const init: AuthState = { error: null, notice: null, email: '' };

export function AuthShell({ title, sub, children, foot }: { title: string; sub?: string; children: React.ReactNode; foot?: React.ReactNode }) {
  return (
    <main className="auth">
      <div className="auth__wrap">
        <div className="auth__brand"><Wordmark /><span>CLIENT PORTAL</span></div>
        <div className="auth__card auth__swap">
          <div className="auth__title"><h1 className="h2">{title}</h1>{sub ? <p className="muted small">{sub}</p> : null}</div>
          {children}
          {foot ? <div className="auth__links">{foot}</div> : null}
        </div>
        <p className="small faint" style={{ textAlign: 'center' }}>פורטל הלקוחות של RIMOV Technologies · <a className="link" href="https://rimov-technologies.vercel.app">rimov-technologies.vercel.app</a></p>
      </div>
    </main>
  );
}

function Msg({ s }: { s: AuthState }) {
  return (
    <div className="auth__msg" aria-live="polite">
      {s.error ? <p className="cf__err" role="alert">{s.error}</p> : null}
      {s.notice ? <div className="alert alert--ok"><span>{s.notice}</span></div> : null}
    </div>
  );
}

const field = (label: string, input: React.ReactNode) => <label className="cf"><span className="cf__label">{label}</span>{input}</label>;

export function LoginForm() {
  const [s, action, pending] = useActionState(signInAction, init);
  return (
    <form action={action} className="cform" noValidate>
      {field('אימייל', <input className="ci" name="email" type="email" dir="ltr" autoComplete="username" inputMode="email" required defaultValue={s.email} aria-invalid={!!s.error} />)}
      {field('סיסמה', <PasswordInput name="password" autoComplete="current-password" required aria-invalid={!!s.error} />)}
      <Msg s={s} />
      <button className="cb cb--primary cb--block" disabled={pending} aria-busy={pending}>{pending ? <span className="cb__spin" aria-hidden /> : null}{pending ? 'נכנס…' : 'כניסה'}</button>
    </form>
  );
}

export function RegisterForm() {
  const [s, action, pending] = useActionState(signUpAction, init);
  if (s.notice) {
    return <div className="stack"><div className="alert alert--ok"><span>{s.notice}</span></div>
      <p className="small muted">אחרי האימות החשבון ימתין עד ש־RIMOV ישייך אותו לעסק שלך. זה נעשה ידנית, אחרי בדיקה מול פרטי הקשר המוכרים.</p>
      <Link className="cb cb--line cb--block" href="/crm/portal/login">למסך הכניסה</Link></div>;
  }
  return (
    <form action={action} className="cform" noValidate>
      {field('שם מלא', <input className="ci" name="name" autoComplete="name" required maxLength={80} />)}
      {field('אימייל', <input className="ci" name="email" type="email" dir="ltr" autoComplete="email" inputMode="email" required defaultValue={s.email} />)}
      {field('סיסמה', <PasswordInput name="password" autoComplete="new-password" required minLength={10} />)}
      {field('אימות סיסמה', <PasswordInput name="confirm" autoComplete="new-password" required minLength={10} />)}
      <p className="small faint">לפחות 10 תווים. שם עסק או כתובת מייל לא נותנים גישה אוטומטית — RIMOV מאשר כל חשבון.</p>
      <Msg s={s} />
      <button className="cb cb--primary cb--block" disabled={pending} aria-busy={pending}>{pending ? <span className="cb__spin" aria-hidden /> : null}{pending ? 'יוצר חשבון…' : 'פתיחת חשבון'}</button>
    </form>
  );
}

export function ResetForm() {
  const [s, action, pending] = useActionState(resetAction, init);
  return (
    <form action={action} className="cform" noValidate>
      {field('אימייל', <input className="ci" name="email" type="email" dir="ltr" autoComplete="email" inputMode="email" required defaultValue={s.email} />)}
      <Msg s={s} />
      <button className="cb cb--primary cb--block" disabled={pending}>{pending ? 'שולח…' : 'שליחת קישור לאיפוס'}</button>
    </form>
  );
}

export function NewPasswordForm({ token }: { token: string | null }) {
  const [s, action, pending] = useActionState(newPasswordAction, init);
  return (
    <form action={action} className="cform" noValidate>
      {token ? <input type="hidden" name="token" value={token} /> : null}
      {field('סיסמה חדשה', <PasswordInput name="password" autoComplete="new-password" required minLength={10} />)}
      {field('אימות סיסמה', <PasswordInput name="confirm" autoComplete="new-password" required minLength={10} />)}
      <Msg s={s} />
      <button className="cb cb--primary cb--block" disabled={pending}>{pending ? 'שומר…' : 'שמירת סיסמה'}</button>
    </form>
  );
}
