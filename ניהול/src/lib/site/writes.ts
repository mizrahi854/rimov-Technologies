import { BASE_PATH } from '@/config/base-path';
import type { ActionResult } from '@/lib/types';

/**
 * Site writes for work that takes several steps, over plain requests. A server action answered by a newer version of the
 * app makes Next.js reload the page, so publishing an update used to stop an upload or a send in the middle.
 */
export type SiteWrites = Pick<typeof import('@/app/site/actions'), 'getItem' | 'saveItem' | 'publishItem' | 'requestSiteUpload' | 'registerMedia' | 'discardSiteUpload'>;

const call = (op: keyof SiteWrites) => async (...args: unknown[]): Promise<ActionResult<unknown>> => {
  try {
    const res = await fetch(`${BASE_PATH}/api/admin/site-write`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op, args }) });
    if (res.ok) return (await res.json()) as ActionResult<unknown>;
    return res.status === 401
      ? { ok: false, code: 'unauthorized', error: 'צריך להתחבר שוב. פתח את המערכת בלשונית חדשה, התחבר ונסה שוב.' }
      : { ok: false, code: 'unavailable', error: 'השרת לא זמין כרגע. אפשר לנסות שוב.' };
  } catch {
    return { ok: false, code: 'unavailable', error: 'אין חיבור לשרת. אפשר לנסות שוב.' };
  }
};

export const siteWrites = {
  getItem: call('getItem'), saveItem: call('saveItem'), publishItem: call('publishItem'),
  requestSiteUpload: call('requestSiteUpload'), registerMedia: call('registerMedia'), discardSiteUpload: call('discardSiteUpload'),
} as SiteWrites;
