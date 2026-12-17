import type { Metadata } from 'next';
import type { Client } from '@/lib/crm/types';
import { vaultList, vaultStatus } from '@/server/crm-vault';
import { load } from '../../_lib/load';
import { message } from '../../_lib/run';
import { VaultView } from './VaultView';

export const metadata: Metadata = { title: 'כספת', referrer: 'no-referrer' };
export const dynamic = 'force-dynamic';

export default async function VaultPage() {
  let status: Awaited<ReturnType<typeof vaultStatus>>;
  try { status = await vaultStatus(); } catch (e) { return <div className="alert alert--err" role="alert">{message(e)}</div>; }
  let items: Awaited<ReturnType<typeof vaultList>> = [];
  if (status.unlocked) { try { items = await vaultList(); } catch { status = { ...status, unlocked: false }; } }
  const c = await load<Client[]>('crm_clients_list', {});
  return <VaultView status={status} items={items} clients={c.ok ? c.data.map((x) => ({ id: x.id, name: x.name })) : []} />;
}
