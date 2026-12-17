import type { Metadata } from 'next';
import { getSummary } from '../actions';
import { DuplicatesView } from '../_components/DuplicatesView';

export const metadata: Metadata = { title: 'כפילויות' };
export const dynamic = 'force-dynamic';

export default async function DuplicatesPage() {
  const sum = await getSummary();
  return <DuplicatesView initialPending={sum.ok ? sum.data.pending : 0} />;
}
