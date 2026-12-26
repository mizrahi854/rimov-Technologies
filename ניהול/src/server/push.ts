import 'server-only';
import { sendNotification } from 'web-push';
import { BASE_PATH } from '@/config/base-path';
import { anonRpc } from './session';

interface Claim { kind: 'lead' | 'test' | 'portal' | 'reminder'; title: string | null; path: string | null; reminderId?: string | null; leadId: string | null; name: string | null; message: string; subs: { endpoint: string; p256dh: string; auth: string }[] }

export const pushKey = () => process.env.VAPID_PUBLIC_KEY || null;

/** Claims a one-time token and sends its notification to every connected device. Null: unknown or already used. */
export async function deliver(token: string): Promise<{ sent: number; failed: number } | null> {
  const publicKey = process.env.VAPID_PUBLIC_KEY, privateKey = process.env.VAPID_PRIVATE_KEY;
  if (!publicKey || !privateKey) throw new Error('push keys missing');
  const c = await anonRpc<Claim | null>('push_claim', { p_token: token });
  if (!c) return null;
  const payload = JSON.stringify(c.kind === 'test'
    ? { title: 'ההתראות עובדות', body: 'ככה זה ייראה כשנכנס ליד חדש', url: `${BASE_PATH}/crm/leads`, tag: 'test' }
    : c.kind === 'portal' ? { title: c.title ?? 'עדכון מהפורטל', body: c.message, url: `${BASE_PATH}${c.path ?? '/crm'}`, tag: `portal-${token.slice(0, 12)}` }
    : c.kind === 'reminder'
    ? { title: `תזכורת: ${c.name ?? ''}`, body: c.message, url: `${BASE_PATH}/crm/tasks`, tag: `reminder-${c.reminderId}` }
    : { title: `ליד חדש${c.name ? `: ${c.name}` : ''}`, body: c.message, url: `${BASE_PATH}/crm/leads?open=${c.leadId}`, tag: `lead-${c.leadId}` });
  const dead: string[] = [];
  let sent = 0;
  await Promise.all(c.subs.map(async (s) => {
    try {
      await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,
        { vapidDetails: { subject: 'https://rimov-technologies.com', publicKey, privateKey }, TTL: 86_400, urgency: 'high', timeout: 8000 });
      sent++;
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) dead.push(s.endpoint); // the device disconnected
      console.error('push failed', new URL(s.endpoint).host, status ?? (e as Error).name);
    }
  }));
  await anonRpc('push_finish', { p_token: token, p_sent: sent, p_dead: dead });
  return { sent, failed: c.subs.length - sent };
}
