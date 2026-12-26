import 'server-only';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies, headers } from 'next/headers';
import { cache } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { localRpc, type RpcArgs } from './db/pglite';
import { backendMode } from './env';
import { LOCAL_PORTAL_COOKIE, localDb, localUsers, signLocal, verifyLocal } from './local';
import { DbError, mapError, type SessionUser } from './session';
import { supabaseServer } from './supabase';

/**
 * Client portal identities (/app/crm/portal).
 * - Supabase: Supabase Auth email + password. Owner decision: no confirmation mail ("Confirm email" is
 *   off on the project), a new account waits for the owner's approval, who checks who it is. Only reset
 *   sends a link. Needs "Allow new users to sign up" and a custom SMTP sender on the project.
 * - Local dev: auth.local_credentials (scrypt) and auth.local_tokens; mail is written to
 *   auth.local_mail and shown at /crm/portal/dev-mail. Never active in a production build.
 * Portal sessions never pass the internal allow-list: they only reach crm_portal_* functions.
 */
const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;
const MAX_AGE_S = 60 * 60 * 24 * 14;

async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 32);
  return `scrypt$${salt.toString('base64url')}$${key.toString('base64url')}`;
}
async function checkPassword(pw: string, stored: string) {
  const [, salt, key] = stored.split('$');
  if (!salt || !key) return false;
  const got = await scrypt(pw, Buffer.from(salt, 'base64url'), 32);
  const want = Buffer.from(key, 'base64url');
  return got.length === want.length && timingSafeEqual(got, want);
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

export async function siteOrigin() {
  const h = await headers();
  const proto = h.get('x-forwarded-proto') ?? 'http';
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3100';
  return `${proto}://${host}`;
}

export const getPortalUser = cache(async (): Promise<SessionUser | null> => {
  const mode = backendMode();
  if (mode === 'local') {
    const data = verifyLocal<{ id: string; email: string; exp: number }>((await cookies()).get(LOCAL_PORTAL_COOKIE)?.value);
    if (!data || data.exp < Date.now()) return null;
    const db = await localDb();
    const r = await db.query('select 1 from auth.local_credentials where user_id = $1', [data.id]);
    return r.rows.length ? { id: data.id, email: data.email } : null;
  }
  if (mode === 'supabase') {
    const sb = await supabaseServer();
    const { data } = await sb.auth.getClaims();
    const c = data?.claims;
    if (!c?.sub || typeof c.email !== 'string') return null;
    return { id: c.sub, email: c.email };
  }
  return null;
});

/** Calls a crm_portal_* function as the signed-in portal user. */
export async function portalRpc<T>(fn: string, args: RpcArgs = {}): Promise<T> {
  if (!/^crm_portal_[a-z_]+$/.test(fn) && fn !== 'crm_file_access' && fn !== 'crm_whoami') throw new DbError('invalid');
  const user = await getPortalUser();
  if (!user) throw new DbError('unauthorized');
  try {
    if (backendMode() === 'local') return await localRpc<T>(await localDb(), { role: 'authenticated', userId: user.id }, fn, args);
    const sb = await supabaseServer();
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw error;
    return data as T;
  } catch (e) {
    if (e instanceof DbError) throw e;
    throw mapError(e);
  }
}

async function setLocalPortalCookie(user: { id: string; email: string }) {
  (await cookies()).set(LOCAL_PORTAL_COOKIE, signLocal({ ...user, exp: Date.now() + MAX_AGE_S * 1000 }), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: MAX_AGE_S,
  });
}

async function localMail(to: string, subject: string, link: string) {
  const db = await localDb();
  await db.query('insert into auth.local_mail (to_email, subject, link) values ($1, $2, $3)', [to, subject, link]);
}

async function localToken(userId: string, purpose: 'verify' | 'reset') {
  const token = randomBytes(24).toString('base64url');
  const db = await localDb();
  await db.query(`insert into auth.local_tokens (token_sha256, user_id, purpose, expires_at) values ($1, $2, $3, now() + interval '1 hour')`,
    [sha(token), userId, purpose]);
  return token;
}

export type AuthResult = { ok: true; next?: string; notice?: string } | { ok: false; error: string };

const TAKEN = 'הכתובת הזאת כבר רשומה, ולא נפתח חשבון חדש. היכנס עם הסיסמה שלך, או הירשם עם מייל אחר';
const GENERIC_SENT = 'אם הכתובת תקינה, שלחנו אליה קישור. בדוק את תיבת הדואר (וגם את הספאם).';

