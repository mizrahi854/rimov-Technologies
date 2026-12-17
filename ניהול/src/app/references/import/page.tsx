import type { Metadata } from 'next';
import { ImportView } from '../_components/ImportView';

export const metadata: Metadata = { title: 'ייבוא מאינסטגרם' };

export default function ImportPage() {
  return <ImportView />;
}
