import 'server-only';
import { createHash } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { anonRpc } from './session';

/** Shared helpers for the public site endpoints (no login). Nothing about the request is logged. */
export function clientBucket(req: NextRequest, scope: string) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'local';
  const salt = process.env.RIMOV_RATE_SALT || 'rimov-site';
  return `${scope}:${createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 32)}`;
}

/** True when this client is still under `limit` requests a minute for `scope`. */
export async function allow(req: NextRequest, scope: string, limit: number) {
  try {
    return await anonRpc<boolean>('site_rate_hit', { p_bucket: clientBucket(req, scope), p_limit: limit });
  } catch {
    return true; // never block real people because the limiter is down
  }
}

export function json(body: unknown, status = 200, cache = 'no-store') {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': cache } });
}

export async function readJson(req: NextRequest, max = 40_000): Promise<Record<string, unknown> | null> {
  const raw = (await req.text()).slice(0, max + 1);
  if (raw.length > max) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
