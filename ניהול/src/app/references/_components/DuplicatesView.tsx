'use client';

import { CircleCheck, RotateCw, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { RefItem } from '@/lib/types';
import { findDuplicates } from '../actions';
import { DeleteItemSheet } from './DeleteItemSheet';
import { Cover, kindLabel } from './Preview';
import { Shell } from './Shell';
import { Toast, useToast } from './ui';

type Load =
  | { state: 'scanning'; checked: number }
  | { state: 'error'; error: string }
  | { state: 'ready'; groups: RefItem[][]; incomplete: number };

/**
 * The same video saved more than once (a repost has a different link but the same
 * cover). Each group keeps its oldest item marked as the original; copies can be deleted.
 */
export function DuplicatesView({ initialPending }: { initialPending: number }) {
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ state: 'scanning', checked: 0 });
  const [toDelete, setToDelete] = useState<RefItem | null>(null);
  const [pending, setPending] = useState(initialPending);
  const { toast, show, hide } = useToast();
  const run = useRef(0);

  const scan = useCallback(async () => {
    const id = ++run.current;
    let checked = 0;
    // Each call fingerprints one batch of covers; loop until all are checked.
    for (let round = 0; round < 30; round++) {
      const r = await findDuplicates();
      if (id !== run.current) return;
      if (!r.ok) return setLoad({ state: 'error', error: r.error });
      if (r.data.unchecked === 0 || round === 29) return setLoad({ state: 'ready', groups: r.data.groups, incomplete: r.data.incomplete });
      checked += 24;
      setLoad({ state: 'scanning', checked });
    }
  }, []);

  useEffect(() => {
    const r = run;
    const t = setTimeout(() => void scan(), 0);
    return () => {
      clearTimeout(t);
      r.current++;
    };
  }, [scan]);

  const groups = load.state === 'ready' ? load.groups : [];
  const copies = groups.reduce((n, g) => n + g.length - 1, 0);

  return (
    <Shell
      tab="all"
      pending={pending}
      title="כפילויות"
      subtitle={load.state === 'ready' ? (copies ? `${copies} עותקים ב־${groups.length} סרטונים` : 'אין כפילויות') : 'בודק…'}
      backHref="/references?view=all"
      backLabel="הכול"
      onAdd={() => router.push('/references/add')}
    >
      {load.state === 'scanning' && (
        <div className="state" role="status">
          <span className="spinner" aria-hidden />
          <p className="state__title">משווה בין הסרטונים…</p>
          <p className="muted">{load.checked ? `נבדקו ${load.checked} סרטונים` : 'בפעם הראשונה זה לוקח כמה שניות'}</p>
        </div>
      )}

      {load.state === 'error' && (
        <div className="state state--error" role="alert">
          <p>{load.error}</p>
          <button type="button" className="btn btn--line" onClick={() => { setLoad({ state: 'scanning', checked: 0 }); void scan(); }}>
            <RotateCw size={16} strokeWidth={1.75} aria-hidden /> נסה שוב
          </button>
        </div>
      )}

      {load.state === 'ready' && load.incomplete > 0 && (
        <p className="muted dup__note" role="status">
          {load.incomplete} סרטונים לא נבדקו כרגע כי אינסטגרם לא ענה.{' '}
          <button type="button" className="linkbtn" onClick={() => { setLoad({ state: 'scanning', checked: 0 }); void scan(); }}>בדוק שוב</button>
        </p>
      )}

      {load.state === 'ready' && groups.length === 0 && (
        <div className="state">
          <CircleCheck size={34} strokeWidth={1.6} aria-hidden className="dup__ok" />
          <p className="state__title">אין סרטונים כפולים</p>
          <p className="muted">מעכשיו, סרטון שכבר שמור לא יתווסף שוב, גם כשהוא מגיע מקישור אחר.</p>
          <Link className="btn btn--ghost" href="/references?view=all">חזרה לכל הרפרנסים</Link>
        </div>
      )}

      {groups.map((g) => (
        <section key={g[0]!.id} className="dup">
          <h2 className="dup__head">אותו סרטון · {g.length} פעמים</h2>
          <ul className="dup__list">
            {g.map((it, i) => (
              <li key={it.id} className="dup__item">
                <Link href={`/references/item/${it.id}`} className="dup__cover" aria-label={`פתח: ${it.title || kindLabel(it)}`}>
                  <Cover item={it} />
                </Link>
                <div className="dup__info">
                  <span className={`dup__tag${i === 0 ? ' is-original' : ''}`}>{i === 0 ? 'המקורי' : 'עותק'}</span>
                  <span className="meta">נשמר {new Date(it.createdAt).toLocaleDateString('he-IL')}</span>
                  <span className="meta">{it.categories.length ? it.categories.map((c) => c.name).join(', ') : 'ממתין למיון'}</span>
                </div>
                <button type="button" className="btn btn--sm btn--danger-text dup__del" onClick={() => setToDelete(it)} aria-label={`מחק ${i === 0 ? 'את המקורי' : 'את העותק'}`}>
                  <Trash2 size={16} strokeWidth={1.8} aria-hidden /> מחק
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <DeleteItemSheet
        item={toDelete}
        onClose={() => setToDelete(null)}
        onDeleted={(gone) => {
          setToDelete(null);
          if (gone.categories.length === 0) setPending((p) => Math.max(0, p - 1));
          setLoad((l) =>
            l.state === 'ready'
              ? { ...l, groups: l.groups.map((g) => g.filter((x) => x.id !== gone.id)).filter((g) => g.length > 1) }
              : l,
          );
          show({ text: 'העותק נמחק' }, 3000);
        }}
      />
      <Toast toast={toast} onClose={hide} />
    </Shell>
  );
}
