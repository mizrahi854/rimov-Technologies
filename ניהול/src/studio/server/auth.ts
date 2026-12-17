import 'server-only';
import { NextResponse } from 'next/server';
import { backendMode } from '@/server/env';
import { DbError, getUser, rpc, type SessionUser } from '@/server/session';

/** Same rule as the internal pages: a signed-in studio user, never a client-portal login. */
export async function studioUser(): Promise<SessionUser | null> {
  if (backendMode() === 'unconfigured') return null;
  const user = await getUser();
  if (!user) return null;
  try {
    const who = await rpc<{ kind: string }>('crm_whoami');
    if (who?.kind === 'portal') return null;
  } catch (e) {
    if (!(e instanceof DbError)) throw e;
  }
  return user;
}

export const unauthorized = () => NextResponse.json({ error: 'unauthorized' }, { status: 401 });
export const bad = (error: string, status = 400) => NextResponse.json({ error }, { status });
