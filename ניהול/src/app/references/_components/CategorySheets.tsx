'use client';

import { useEffect, useState, useTransition } from 'react';
import { categoryImpact, deleteCategory, renameCategory } from '../actions';
import { Sheet } from './ui';

export function RenameSheet({ target, onClose, onDone }: { target: { id: string; name: string } | null; onClose: () => void; onDone: (id: string, name: string) => void }) {
  return (
    <Sheet open={!!target} onClose={onClose} title="שינוי שם" labelId="rename-title">
      {target && <RenameBody key={target.id} target={target} onDone={onDone} />}
    </Sheet>
  );
}

function RenameBody({ target, onDone }: { target: { id: string; name: string }; onDone: (id: string, name: string) => void }) {
  const [name, setName] = useState(target.name);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError(null);
          const r = await renameCategory(target.id, name);
          if (!r.ok) return setError(r.error);
          onDone(r.data.id, r.data.name);
        });
      }}
    >
      <label className="field">
        <span className="field__label">שם הקטגוריה</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} data-autofocus aria-invalid={!!error} />
      </label>
      {error && <p className="form__error" role="alert">{error}</p>}
      <button className="btn btn--primary btn--block" disabled={pending || !name.trim() || name.trim() === target.name}>{pending ? 'שומר…' : 'שמור שם'}</button>
    </form>
  );
}

export function DeleteSheet({ target, onClose, onDone }: { target: { id: string; name: string } | null; onClose: () => void; onDone: (id: string, returned: number) => void }) {
  return (
    <Sheet open={!!target} onClose={onClose} title="מחיקת קטגוריה" labelId="delete-title">
      {target && <DeleteBody key={target.id} target={target} onDone={onDone} onCancel={onClose} />}
    </Sheet>
  );
}

function DeleteBody({ target, onDone, onCancel }: { target: { id: string; name: string }; onDone: (id: string, returned: number) => void; onCancel: () => void }) {
  const [impact, setImpact] = useState<{ items: number; returnToPending: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  useEffect(() => {
    let live = true;
    categoryImpact(target.id).then((r) => {
      if (!live) return;
      if (r.ok) setImpact(r.data);
      else setError(r.error);
    });
    return () => {
      live = false;
    };
  }, [target.id]);

  return (
    <div className="form">
      <p className="prose">
        למחוק את <b>״{target.name}״</b>? הרפרנסים עצמם לא יימחקו.
      </p>
      {impact ? (
        <ul className="impact">
          <li><b>{impact.items}</b> רפרנסים משויכים לקטגוריה</li>
          <li><b>{impact.returnToPending}</b> יחזרו לממתינים, כי זו הקטגוריה היחידה שלהם</li>
        </ul>
      ) : !error && <p className="muted">בודק כמה פריטים יושפעו…</p>}
      {error && <p className="form__error" role="alert">{error}</p>}
      <div className="form__row">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>ביטול</button>
        <button
          type="button"
          className="btn btn--danger"
          disabled={!impact || pending}
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await deleteCategory(target.id);
              if (!r.ok) return setError(r.error);
              onDone(target.id, r.data.returnToPending);
            })
          }
        >
          {pending ? 'מוחק…' : 'מחק קטגוריה'}
        </button>
      </div>
    </div>
  );
}
