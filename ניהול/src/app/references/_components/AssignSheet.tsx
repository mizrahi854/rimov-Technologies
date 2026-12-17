'use client';

import { Check, Plus, Search } from 'lucide-react';
import { useMemo, useState, useTransition } from 'react';
import type { Category, RefItem } from '@/lib/types';
import { createCategory, setItemCategories } from '../actions';
import { Sheet } from './ui';

export interface AssignResult {
  item: RefItem;
  previous: string[];
}

/** Manual sort: pick one or more categories, create one inline, save. */
export function AssignSheet({
  item,
  categories,
  onClose,
  onSaved,
  onCategoryCreated,
}: {
  item: RefItem | null;
  categories: Category[];
  onClose: () => void;
  onSaved: (r: AssignResult) => void;
  onCategoryCreated: (c: Category) => void;
}) {
  return (
    <Sheet open={!!item} onClose={onClose} title="שייך לקטגוריה" labelId="assign-title">
      {item && (
        <AssignBody key={item.id} item={item} categories={categories} onSaved={onSaved} onCategoryCreated={onCategoryCreated} onCancel={onClose} />
      )}
    </Sheet>
  );
}

function AssignBody({
  item,
  categories,
  onSaved,
  onCategoryCreated,
  onCancel,
}: {
  item: RefItem;
  categories: Category[];
  onSaved: (r: AssignResult) => void;
  onCategoryCreated: (c: Category) => void;
  onCancel: () => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(() => new Set(item.categories.map((c) => c.id)));
  const [query, setQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [creating, startCreate] = useTransition();

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? categories.filter((c) => c.name.toLowerCase().includes(q)) : categories;
  }, [categories, query]);

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const create = (name: string) =>
    startCreate(async () => {
      setError(null);
      const r = await createCategory(name);
      if (!r.ok) return setError(r.error);
      onCategoryCreated(r.data);
      setSelected((s) => new Set(s).add(r.data.id));
      setNewName('');
      setQuery('');
    });

  const save = () =>
    startSave(async () => {
      setError(null);
      const r = await setItemCategories(item.id, [...selected]);
      if (!r.ok) return setError(`${r.error}. הבחירה נשמרה, אפשר לנסות שוב.`);
      onSaved(r.data);
    });

  const showSearch = categories.length > 6;
  const typed = (showSearch ? query : newName).trim();
  const exact = categories.some((c) => c.name.toLowerCase() === typed.toLowerCase());

  return (
    <div className="assign">
      {showSearch && (
        <label className="search">
          <Search size={16} strokeWidth={1.75} aria-hidden />
          <input className="search__input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="חיפוש או שם לקטגוריה חדשה" aria-label="חיפוש קטגוריה" />
        </label>
      )}

      {categories.length === 0 && <p className="muted">עוד אין קטגוריות. צור את הראשונה כאן.</p>}

      <ul className="picklist" role="group" aria-label="קטגוריות">
        {list.map((c) => {
          const on = selected.has(c.id);
          return (
            <li key={c.id}>
              <button type="button" className={`pick${on ? ' is-on' : ''}`} aria-pressed={on} onClick={() => toggle(c.id)}>
                <span className="pick__box" aria-hidden>{on && <Check size={14} strokeWidth={2.5} />}</span>
                <span className="pick__name">{c.name}</span>
                <span className="pick__count">{c.count}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {showSearch ? (
        typed && !exact && (
          <button type="button" className="btn btn--line btn--block" onClick={() => create(typed)} disabled={creating}>
            <Plus size={16} strokeWidth={1.75} aria-hidden /> {creating ? 'יוצר…' : <>צור ״{typed}״</>}
          </button>
        )
      ) : (
        <form className="inline-create" onSubmit={(e) => { e.preventDefault(); if (typed && !exact) create(typed); }}>
          <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="קטגוריה חדשה" aria-label="שם קטגוריה חדשה" maxLength={60} />
          <button className="btn btn--line" disabled={!typed || exact || creating}>
            <Plus size={16} strokeWidth={1.75} aria-hidden /> {creating ? 'יוצר…' : 'צור'}
          </button>
        </form>
      )}

      {error && <p className="form__error" role="alert">{error}</p>}

      <div className="assign__foot">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>ביטול</button>
        <button type="button" className="btn btn--primary" onClick={save} disabled={saving}>
          {saving ? 'שומר…' : selected.size ? `שמור (${selected.size})` : 'שמור בלי קטגוריה'}
        </button>
      </div>
    </div>
  );
}
