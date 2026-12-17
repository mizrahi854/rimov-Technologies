'use client';

import { BASE_PATH } from '@/config/base-path';
import { DemoView, type DemoProps } from '@/components/site/DemoView';

export function DemoClient(props: Omit<DemoProps, 'onRequestCall'> & { token: string }) {
  return (
    <DemoView
      {...props}
      onRequestCall={async (data) => {
        try {
          const res = await fetch(`${BASE_PATH}/api/site/lead`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ...data, demoToken: props.token }),
          });
          const r = (await res.json()) as { ok: boolean; error?: string };
          return r.ok ? { ok: true } : { ok: false, error: r.error ?? 'השליחה נכשלה' };
        } catch {
          return { ok: false, error: 'אין חיבור. נסו שוב' };
        }
      }}
    />
  );
}
