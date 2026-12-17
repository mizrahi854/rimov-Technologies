import 'server-only';
import { redirect } from 'next/navigation';
import { backendMode } from './env';
import { DbError, getUser, rpc } from './session';

export async function requireUser(next = '/') {
  if (backendMode() === 'unconfigured') redirect('/setup');
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/**
 * Internal systems (hub, references, site admin, CRM) are for the studio only.
 * A client portal login is sent to its portal even when it holds a valid session.
 * If the CRM migration is not on this database yet, crm_whoami is missing: fall back to
 * the existing checks instead of locking the owner out.
 */
export async function requireInternal(next = '/') {
  const user = await requireUser(next);
  try {
    const who = await rpc<{ kind: string }>('crm_whoami');
    if (who?.kind === 'portal') redirect('/crm/portal');
  } catch (e) {
    if (!(e instanceof DbError)) throw e;
  }
  return user;
}

/** The agreements area is for the studio owner only (not staff, not a client portal login). */
export async function requireOwner(next = '/') {
  const user = await requireInternal(next);
  const who = await rpc<{ kind: string }>('crm_whoami').catch(() => null);
  if (who?.kind !== 'owner') redirect('/');
  return user;
}
