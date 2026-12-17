'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { backendMode, isEmailAllowed, supabaseConfig } from '@/server/env';
import { LOCAL_COOKIE, localSignIn, signLocalSession } from '@/server/local';
import { isPin, lookupFor, open, pinAvailable, seal } from '@/server/pin';
import { DbError, anonRpc, getUser, rpc } from '@/server/session';
import { supabaseServer } from '@/server/supabase';

export interface LoginState {
  error: string | null;
  email: string;
}

function safeNext(v: FormDataEntryValue | null) {
  const s = typeof v === 'string' ? v : '/';
  return s.startsWith('/') && !s.startsWith('//') && !s.startsWith('/\\') ? s : '/';
}

/** Starts a session (cookies). Returns an error message, or null when signed in. */
async function startSession(email: string, password: string): Promise<{ error: string; wrong?: boolean } | null> {
  const mode = backendMode();
  if (mode === 'local') {
    const user = await localSignIn(email, password);
    if (!user) return { error: 'האימייל או הסיסמה שגויים', wrong: true };
    const s = signLocalSession(user);
    (await cookies()).set(LOCAL_COOKIE, s.value, {
      httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: s.maxAge,
    });
    return null;
  }
  if (mode === 'supabase') {
    const sb = await supabaseServer();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error || !data.user) {
      const offline = error?.status === undefined || (error?.status ?? 0) >= 500;
      return offline ? { error: 'השרת לא זמין כרגע. נסה שוב' } : { error: 'האימייל או הסיסמה שגויים', wrong: true };
    }
    if (!isEmailAllowed(data.user.email)) {
      await sb.auth.signOut();
      return { error: 'לחשבון הזה אין גישה ל־RIMOV' };
    }
    return null;
  }
  return { error: 'המערכת עדיין לא מחוברת למסד נתונים' };
}

export async function signIn(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get('email') ?? '').trim();
  const password = String(form.get('password') ?? '');
  const next = safeNext(form.get('next'));
  if (!email || !password) return { error: 'מלא אימייל וסיסמה', email };
  const r = await startSession(email, password);
  if (r) return { error: r.error, email };
  redirect(next);
}

// ─── Sign-in code (4 digits) ───

const PIN_COOKIE = 'rimov_pin';

export interface PinState {
  error: string | null;
}

/** Sign in with the 4-digit code set in Settings. */
export async function signInWithPin(_prev: PinState, form: FormData): Promise<PinState> {
  const code = String(form.get('code') ?? '').replace(/\D/g, '');
  const next = safeNext(form.get('next'));
  if (!isPin(code)) return { error: 'הקוד הוא 4 ספרות' };
  if (!pinAvailable()) return { error: 'כניסה עם קוד לא מוגדרת בשרת. היכנס עם מייל וסיסמה' };
  const lookup = lookupFor(code);
  let r: { status: 'ok' | 'wrong' | 'locked' | 'off'; email?: string; box?: string; until?: string; left?: number };
  try {
    r = await anonRpc('app_pin_attempt', { p_lookup: lookup });
  } catch {
    return { error: 'השרת לא זמין כרגע. נסה שוב' };
  }
  if (r.status === 'off') return { error: 'אין קוד פעיל. היכנס עם מייל וסיסמה והגדר קוד בהגדרות' };
  if (r.status === 'locked') {
    const t = r.until ? new Date(r.until).toLocaleTimeString('he-IL', { timeZone: 'Asia/Jerusalem', hour: '2-digit', minute: '2-digit' }) : '';
    return { error: `יותר מדי ניסיונות. הכניסה עם קוד נעולה עד ${t}. אפשר להיכנס עם מייל וסיסמה` };
  }
  if (r.status === 'wrong') return { error: r.left ? `הקוד שגוי. נשארו ${r.left} ניסיונות` : 'הקוד שגוי' };
  const password = r.box ? open(code, r.box) : null;
  if (!password || !r.email) return { error: 'הקוד לא תקין. היכנס עם מייל וסיסמה והגדר קוד מחדש' };
  const s = await startSession(r.email, password);
  if (s) {
    // The password changed since the code was set: the code can't work anymore.
    if (s.wrong) await anonRpc('app_pin_forget', { p_lookup: lookup }).catch(() => {});
    return { error: s.wrong ? 'הסיסמה השתנתה מאז שהגדרת את הקוד. היכנס עם מייל וסיסמה והגדר קוד חדש' : s.error };
  }
  redirect(next);
}

