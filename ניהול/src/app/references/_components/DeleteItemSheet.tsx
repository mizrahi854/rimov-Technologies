'use client';

import { useState, useTransition } from 'react';
import type { RefItem } from '@/lib/types';
import { deleteItem } from '../actions';
import { Sheet } from './ui';

/** Confirms and deletes one reference (and its attached file). */
export function DeleteItemSheet({ item, onClose, onDeleted }: { item: RefItem | null; onClose: () => void; onDeleted: (item: RefItem) => void }) {
  return (
    <Sheet open={!!item} onClose={onClose} title="מחיקת רפרנס" labelId="del-item">
      {item && <Body key={item.id} item={item} onCancel={onClose} onDeleted={onDeleted} />}
    </Sheet>
  );
}

function Body({ item, onCancel, onDeleted }: { item: RefItem; onCancel: () => void; onDeleted: (item: RefItem) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="form">
      <p className="prose">
        הרפרנס יימחק מ־RIMOV יחד עם התיאור, השיוכים{item.media ? ' והסרטון ששמרת' : ''}.
        {item.url ? ' הפוסט באינסטגרם לא מושפע.' : ''}
      </p>
      {error && <p className="form__error" role="alert">{error}</p>}
      <div className="form__row">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>ביטול</button>
        <button
          type="button"
          className="btn btn--danger"
          disabled={pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await deleteItem(item.id);
              if (!r.ok) return setError(`${r.error}. הרפרנס לא נמחק.`);
              onDeleted(item);
            })
          }
        >
          {pending ? 'מוחק…' : 'מחק רפרנס'}
        </button>
      </div>
    </div>
  );
}
