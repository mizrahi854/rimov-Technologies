'use client';

import { useEffect, useRef, useState } from 'react';
import { renderPreview } from '../_lib/api';
import type { Comp } from '../_lib/types';

// At most three preview renders at a time, so a gallery of six does not hammer the server.
let running = 0;
const waiting: (() => void)[] = [];
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  if (running >= 3) await new Promise<void>((r) => waiting.push(r));
  running++;
  try {
    return await fn();
  } finally {
    running--;
    waiting.shift()?.();
  }
}

/** Server-rendered preview of a composition; updates (debounced) as slots or crops change. */
export function useMockupPreview(jobId: string, comp: Comp | null, debounce = 280) {
  const [state, setState] = useState<{ url: string | null; loading: boolean; error: boolean }>({ url: null, loading: !!comp, error: false });
  const urlRef = useRef<string | null>(null);
  const key = comp ? JSON.stringify([comp.templateId, comp.slots, comp.background, comp.backdrop]) : '';

  useEffect(() => {
    if (!comp) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setState((s) => ({ ...s, loading: true, error: false }));
      try {
        const blob = await slot(() => renderPreview(jobId, comp, ctrl.signal));
        if (ctrl.signal.aborted) return;
        const next = URL.createObjectURL(blob);
        const prev = urlRef.current;
        urlRef.current = next;
        setState({ url: next, loading: false, error: false });
        if (prev) setTimeout(() => URL.revokeObjectURL(prev), 800);
      } catch {
        if (!ctrl.signal.aborted) setState((s) => ({ ...s, loading: false, error: true }));
      }
    }, debounce);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
    // `comp` is represented by `key`; re-running on object identity would re-render needlessly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId, key, debounce]);

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  return state;
}