export async function portalSignUp(name: string, email: string, password: string): Promise<AuthResult> {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 200) return { ok: false, error: 'כתובת האימייל לא תקינה' };
  if (password.length < 10) return { ok: false, error: 'הסיסמה צריכה לכלול לפחות 10 תווים' };
  if (!name.trim()) return { ok: false, error: 'מלא שם' };
  if (backendMode() === 'local') {
    if (localUsers().some((u) => u.email === e)) return { ok: false, error: TAKEN };
    const db = await localDb();
    const existing = await db.query<{ id: string; has: boolean }>(
      `select u.id, exists (select 1 from auth.local_credentials c where c.user_id = u.id) as has from auth.users u where u.email = $1`, [e]);
    if (existing.rows[0]?.has) return { ok: false, error: TAKEN };
    const id = existing.rows[0]?.id ?? (await db.query<{ id: string }>('insert into auth.users (email) values ($1) returning id', [e])).rows[0]!.id;
    await db.query(`insert into auth.local_credentials (user_id, password_hash) values ($1, $2)
                    on conflict (user_id) do update set password_hash = excluded.password_hash, updated_at = now()`, [id, await hashPassword(password)]);
    await db.query('update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1', [id]);
    await localRpc(db, { role: 'authenticated', userId: id }, 'crm_portal_enroll', { p_display_name: name.trim() });
    await setLocalPortalCookie({ id, email: e });
    return { ok: true, next: '/crm/portal' };
  }
  if (backendMode() === 'supabase') {
    const origin = await siteOrigin();
    const sb = await supabaseServer();
    const { data, error } = await sb.auth.signUp({
      email: e, password,
      options: { emailRedirectTo: `${origin}${BASE_PATH}/crm/portal/auth/callback`, data: { display_name: name.trim() } },
    });
    if (error) {
      if (error.status === 429) return { ok: false, error: 'יותר מדי ניסיונות. נסה שוב בעוד כמה דקות' };
      if (error.code === 'signup_disabled') return { ok: false, error: 'ההרשמה לפורטל עוד לא נפתחה. פנה ל־RIMOV' };
      if (error.code === 'weak_password') return { ok: false, error: 'הסיסמה חלשה מדי. בחר סיסמה אחרת' };
      return (error.status ?? 500) >= 500 ? { ok: false, error: 'השרת לא זמין כרגע. נסה שוב' } : { ok: false, error: TAKEN };
    }
    if (data.session) {
      try { await portalRpc('crm_portal_enroll', { p_display_name: name.trim() }); } catch { /* shown on next sign-in */ }
      return { ok: true, next: '/crm/portal' };
    }
    return { ok: true, notice: GENERIC_SENT };
  }
  return { ok: false, error: 'המערכת עדיין לא מחוברת' };
}

export async function portalSignIn(email: string, password: string): Promise<AuthResult> {
  const e = email.trim().toLowerCase();
  const bad = { ok: false as const, error: 'האימייל או הסיסמה שגויים' };
  if (!e || !password) return { ok: false, error: 'מלא אימייל וסיסמה' };
  if (backendMode() === 'local') {
    if (localUsers().some((u) => u.email === e)) return { ok: false, error: 'זה חשבון פנימי. הכניסה שלו דרך מסך הכניסה של RIMOV' };
    const db = await localDb();
    const r = await db.query<{ id: string; password_hash: string }>(
      `select u.id, c.password_hash from auth.users u join auth.local_credentials c on c.user_id = u.id where u.email = $1`, [e]);
    const row = r.rows[0];
    if (!row || !(await checkPassword(password, row.password_hash))) return bad;
    await setLocalPortalCookie({ id: row.id, email: e });
  } else if (backendMode() === 'supabase') {
    const sb = await supabaseServer();
    const { error } = await sb.auth.signInWithPassword({ email: e, password });
    if (error) {
      if (error.code === 'email_not_confirmed') return { ok: false, error: 'צריך לאשר קודם את כתובת האימייל. בדוק את הקישור שנשלח אליך' };
      return (error.status ?? 500) >= 500 ? { ok: false, error: 'השרת לא זמין כרגע. נסה שוב' } : bad;
    }
  } else return { ok: false, error: 'המערכת עדיין לא מחוברת' };
  try {
    await portalRpc('crm_portal_enroll');
  } catch (err) {
    await portalSignOut();
    if (err instanceof DbError && err.hint === 'internal') return { ok: false, error: 'זה חשבון פנימי. הכניסה שלו דרך מסך הכניסה של RIMOV' };
    return { ok: false, error: 'לא הצלחנו לפתוח את הפורטל. נסה שוב' };
  }
  return { ok: true, next: '/crm/portal' };
}

