'use server';

import { run } from '@/app/crm/_lib/run';
import { deliver } from '@/server/push';
import { DbError, rpc } from '@/server/session';

const s = (v: unknown, n: number) => { if (typeof v !== 'string' || !v || v.length > n) throw new DbError('invalid'); return v; };

export async function savePush(d: { endpoint: string; p256dh: string; auth: string; label: string }) {
  return run(() => rpc('push_save', { p_endpoint: s(d.endpoint, 1000), p_p256dh: s(d.p256dh, 200), p_auth: s(d.auth, 100), p_label: s(d.label, 60) }));
}
export async function removePush(endpoint: string) {
  return run(() => rpc('push_remove', { p_endpoint: s(endpoint, 1000) }));
}
export async function knownPush(endpoint: string) {
  return run(() => rpc<boolean>('push_known', { p_endpoint: s(endpoint, 1000) }));
}
export async function testPush() {
  return run(async () => {
    const r = await deliver(await rpc<string>('push_test'));
    if (!r?.sent) throw new DbError('unavailable');
    return r.sent;
  });
}
