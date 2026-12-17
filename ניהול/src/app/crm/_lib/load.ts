import 'server-only';
import { notFound } from 'next/navigation';
import type { RpcArgs } from '@/server/db/pglite';
import { DbError, rpc } from '@/server/session';
import { message } from './run';

export type Loaded<T> = { ok: true; data: T } | { ok: false; error: string };

/** Reads for server components: a missing / forbidden item is a 404, other errors render in place. */
export async function load<T>(fn: string, args: RpcArgs = {}, opts: { notFoundOn404?: boolean } = {}): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await rpc<T>(fn, args) };
  } catch (e) {
    if (opts.notFoundOn404 && e instanceof DbError && e.code === 'not_found') notFound();
    return { ok: false, error: message(e) };
  }
}
