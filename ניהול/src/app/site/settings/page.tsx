import type { Metadata } from 'next';
import { GLOBAL_DOCS } from '@/lib/site/content';
import { getDoc } from '../actions';
import { SettingsEditor } from '../_components/SettingsEditor';

export const metadata: Metadata = { title: 'הגדרות האתר' };
export const dynamic = 'force-dynamic';

const KEYS = Object.keys(GLOBAL_DOCS) as (keyof typeof GLOBAL_DOCS)[];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const key = KEYS.includes(tab as (typeof KEYS)[number]) ? (tab as (typeof KEYS)[number]) : 'settings';
  const d = await getDoc(key);
  if (!d.ok) return <div className="err" role="alert">{d.error}</div>;
  return <SettingsEditor key={key} tab={key} initial={d.data} />;
}
