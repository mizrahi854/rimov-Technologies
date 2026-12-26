'use server';

import { anonRpc, DbError } from '@/server/session';

const TOKEN = /^[0-9a-f]{32}$/;
type R = { ok: true } | { ok: false; error: string };
async function send(fn: () => Promise<unknown>): Promise<R> {
  try {
    await fn();
    return { ok: true };
  } catch (e) {
    const c = e instanceof DbError ? e.code : '';
    return { ok: false, error: c === 'invalid' ? 'חסר משהו. אפשר לבדוק את השדות ולנסות שוב.' : c === 'not_found' ? 'הקישור כבר לא פעיל.' : c === 'rate_limited' ? 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד דקה.' : 'השליחה לא הצליחה. התשובות נשמרו כאן, אפשר לנסות שוב.' };
  }
}

export async function submitBrief(token: string, answers: Record<string, string>): Promise<R> {
  return send(async () => {
    if (!TOKEN.test(token) || !answers || typeof answers !== 'object') throw new DbError('invalid');
    const clean = Object.fromEntries(Object.entries(answers).slice(0, 60).map(([k, v]) => [k.slice(0, 40), String(v ?? '').slice(0, 3000)]));
    await anonRpc('crm_brief_public_submit', { p_token: token, p_answers: clean });
  });
}
export async function submitReview(token: string, d: { name: string; role: string; quote: string; consent: boolean }): Promise<R> {
  return send(async () => {
    if (!TOKEN.test(token)) throw new DbError('invalid');
    await anonRpc('crm_review_public_submit', { p_token: token, p_name: String(d.name).slice(0, 60), p_role: String(d.role).slice(0, 80), p_quote: String(d.quote).slice(0, 600), p_consent: d.consent === true });
  });
}
export async function quoteSeen(token: string): Promise<void> {
  if (typeof token === 'string' && TOKEN.test(token)) await anonRpc('crm_quote_public_seen', { p_token: token }).catch(() => null);
}
