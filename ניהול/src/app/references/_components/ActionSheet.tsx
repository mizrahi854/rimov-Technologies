'use client';

import { FolderPlus, Info, Link2, Play, Trash2 } from 'lucide-react';
import Link from 'next/link';
import type { RefItem } from '@/lib/types';
import { kindLabel } from './Preview';
import { Sheet } from './ui';
import { useInApp, watchHref } from './useInApp';

/** iOS-style action list for one reference. */
export function ItemActions({
  item,
  onClose,
  onAssign,
  onCopy,
  onDelete,
}: {
  item: RefItem | null;
  onClose: () => void;
  onAssign: (item: RefItem) => void;
  onCopy: (item: RefItem) => void;
  onDelete: (item: RefItem) => void;
}) {
  const inApp = useInApp();
  const title = item ? item.title || item.note || kindLabel(item) : '';
  return (
    <Sheet open={!!item} onClose={onClose} title={title} labelId="item-actions">
      {item && (
        <div className="actions">
          <ul className="group">
            {inApp && item.url && !item.media && item.kind !== 'tiktok' && (
              <li>
                <a className="group__row" href={watchHref(item.url)} onClick={onClose}>
                  <Play size={19} strokeWidth={1.8} aria-hidden /> <span>צפה בסרטון</span>
                </a>
              </li>
            )}
            <li>
              <button type="button" className="group__row" onClick={() => onAssign(item)}>
                <FolderPlus size={19} strokeWidth={1.8} aria-hidden /> <span>שייך לקטגוריה</span>
              </button>
            </li>
            {item.url && (
              <li>
                <button type="button" className="group__row" onClick={() => onCopy(item)}>
                  <Link2 size={19} strokeWidth={1.8} aria-hidden /> <span>העתק קישור</span>
                </button>
              </li>
            )}
            <li>
              <Link className="group__row" href={`/references/item/${item.id}`} onClick={onClose}>
                <Info size={19} strokeWidth={1.8} aria-hidden /> <span>פרטים ותיאור</span>
              </Link>
            </li>
          </ul>
          <ul className="group">
            <li>
              <button type="button" className="group__row group__row--danger" onClick={() => onDelete(item)}>
                <Trash2 size={19} strokeWidth={1.8} aria-hidden /> <span>מחק רפרנס</span>
              </button>
            </li>
          </ul>
        </div>
      )}
    </Sheet>
  );
}
