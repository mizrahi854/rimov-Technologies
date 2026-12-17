import { NextResponse, type NextRequest } from 'next/server';
import { anonRpc, DbError } from '@/server/session';
import { backendMode } from '@/server/env';
import { normalizeInput } from '@/server/normalize';
import { extractTitle } from '@/lib/instagram';
import { fingerprintFor } from '@/server/visual-hash';

export const dynamic = 'force-dynamic';

/**
 * Apple Shortcuts ingest: POST with `Authorization: Bearer <token>`.
 * Body: JSON { input | url | text }, form data, or plain text.
 * The token can only add an item to its owner's pending queue.
 * Nothing about the request (headers, token, body) is logged.
 */
type Status = 'saved' | 'exists' | 'unsupported' | 'unauthorized' | 'rate_limited' | 'failed';

const MESSAGES: Record<Status, string> = {
  saved: 'נשמר לממתינים',
  exists: 'הסרטון הזה כבר קיים ב־RIMOV',
  unsupported: 'הקישור לא נתמך',
  unauthorized: 'הטוקן לא תקף. צור טוקן חדש בהגדרות RIMOV',
  rate_limited: 'יותר מדי שמירות בדקה. נסה שוב בעוד רגע',
  failed: 'השמירה נכשלה. נסה שוב',
};
const HTTP: Record<Status, number> = { saved: 201, exists: 200, unsupported: 422, unauthorized: 401, rate_limited: 429, failed: 503 };

function reply(status: Status, detail?: string) {
  return NextResponse.json(
    { status, message: detail ?? MESSAGES[status] },
    { status: HTTP[status], headers: { 'Cache-Control': 'no-store' } },
  );
}

// Best-effort throttle for bad tokens per client address (per server instance).
const failures = new Map<string, { n: number; t: number }>();
function tooManyFailures(ip: string) {
  const f = failures.get(ip);
  return !!f && Date.now() - f.t < 10 * 60_000 && f.n >= 20;
}
function noteFailure(ip: string) {
  const f = failures.get(ip);
  if (!f || Date.now() - f.t > 10 * 60_000) failures.set(ip, { n: 1, t: Date.now() });
  else f.n++;
  if (failures.size > 5000) failures.clear();
}

async function readInput(req: NextRequest): Promise<string> {
  const type = req.headers.get('content-type') ?? '';
  const raw = (await req.text()).slice(0, 20_000);
  if (type.includes('application/json')) {
    try {
      const body = JSON.parse(raw) as Record<string, unknown>;
      const parts = [body.input, body.url, body.text, body.URL, body.Text].flat().filter((v) => typeof v === 'string');
      return parts.join('\n');
    } catch {
      return '';
    }
  }
  if (type.includes('application/x-www-form-urlencoded')) {
    const p = new URLSearchParams(raw);
    const fields = [p.get('input'), p.get('url'), p.get('text')].filter(Boolean).join('\n');
    if (fields) return fields;
    // Body sent as form type without a field name (e.g. a bare URL).
    try {
      return decodeURIComponent(raw.replace(/\+/g, ' '));
    } catch {
      return raw;
    }
  }
  return raw;
}

export async function POST(req: NextRequest) {
  if (backendMode() === 'unconfigured') return reply('failed', 'השרת עדיין לא מחובר למסד נתונים');

  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (tooManyFailures(ip)) return reply('rate_limited');

  const auth = req.headers.get('authorization') ?? '';
  const token = /^Bearer\s+(\S{20,200})$/i.exec(auth)?.[1];
  if (!token) {
    noteFailure(ip);
    return reply('unauthorized');
  }

  const input = await readInput(req);
  const norm = await normalizeInput(input);
  if (!norm.ok) {
    return reply('unsupported', norm.reason === 'share_unresolved' ? 'לא הצלחנו לפתוח את קישור השיתוף. באינסטגרם או בטיקטוק בחר ״העתק קישור״' : undefined);
  }

  try {
    const res = await anonRpc<{ status: 'created' | 'exists' | 'unauthorized' | 'rate_limited'; match?: 'link' | 'visual' }>('ref_ingest_with_token', {
      p_token: token,
      p_content_key: norm.link.contentKey,
      p_kind: norm.link.kind,
      p_url: norm.link.url,
      p_title: extractTitle(input),
      p_visual_hash: await fingerprintFor(norm.link),
    });
    if (res.status === 'unauthorized') noteFailure(ip);
    if (res.status === 'exists' && res.match === 'visual') return reply('exists', 'הסרטון הזה כבר קיים ב־RIMOV (מקישור אחר)');
    return reply(res.status === 'created' ? 'saved' : res.status);
  } catch (e) {
    console.error('[ingest] failed:', e instanceof DbError ? e.code : 'unknown');
    return reply('failed');
  }
}

export function GET() {
  return NextResponse.json({ status: 'failed', message: 'השתמש ב־POST' }, { status: 405 });
}