/** Checks the password without touching the current session. */
async function passwordOk(email: string, password: string) {
  if (backendMode() === 'local') return !!(await localSignIn(email, password));
  const cfg = supabaseConfig();
  if (!cfg) return false;
  const sb = createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error || !data.session) return false;
  await sb.auth.signOut({ scope: 'local' }).catch(() => {});
  return true;
}

export async function pinStatus() {
  try {
    const r = await rpc<{ enabled: boolean; createdAt: string | null }>('app_pin_status');
    return { ...r, available: pinAvailable() };
  } catch {
    return { enabled: false, createdAt: null, available: pinAvailable() };
  }
}

export async function setPin(code: string, password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await getUser();
  if (!user) return { ok: false, error: 'פג תוקף ההתחברות. התחבר מחדש' };
  if (!pinAvailable()) return { ok: false, error: 'כניסה עם קוד לא מוגדרת בשרת' };
  if (!isPin(code)) return { ok: false, error: 'הקוד צריך להיות 4 ספרות' };
  if (/^(\d)\1{3}$/.test(code) || '0123456789'.includes(code) || '9876543210'.includes(code)) {
    return { ok: false, error: 'הקוד קל מדי לניחוש. בחר 4 ספרות אחרות' };
  }
  if (!(await passwordOk(user.email, password))) return { ok: false, error: 'הסיסמה שגויה' };
  try {
    const r = await rpc<{ ok: boolean; reason?: string }>('app_pin_set', { p_lookup: lookupFor(code), p_box: seal(code, password), p_email: user.email });
    if (!r.ok) return { ok: false, error: 'הקוד הזה תפוס. בחר קוד אחר' };
  } catch (e) {
    return { ok: false, error: e instanceof DbError && e.code === 'unauthorized' ? 'פג תוקף ההתחברות' : 'השמירה נכשלה. נסה שוב' };
  }
  // Remember on this device that code sign-in exists, so the login screen opens on the keypad.
  (await cookies()).set(PIN_COOKIE, '1', { sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 400 });
  return { ok: true };
}

export async function clearPin(): Promise<{ ok: boolean }> {
  try {
    await rpc('app_pin_clear');
    (await cookies()).delete(PIN_COOKIE);
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export async function signOut() {
  const mode = backendMode();
  if (mode === 'local') (await cookies()).delete(LOCAL_COOKIE);
  if (mode === 'supabase') await (await supabaseServer()).auth.signOut();
  redirect('/login');
}

/** Changes the signed-in user's password after checking the current one. */
export async function changePassword(current: string, next: string): Promise<{ ok: true; pinCleared: boolean } | { ok: false; error: string }> {
  const user = await getUser();
  if (!user) return { ok: false, error: 'פג תוקף ההתחברות. התחבר מחדש' };
  if (next.length < 10) return { ok: false, error: 'הסיסמה החדשה צריכה לפחות 10 תווים' };
  if (next === current) return { ok: false, error: 'הסיסמה החדשה זהה לנוכחית' };
  if (backendMode() !== 'supabase') return { ok: false, error: 'החלפת סיסמה זמינה רק בשרת החי' };
  if (!(await passwordOk(user.email, current))) return { ok: false, error: 'הסיסמה הנוכחית שגויה' };
  const sb = await supabaseServer();
  const { error } = await sb.auth.updateUser({ password: next });
  if (error) {
    const weak = /weak|short|characters/i.test(error.message);
    return { ok: false, error: weak ? 'הסיסמה חלשה מדי. בחר סיסמה ארוכה ומגוונת יותר' : 'השמירה נכשלה. נסה שוב' };
  }
  // The 4-digit code holds the old password sealed, so it can no longer sign in: turn it off.
  let pinCleared = false;
  try {
    const s = await rpc<{ enabled: boolean }>('app_pin_status');
    if (s.enabled) {
      await rpc('app_pin_clear');
      (await cookies()).delete(PIN_COOKIE);
      pinCleared = true;
    }
  } catch { /* the password itself changed; the code check is best effort */ }
  return { ok: true, pinCleared };
}
