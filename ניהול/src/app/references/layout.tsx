import { requireInternal } from '@/server/guard';

export default async function ReferencesLayout({ children }: { children: React.ReactNode }) {
  await requireInternal('/references');
  return children;
}
