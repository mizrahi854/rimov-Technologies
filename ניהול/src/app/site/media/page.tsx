import type { Metadata } from 'next';
import { listMedia } from '../actions';
import { MediaLibrary } from '../_components/MediaLibrary';

export const metadata: Metadata = { title: 'ספריית מדיה' };
export const dynamic = 'force-dynamic';

export default async function MediaPage() {
  const r = await listMedia();
  return <MediaLibrary initial={r.ok ? r.data : []} error={r.ok ? null : r.error} />;
}