/** Re-checks the password of the signed-in portal user (before signing a document). */
export async function portalReauth(password: string): Promise<boolean> {
  const user = await getPortalUser();
  if (!user || !password) return false;
  if (backendMode() === 'local') {
    const db = await localDb();
    const r = await db.query<{ password_hash: string }>('select password_hash from auth.local_credentials where user_id = $1', [user.id]);
    return !!r.rows[0] && (await checkPassword(password, r.rows[0].password_hash));
  }
  if (backendMode() === 'supabase') {
    const sb = await supabaseServer();
    const { error } = await sb.auth.signInWithPassword({ email: user.email, password });
    return !error;
  }
  return false;
}

export async function portalSignOut() {
  if (backendMode() === 'local') (await cookies()).delete(LOCAL_PORTAL_COOKIE);
  if (backendMode() === 'supabase') await (await supabaseServer()).auth.signOut();
}

/** Sends a reset link (from the portal "forgot password" screen or by the owner). Never reveals whether the account exists. */
export async function portalSendReset(email: string): Promise<AuthResult> {
  const e = email.trim().toLowerCase();
  const origin = await siteOrigin();
  if (backendMode() === 'local') {
    const db = await localDb();
    const r = await db.query<{ id: string }>(
      `select u.id from auth.users u join auth.local_credentials c on c.user_id = u.id where u.email = $1`, [e]);
    if (r.rows[0]) {
      const token = await localToken(r.rows[0].id, 'reset');
      await localMail(e, 'איפוס סיסמה לפורטל RIMOV', `${origin}${BASE_PATH}/crm/portal/reset/new?token=${token}`);
    }
    return { ok: true, notice: GENERIC_SENT };
  }
  if (backendMode() === 'supabase') {
    const sb = await supabaseServer();
    const { error } = await sb.auth.resetPasswordForEmail(e, {
      redirectTo: `${origin}${BASE_PATH}/crm/portal/auth/callback?next=${encodeURIComponent('/crm/portal/reset/new')}`,
    });
    if (error?.status === 429) return { ok: false, error: 'יותר מדי בקשות. נסה שוב בעוד כמה דקות' };
    return { ok: true, notice: GENERIC_SENT };
  }
  return { ok: false, error: 'המערכת עדיין לא מחוברת' };
}

/** Sets a new password: local = with the emailed token; Supabase = in the recovery session from the link. */
export async function portalSetPassword(password: string, token: string | null): Promise<AuthResult> {
  if (password.length < 10) return { ok: false, error: 'הסיסמה צריכה לכלול לפחות 10 תווים' };
  if (backendMode() === 'local') {
    if (!token) return { ok: false, error: 'הקישור לא תקין או שפג תוקפו' };
    const db = await localDb();
    const r = await db.query<{ user_id: string; email: string }>(
      `update auth.local_tokens t set used_at = now() from auth.users u
        where t.token_sha256 = $1 and t.purpose = 'reset' and t.used_at is null and t.expires_at > now() and u.id = t.user_id
        returning t.user_id, u.email`, [sha(token)]);
    const row = r.rows[0];
    if (!row) return { ok: false, error: 'הקישור לא תקין או שפג תוקפו' };
    await db.query('update auth.local_credentials set password_hash = $2, updated_at = now() where user_id = $1', [row.user_id, await hashPassword(password)]);
    await setLocalPortalCookie({ id: row.user_id, email: row.email });
    return { ok: true, next: '/crm/portal' };
  }
  if (backendMode() === 'supabase') {
    const sb = await supabaseServer();
    const { error } = await sb.auth.updateUser({ password });
    if (error) return { ok: false, error: 'הקישור לא תקין או שפג תוקפו. בקש קישור חדש' };
    return { ok: true, next: '/crm/portal' };
  }
  return { ok: false, error: 'המערכת עדיין לא מחוברת' };
}

/** Local dev: confirms the address from the emailed link and signs the user in. */
export async function localVerifyEmail(token: string): Promise<boolean> {
  if (backendMode() !== 'local') return false;
  const db = await localDb();
  const r = await db.query<{ user_id: string; email: string }>(
    `update auth.local_tokens t set used_at = now() from auth.users u
      where t.token_sha256 = $1 and t.purpose = 'verify' and t.used_at is null and t.expires_at > now() and u.id = t.user_id
      returning t.user_id, u.email`, [sha(token)]);
  const row = r.rows[0];
  if (!row) return false;
  await db.query('update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1', [row.user_id]);
  await setLocalPortalCookie({ id: row.user_id, email: row.email });
  await localRpc(db, { role: 'authenticated', userId: row.user_id }, 'crm_portal_enroll', {});
  return true;
}

export async function localMailbox() {
  if (backendMode() !== 'local') return [];
  const db = await localDb();
  const r = await db.query<{ id: number; at: string; to_email: string; subject: string; link: string }>(
    'select id, at, to_email, subject, link from auth.local_mail order by id desc limit 30');
  return r.rows;
}
