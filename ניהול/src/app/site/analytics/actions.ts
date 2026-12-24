'use server';

import type { ActionResult } from '@/lib/types';
import {
  isDay, type AnalyticsSettings, type Behavior, type Devices, type Filters, type Funnel, type Live, type Options, type Overview, type PageDetail, type PageRow, type Report, type Sources,
} from '@/lib/site/analytics';
import { DbError, rpc } from '@/server/session';

const ERR: Record<string, string> = {
  unauthorized: 'אין לך הרשאה לראות את האנליטיקה',
  invalid: 'טווח התאריכים או הסינון לא תקינים',
  unavailable: 'השרת לא זמין כרגע. אפשר לנסות שוב בעוד רגע',
};

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    const code = e instanceof DbError ? e.code : 'unavailable';
    if (!(e instanceof DbError)) console.error('[analytics action] unexpected error');
    return { ok: false, code, error: ERR[code] ?? ERR.unavailable! };
  }
}

const txt = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/[\u0000-\u001F]/g, '').trim().slice(0, n) : '');
function range(f: Filters) {
  if (!isDay(f.from) || !isDay(f.to) || f.from > f.to) throw new DbError('invalid');
  return { p_from: f.from, p_to: f.to };
}
function filt(f: Filters) {
  return { p_f: { channel: txt(f.channel, 30), campaign: txt(f.campaign, 80), landing: txt(f.landing, 200), device: txt(f.device, 12) } };
}
const args = (f: Filters) => ({ ...range(f), ...filt(f) });

export async function analyticsOverview(f: Filters) { return run(() => rpc<Overview>('analytics_overview', args(f))); }
export async function analyticsDevices(f: Filters) { return run(() => rpc<Devices>('analytics_devices', args(f))); }
export async function markDevice(id: string, excluded: boolean, label: string | null = null, auto = false) {
  return run(() => {
    if (!/^[\w-]{8,64}$/.test(id)) throw new DbError('invalid');
    return rpc('analytics_device_mark', { p_visitor: id, p_excluded: !!excluded, p_label: label ? txt(label, 60) : null, p_auto: !!auto });
  });
}
export async function analyticsLive() { return run(() => rpc<Live>('analytics_live', { p_limit: 40 })); }
export async function analyticsPages(f: Filters) { return run(() => rpc<PageRow[]>('analytics_pages', args(f))); }
export async function analyticsPageDetail(path: string, f: Filters) {
  return run(() => {
    const p = txt(path, 200);
    if (!p.startsWith('/')) throw new DbError('invalid');
    return rpc<PageDetail>('analytics_page_detail', { p_path: p, ...args(f) });
  });
}
export async function analyticsBehavior(f: Filters) { return run(() => rpc<Behavior>('analytics_behavior', args(f))); }
export async function analyticsFunnel(f: Filters) { return run(() => rpc<Funnel>('analytics_funnel', args(f))); }
export async function analyticsSources(f: Filters) { return run(() => rpc<Sources>('analytics_sources', args(f))); }
export async function analyticsOptions() { return run(() => rpc<Options>('analytics_options')); }
export async function analyticsReport(f: Filters, group: string) {
  return run(() => rpc<Report>('analytics_report', { ...args(f), p_group: ['day', 'week', 'month'].includes(group) ? group : 'day' }));
}
export async function analyticsSettings() { return run(() => rpc<AnalyticsSettings>('analytics_settings_get')); }
export async function saveAnalyticsSettings(retentionDays: number, businessType: string) {
  return run(() => {
    const d = Math.round(Number(retentionDays));
    if (!(d >= 30 && d <= 1825)) throw new DbError('invalid');
    return rpc<AnalyticsSettings>('analytics_settings_set', { p_retention: d, p_business: txt(businessType, 20) });
  });
}
export async function purgeAnalytics(before: string | null, all: boolean) {
  return run(() => {
    if (!all && !isDay(before)) throw new DbError('invalid');
    return rpc<{ events: number; sessions: number }>('analytics_purge', { p_before: all ? null : before, p_all: all });
  });
}
