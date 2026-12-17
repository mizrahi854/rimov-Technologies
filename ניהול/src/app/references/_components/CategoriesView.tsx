'use client';

import { ChevronLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import type { Category } from '@/lib/types';
import { createCategory, getSummary } from '../actions';
import { AddLinkSheet } from './AddLinkSheet';
import { DeleteSheet, RenameSheet } from './CategorySheets';
import { Shell } from './Shell';
import { Toast, useToast } from './ui';

export function CategoriesView({ initialCategories, initialPending, initialError }: { initialCategories: Category[]; initialPending: number; initialError: string | null }) {
  const [cats, setCats] = useState(initialCategories);
  const [pending, setPending] = useState(initialPending);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [rename, setRename] = useState<Category | null>(null);
  const [del, setDel] = useState<Category | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [creating, start] = useTransition();
  const { toast, show, hide } = useToast();

  const create = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      setError(null);
      const r = await createCategory(name);
      if (!r.ok) return setError(r.error);
      setCats((c) => [r.data, ...c]);
      setName('');
      show({ text: `הקטגוריה ״${r.data.name}״ נוצרה` }, 3000);
    });
  };

  return (
    <Shell tab="categories" pending={pending} title="קטגוריות" subtitle={`${cats.length} קטגוריות`} onAdd={() => setAddOpen(true)}>
      {initialError && (
        <div className="state state--error" role="alert">
          <p>{initialError}</p>
          <button type="button" className="btn btn--line" onClick={() => location.reload()}>נסה שוב</button>
        </div>
      )}

      <form className="newcat" onSubmit={create}>
        <label className="field newcat__field">
          <span className="field__label">קטגוריה חדשה</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="למשל: אוכל" aria-invalid={!!error} />
        </label>
        <button className="btn btn--primary" disabled={!name.trim() || creating}>
          <Plus size={18} strokeWidth={1.75} aria-hidden /> {creating ? 'יוצר…' : 'צור'}
        </button>
      </form>
      {error && <p className="form__error" role="alert">{error}</p>}

      {cats.length === 0 && !initialError ? (
        <div className="state">
          <p className="state__title">עוד אין קטגוריות</p>
          <p className="muted">צור קטגוריה ראשונה, ואז שייך אליה פריטים מהממתינים.</p>
        </div>
      ) : (
        <ul className="catlist">
          {cats.map((c) => (
            <li key={c.id} className="catrow">
              <Link href={`/references/c/${c.id}`} className="catrow__link">
                <span className="catrow__name">{c.name}</span>
                <span className="catrow__count">{c.count} רפרנסים</span>
                <ChevronLeft size={18} strokeWidth={1.5} aria-hidden className="catrow__chev" />
              </Link>
              <button type="button" className="iconbtn" onClick={() => setRename(c)} aria-label={`שנה שם ל־${c.name}`}>
                <Pencil size={16} strokeWidth={1.5} aria-hidden />
              </button>
              <button type="button" className="iconbtn" onClick={() => setDel(c)} aria-label={`מחק את ${c.name}`}>
                <Trash2 size={16} strokeWidth={1.5} aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}

      <RenameSheet
        target={rename}
        onClose={() => setRename(null)}
        onDone={(id, n) => {
          setRename(null);
          setCats((cs) => cs.map((c) => (c.id === id ? { ...c, name: n } : c)));
          show({ text: 'השם עודכן' }, 3000);
        }}
      />
      <DeleteSheet
        target={del}
        onClose={() => setDel(null)}
        onDone={async (id, returned) => {
          setDel(null);
          setCats((cs) => cs.filter((c) => c.id !== id));
          setPending((p) => p + returned);
          show({ text: returned ? `הקטגוריה נמחקה · ${returned} חזרו לממתינים` : 'הקטגוריה נמחקה' });
          const s = await getSummary();
          if (s.ok) setPending(s.data.pending);
        }}
      />
      <AddLinkSheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onAdded={(status) => {
          setAddOpen(false);
          if (status === 'created') setPending((p) => p + 1);
          show({ text: status === 'created' ? 'נשמר לממתינים' : 'כבר קיים ב־RIMOV' });
        }}
      />
      <Toast toast={toast} onClose={hide} />
    </Shell>
  );
}
