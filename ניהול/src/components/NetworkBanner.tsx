'use client';

import { WifiOff } from 'lucide-react';
import { useSyncExternalStore } from 'react';

function subscribe(cb: () => void) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

/** Clear network state for the installed app. Nothing is cached offline on purpose. */
export function NetworkBanner() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  if (online) return null;
  return (
    <div className="net" role="status">
      <WifiOff size={16} strokeWidth={1.75} aria-hidden />
      <span>אין חיבור לרשת. פעולות לא יישמרו עד שהחיבור יחזור.</span>
    </div>
  );
}
