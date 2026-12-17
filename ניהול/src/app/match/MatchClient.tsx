'use client';

import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { QuizRunner } from '@/components/site/QuizRunner';
import type { Quiz } from '@/lib/site/quiz';

async function post(body: unknown) {
  const res = await fetch(`${BASE_PATH}/api/site/quiz`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return (await res.json().catch(() => ({ ok: false, error: 'אין חיבור. נסו שוב' }))) as { ok: boolean; error?: string; session?: string; token?: string };
}

export function MatchClient({ quiz }: { quiz: Quiz }) {
  const session = useRef<Promise<string | null> | null>(null);
  const router = useRouter();
  return (
    <QuizRunner
      quiz={quiz}
      onStart={() => {
        session.current = post({ action: 'start' }).then((r) => r.session ?? null).catch(() => null);
      }}
      onSubmit={async (answers) => {
        const s = session.current ? await session.current : null;
        const r = await post({ action: 'submit', session: s, answers }).catch(() => ({ ok: false, error: 'אין חיבור. נסו שוב' }));
        return r.ok && 'token' in r ? { ok: true, token: r.token } : { ok: false, error: r.error ?? 'השמירה נכשלה. נסו שוב' };
      }}
      onResultAction={(_r, token) => {
        if (token) router.push(`/d/${token}`);
      }}
    />
  );
}
