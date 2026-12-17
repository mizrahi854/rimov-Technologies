import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import type { PortalMe } from '@/lib/crm/types';
import { getPortalUser, portalRpc } from '@/server/portal-auth';
import { DbError } from '@/server/session';

/** The signed-in portal account and the business it is currently looking at. */
export const portalContext = cache(async () => {
  if (!(await getPortalUser())) redirect('/crm/portal/login');
  let me: PortalMe | null = null;
  try {
    me = await portalRpc<PortalMe | null>('crm_portal_me');
    if (!me) {
      await portalRpc('crm_portal_enroll');
      me = await portalRpc<PortalMe | null>('crm_portal_me');
    }
  } catch (e) {
    if (e instanceof DbError && e.hint === 'internal') return { me: null, client: null, internal: true as const };
    throw e;
  }
  const wanted = (await cookies()).get('rimov_portal_client')?.value;
  const client = me?.clients.find((c) => c.clientId === wanted) ?? me?.clients[0] ?? null;
  return { me, client, internal: false as const };
});

export async function portalClient() {
  const ctx = await portalContext();
  if (!ctx.client) redirect('/crm/portal');
  return ctx.client;
}
