import { Suspense } from 'react';
import { LoadingView } from '../../_components/LoadingView';

export default function Loading() {
  return <Suspense><LoadingView category /></Suspense>;
}
