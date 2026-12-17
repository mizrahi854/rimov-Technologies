'use client';

import { Ellipsis, Play } from 'lucide-react';
import Link from 'next/link';
import type { RefItem } from '@/lib/types';
import { Cover, kindLabel } from './Preview';
import { useInApp, watchHref } from './useInApp';

/** Instagram-like tile: the cover is the card; text sits on the image; actions live in the ⋯ menu. */
export function RefCard({ item, onMenu, busy }: { item: RefItem; onMenu: (item: RefItem) => void; busy?: boolean }) {
  const label = item.title || item.note || kindLabel(item);
  const inApp = useInApp();
  const watch = inApp && !item.media && item.url && item.kind !== 'tiktok';
  const text = item.title || item.note;
  const overlay = (
    <>
      <Cover item={item} />
      {(watch || (item.kind === 'tiktok' && !item.media)) && <span className="reftile__play" aria-hidden><Play size={18} strokeWidth={1.5} fill="currentColor" /></span>}
      {(text || item.categories.length > 0) && (
        <span className="reftile__shade" aria-hidden>
          {text && <span className="reftile__text">{text}</span>}
          {item.categories.length > 0 && (
            <span className="reftile__cats">
              {item.categories.slice(0, 2).map((c) => <span key={c.id} className="reftile__cat">{c.name}</span>)}
              {item.categories.length > 2 && <span className="reftile__cat">+{item.categories.length - 2}</span>}
            </span>
          )}
        </span>
      )}
    </>
  );

  return (
    <article className="reftile" aria-busy={busy || undefined}>
      {watch ? (
        <a href={watchHref(item.url!)} className="reftile__cover" aria-label={`נגן: ${label}`}>{overlay}</a>
      ) : (
        <Link href={`/references/item/${item.id}`} className="reftile__cover" aria-label={`פתח: ${label}`}>{overlay}</Link>
      )}
      <button type="button" className="reftile__more glass-dot" onClick={() => onMenu(item)} disabled={busy} aria-label={`פעולות: ${label}`}>
        <Ellipsis size={18} strokeWidth={2.2} aria-hidden />
      </button>
    </article>
  );
}
