import 'server-only';
import { cookies } from 'next/headers';
import { cache } from 'react';
import { localRpc, type RpcArgs } from './db/pglite';
import { backendMode, isEmailAllowed } from './env';
import { LOCAL_COOKIE, localDb, verifyLocalSession } from './local';
import { supabaseAnon, supabaseServer } from './supabase';

export interface SessionUser {
  id: string;
  email: string;
}

export type DbErrorCode = 'unauthorized' | 'not_found' | 'exists' | 'invalid' | 'unavailable' | 'conflict' | 'rate_limited';

export class DbError extends Error {
  /** Machine-readable reason from the SQL function (e.g. "approval_required"), when it set one. */
  constructor(public code: DbErrorCode, public hint: string | null = null) {
    super(code);
  }
}

export function mapError(e: unknown): DbError {
  const err = e as { code?: string; message?: string; hint?: string };
  const code = err?.code ?? '';
  const hint = typeof err?.hint === 'string' && /^[a-z_:,.0-9]{1,200}$/.test(err.hint) ? err.hint : null;
  if (code === '42501' || code === 'PGRST301') return new DbError('unauthorized', hint);
  if (code === 'P0002') return new DbError('not_found', hint);
  if (code === '23505') return new DbError('exists', hint);
  if (code === 'CF409') return new DbError('conflict', hint);
  if (code === 'RL429') return new DbError('rate_limited', hint);
  if (code === '22023' || code === '23514' || code === '22P02' || code === '23503' || code === '23502' || code === '22007' || code === '22008')
    return new DbError('invalid', hint);
  return new DbError('unavailable', hint);
}

export const getUser = cache(async (): Promise<SessionUser | null> => {
  const mode = backendMode();
  if (mode === 'local') {
    const store = await cookies();
    return verifyLocalSession(store.get(LOCAL_COOKIE)?.value);
  }
  if (mode === 'supabase') {
    // getClaims verifies the session JWT locally (asymmetric keys, JWKS cached in
    // memory), so a page no longer waits on a round trip to the Auth server.
    const sb = await supabaseServer();
    const { data } = await sb.auth.getClaims();
    const c = data?.claims;
    const email = typeof c?.email === 'string' ? c.email : '';
    if (!c?.sub || !email || !isEmailAllowed(email)) return null;
    return { id: c.sub, email };
  }
  return null;
});

/** Call a ref_* SQL function as the signed-in user. RLS applies in both backends. */
export async function rpc<T>(fn: string, args: RpcArgs = {}): Promise<T> {
  const user = await getUser();
  if (!user) throw new DbError('unauthorized');
  try {
    if (backendMode() === 'local') {
      return await localRpc<T>(await localDb(), { role: 'authenticated', userId: user.id }, fn, args);
    }
    const sb = await supabaseServer();
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw error;
    return data as T;
  } catch (e) {
    if (e instanceof DbError) throw e;
    throw mapError(e);
  }
}

/** Anonymous call: the iPhone ingest endpoint and the public site endpoints. */
export type AnonFn =
  | 'ref_ingest_with_token'
  | 'crm_expense_ingest'
  | 'site_rate_hit'
  | 'site_public_content'
  | 'site_public_quiz'
  | 'site_public_quiz_start'
  | 'site_public_quiz_submit'
  | 'site_public_demo'
  | 'site_public_lead'
  | 'crm_calendar_feed'
  | 'crm_reviews_public'
  | 'crm_review_visit'
  | 'crm_review_submit'
  | 'crm_monitor_claim'
  | 'crm_monitor_report'
  | 'crm_monitor_targets_with_token'
  | 'crm_monitor_record_with_token'
  | 'app_pin_attempt'
  | 'app_pin_forget'
  | 'agreement_public_get'
  | 'agreement_public_sign'
  | 'agreement_pdf_claim_token'
  | 'agreement_pdf_fetch_token'
  | 'agreement_pdf_store'
  | 'agreement_pdf_fail'
  | 'crm_brief_public_get'
  | 'crm_brief_public_submit'
  | 'crm_review_public_get'
  | 'crm_review_public_submit'
  | 'push_claim'
  | 'push_finish' | 'crm_quote_public_get' | 'crm_quote_public_seen';
export async function anonRpc<T>(fn: AnonFn, args: RpcArgs = {}): Promise<T> {
  try {
    if (backendMode() === 'local') return await localRpc<T>(await localDb(), { role: 'anon' }, fn, args);
    const { data, error } = await supabaseAnon().rpc(fn, args);
    if (error) throw error;
    return data as T;
  } catch (e) {
    throw mapError(e);
  }
}
