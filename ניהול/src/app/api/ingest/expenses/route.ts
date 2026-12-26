import { NextResponse, type NextRequest } from 'next/server';
import { anonRpc, DbError } from '@/server/session';
import { backendMode } from '@/server/env';
import { parseExpense } from '@/lib/crm/expense';

export const dynamic = 'force-dynamic';

/**
 * Invoices from the owner's Gmail script: POST with `Authorization: Bearer <token>`, one attachment per call.
 * The token can only add a pending expense. Nothing about the request is logged.
 */
const HTTP = { created: 201, exists: 200, unauthorized: 401, rate_limited: 429, invalid: 422, failed: 503 } as const;
const reply = (status: keyof typeof HTTP) => NextResponse.json({ status }, { status: HTTP[status], headers: { 'Cache-Control': 'no-store' } });

export async function POST(req: NextRequest) {
  if (backendMode() === 'unconfigured') return reply('failed');
  const token = /^Bearer\s+(\S{32,200})$/i.exec(req.headers.get('authorization') ?? '')?.[1];
  if (!token) return reply('unauthorized');
  if (Number(req.headers.get('content-length') ?? 0) > 4_400_000) return reply('invalid');
  const data = parseExpense(await req.json().catch(() => null));
  if (!data) return reply('invalid');
  try {
    const res = await anonRpc<{ status: 'created' | 'exists' | 'unauthorized' | 'rate_limited' }>('crm_expense_ingest', { p_token: token, p_data: data });
    return reply(res.status);
  } catch (e) {
    console.error('[expenses] failed:', e instanceof DbError ? e.code : 'unknown');
    return reply(e instanceof DbError && e.code === 'invalid' ? 'invalid' : 'failed');
  }
}
