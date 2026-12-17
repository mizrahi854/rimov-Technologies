'use client';

import { Copy, RotateCw, Search } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Category, RefItem, View } from '@/lib/types';
import { getSummary, listCategories, listItems, setItemCategories } from '../actions';
import { AddLinkSheet } from './AddLinkSheet';
import { AssignSheet, type AssignResult } from './AssignSheet';
import { DeleteItemSheet } from './DeleteItemSheet';
import { ItemActions } from './ActionSheet';
import { copyText } from './CopyLinkButton';
import { RefCard } from './RefCard';
import { Shell } from './Shell';
import { Toast, useToast } from './ui';

export interface LibraryProps {
  view: View;
  category?: { id: string; name: string };
  initialItems: RefItem[];
  initialTotal: number;
  initialCategories: Category[];
  initialPending: number;
  initialError?: string | null;
  addPrefill?: { text: string } | null;
  toolbarExtra?: React.ReactNode;
}

function belongsInView(item: RefItem, view: View, categoryId?: string) {
  if (view === 'pending') return item.categories.length === 0;
  if (view === 'category') return item.categories.some((c) => c.id === categoryId);
  return true;
}

export function Library(props: LibraryProps) {
  const { view, category } = props;
  const [items, setItems] = useState(props.initialItems);
  const [total, setTotal] = useState(props.initialTotal);
  const [categories, setCategories] = useState(props.initialCategories);
  const [pending, setPending] = useState(props.initialPending);
  const [error, setError] = useState<string | null>(props.initialError ?? null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [assignItem, setAssignItem] = useState<RefItem | null>(null);
  const [addOpen, setAddOpen] = useState(!!props.addPrefill);
  const [busy, setBusy] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<RefItem | null>(null);
  const [menuItem, setMenuItem] = useState<RefItem | null>(null);
  const { toast, show, hide } = useToast();
  const reqId = useRef(0);
  const router = useRouter();

  const reload = useCallback(
    async (q = query, offset = 0) => {
      const id = ++reqId.current;
      setLoading(true);
      const [list, sum] = await Promise.all([
        listItems(view, { categoryId: category?.id, query: q, offset }),
        offset === 0 ? getSummary() : Promise.resolve(null),
      ]);
      if (id !== reqId.current) return;
      setLoading(false);
      if (!list.ok) return setError(list.error);
      setError(null);
      setTotal(list.data.total);
      setItems((prev) => (offset === 0 ? list.data.items : [...prev, ...list.data.items.filter((n) => !prev.some((p) => p.id === n.id))]));
      if (sum?.ok) setPending(sum.data.pending);
    },
    [view, category?.id, query],
  );

  // Debounced server search in "הכול" / category views.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => void reload(query, 0), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const refreshCategories = async () => {
    const r = await listCategories();
    if (r.ok) setCategories(r.data);
  };

  const applyItem = (updated: RefItem, at?: number) => {
    setItems((prev) => {
      const idx = prev.findIndex((p) => p.id === updated.id);
      const keep = belongsInView(updated, view, category?.id);
      if (idx >= 0) {
        const next = [...prev];
        if (keep) next[idx] = updated;
        else next.splice(idx, 1);
        return next;
      }
      if (!keep) return prev;
      const next = [...prev];
      next.splice(Math.min(at ?? 0, next.length), 0, updated);
      return next;
    });
  };

  const undo = async (r: AssignResult, at: number) => {
    setBusy(r.item.id);
    const res = await setItemCategories(r.item.id, r.previous);
    setBusy(null);
    if (!res.ok) {
      show({ text: `הביטול לא נשמר. ${res.error}`, tone: 'error', action: { label: 'נסה שוב', run: () => void undo(r, at) } });
      return;
    }
    applyItem(res.data.item, at);
    setPending((p) => p + (r.previous.length === 0 && r.item.categories.length > 0 ? 1 : 0));
    void refreshCategories();
    show({ text: 'השיוך בוטל' }, 3000);
  };

  const onSaved = (r: AssignResult) => {
    const at = items.findIndex((i) => i.id === r.item.id);
    setAssignItem(null);
    applyItem(r.item);
    const wasPending = r.previous.length === 0;
    const nowPending = r.item.categories.length === 0;
    if (wasPending !== nowPending) setPending((p) => p + (nowPending ? 1 : -1));
    if (view !== 'all' && !belongsInView(r.item, view, category?.id)) setTotal((t) => t - 1);
    void refreshCategories();
    const names = r.item.categories.map((c) => c.name).join(', ');
    show({ text: nowPending ? 'הוחזר לממתינים' : `שויך ל־${names}`, action: { label: 'בטל', run: () => void undo(r, Math.max(0, at)) } });
  };

  const onAdded = (status: 'created' | 'exists', item: RefItem, match?: 'link' | 'visual') => {
    setAddOpen(false);
    if (status === 'created') {
      setPending((p) => p + 1);
      if (belongsInView(item, view, category?.id)) {
        setItems((prev) => [item, ...prev.filter((p) => p.id !== item.id)]);
        setTotal((t) => t + 1);
      }
      show({ text: 'נשמר לממתינים' });
    } else {
      const where = item.categories.length ? `ב־${item.categories.map((c) => c.name).join(', ')}` : 'בממתינים';
      show(
        {
          text: `${match === 'visual' ? 'הסרטון הזה כבר שמור (מקישור אחר)' : 'הסרטון הזה כבר קיים'} ${where} · לא נוסף שוב`,
          tone: 'error',
          action: { label: 'הצג', run: () => router.push(`/references/item/${item.id}`) },
        },
        6000,
      );
    }
  };

  const searchable = view !== 'pending';
  const tab = view === 'category' ? 'categories' : view;
  const empty = !error && !loading && items.length === 0;

  return (
    <Shell
      tab={tab}
      pending={pending}
      title={category ? category.name : 'רפרנסים'}
      backHref={category ? '/references?view=categories' : '/'}
      backLabel={category ? 'קטגוריות' : 'RIMOV'}
      onAdd={() => setAddOpen(true)}
      subtitle={view === 'pending' ? `${total} ממתינים למיון` : query ? `${total} תוצאות` : `${total} רפרנסים`}
      toolbar={
        <>
          {props.toolbarExtra}
          {view === 'all' && (
            <Link href="/references/duplicates" className="toolchip">
              <Copy size={15} strokeWidth={1.9} aria-hidden /> מצא כפילויות
            </Link>
          )}
          {searchable && (
            <label className="search search--bar">
              <Search size={18} strokeWidth={1.6} aria-hidden />
              <input
                className="search__input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="חיפוש"
                aria-label="חיפוש רפרנסים"
                enterKeyHint="search"
              />
            </label>
          )}
        </>
      }
    >
      {error && (
        <div className="state state--error" role="alert">
          <p>{error}</p>
          <button type="button" className="btn btn--line" onClick={() => void reload(query, 0)}>
            <RotateCw size={16} strokeWidth={1.75} aria-hidden /> נסה שוב
          </button>
        </div>
      )}

      {empty && (
        <div className="state">
          {view === 'pending' ? (
            <>
              <p className="state__title">אין פריטים שממתינים למיון</p>
              <p className="muted">שתף Reel מאינסטגרם דרך ״שמור ל־RIMOV״, או הדבק קישור.</p>
              <div className="state__actions">
                <button type="button" className="btn btn--primary" onClick={() => setAddOpen(true)}>הוסף קישור</button>
                <Link className="btn btn--ghost" href="/references/settings">הגדרת הקיצור באייפון</Link>
              </div>
            </>
          ) : query ? (
            <p className="state__title">אין תוצאות ל״{query}״</p>
          ) : view === 'category' ? (
            <>
              <p className="state__title">אין עדיין רפרנסים בקטגוריה</p>
              <p className="muted">שייך פריטים מהממתינים או ממיון מהיר.</p>
            </>
          ) : (
            <>
              <p className="state__title">עוד לא נשמרו רפרנסים</p>
              <button type="button" className="btn btn--primary" onClick={() => setAddOpen(true)}>הוסף קישור</button>
            </>
          )}
        </div>
      )}

      {items.length > 0 && (
        <div className="grid">
          {items.map((it) => <RefCard key={it.id} item={it} onMenu={setMenuItem} busy={busy === it.id} />)}
        </div>
      )}

      {items.length < total && !error && (
        <div className="more">
          <button type="button" className="btn btn--line" disabled={loading} onClick={() => void reload(query, items.length)}>
            {loading ? 'טוען…' : 'טען עוד'}
          </button>
        </div>
      )}

      <ItemActions
        item={menuItem}
        onClose={() => setMenuItem(null)}
        onAssign={(it) => { setMenuItem(null); setAssignItem(it); }}
        onDelete={(it) => { setMenuItem(null); setToDelete(it); }}
        onCopy={async (it) => {
          setMenuItem(null);
          const ok = it.url ? await copyText(it.url) : false;
          show(ok ? { text: 'הקישור הועתק' } : { text: 'ההעתקה נכשלה', tone: 'error' }, 2500);
        }}
      />
      <AssignSheet
        item={assignItem}
        categories={categories}
        onClose={() => setAssignItem(null)}
        onSaved={onSaved}
        onCategoryCreated={(c) => setCategories((cs) => [c, ...cs])}
      />
      <DeleteItemSheet
        item={toDelete}
        onClose={() => setToDelete(null)}
        onDeleted={(gone) => {
          setToDelete(null);
          setItems((prev) => prev.filter((p) => p.id !== gone.id));
          setTotal((t) => Math.max(0, t - 1));
          if (gone.categories.length === 0) setPending((p) => Math.max(0, p - 1));
          void refreshCategories();
          show({ text: 'הרפרנס נמחק' }, 3000);
        }}
      />
      <AddLinkSheet
        open={addOpen}
        initial={props.addPrefill?.text ?? ''}
        source={props.addPrefill ? 'share_target' : 'paste'}
        onClose={() => setAddOpen(false)}
        onAdded={onAdded}
      />
      <Toast toast={toast} onClose={hide} />
    </Shell>
  );
}
