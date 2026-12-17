import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { DbError, getUser, rpc } from '@/server/session';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow, noarchive' };

export function jsonResponse(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: HEADERS });
}
export const fail = (status: number, error: string, code?: string) => jsonResponse({ ok: false, error, ...(code ? { code } : {}) }, status);

export function privateHeaders(extra: Record<string, string> = {}) {
  return { ...HEADERS, ...extra };
}

/** Maps a failed SQL call to an HTTP answer in Hebrew, without leaking internals. */
export function dbFail(e: unknown) {
  if (e instanceof DbError) {
    switch (e.code) {
      case 'unauthorized': return fail(403, 'אין הרשאה לפעולה הזו', 'forbidden');
      case 'not_found': return fail(404, 'הפריט לא נמצא', e.hint ?? 'not_found');
      case 'conflict':
        if (e.hint === 'content_changed') return fail(409, 'הנוסח השתנה, רענן את הדף', 'content_changed');
        if (e.hint === 'superseded') return fail(409, 'ההסכם עודכן — בקש קישור חדש', 'superseded');
        if (e.hint === 'closed') return fail(409, 'ההסכם כבר סגור לחתימה', 'closed');
        return fail(409, 'המצב השתנה בינתיים. רענן את הדף ונסה שוב', e.hint ?? 'conflict');
      case 'invalid': {
        const msg: Record<string, string> = {
          name: 'צריך למלא שם מלא', company: 'צריך למלא שם עסק או חברה', email: 'כתובת המייל לא תקינה', signature: 'החתימה לא תקינה — נסה לחתום שוב',
          no_change: 'לא בוצע שום שינוי בנוסח',
        };
        return fail(422, (e.hint && msg[e.hint]) || 'הנתונים לא תקינים', e.hint ?? 'invalid');
      }
      case 'rate_limited': return fail(429, 'יותר מדי ניסיונות. נסה שוב בעוד רגע', 'rate_limited');
      case 'exists': return fail(409, 'כבר קיים', 'exists');
    }
  }
  console.error('[agreements] unexpected failure:', e instanceof Error ? e.message : 'unknown');
  return fail(503, 'השרת לא זמין כרגע. נסה שוב', 'unavailable');
}

/** Owner-only guard for the admin API: 401 without a session, 403 for any non-owner login. */
export async function requireOwnerApi(): Promise<Response | null> {
  const user = await getUser();
  if (!user) return fail(401, 'צריך להתחבר', 'unauthenticated');
  try {
    const who = await rpc<{ kind: string }>('crm_whoami');
    if (who?.kind !== 'owner') return fail(403, 'אין הרשאה לפעולה הזו', 'forbidden');
  } catch (e) {
    return dbFail(e);
  }
  return null;
}

export async function readBody(req: NextRequest, max: number): Promise<Record<string, unknown> | null> {
  const raw = await req.text();
  if (raw.length > max) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const HASH = /^[0-9a-f]{64}$/;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
