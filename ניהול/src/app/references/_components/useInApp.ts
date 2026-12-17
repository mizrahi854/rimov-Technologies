'use client';

import { useSyncExternalStore } from 'react';

/** True inside the RIMOV iPhone app (its user agent includes "RIMOVApp/"). Server render: false. */
export function useInApp() {
  return useSyncExternalStore(
    () => () => {},
    () => navigator.userAgent.includes('RIMOVApp/'),
    () => false,
  );
}

/** Asks the iPhone app to play an Instagram link in its in-app viewer. */
export const watchHref = (url: string) => `rimov-app://watch?u=${encodeURIComponent(url)}`;
