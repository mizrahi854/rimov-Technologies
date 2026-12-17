'use client';

import { GripHorizontal, ListChecks, Plus, SkipForward, Undo2, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Category, RefItem } from '@/lib/types';
import { createCategory, listCategories, setItemCategories } from '../actions';
import { AssignSheet, type AssignResult } from './AssignSheet';
import { kindLabel, MediaStage } from './Preview';
import { Sheet, Toast, Url, useToast } from './ui';

type TargetId = string | 'all' | 'skip';
type HistoryEntry = { kind: 'assign'; index: number; result: AssignResult } | { kind: 'skip'; index: number };

const DRAG_THRESHOLD = 6;
const HIT_PAD = 6;
/** A sideways flick this far (with no category under the finger) skips the card. */
const SWIPE_SKIP = 110;
const EDGE = 40;

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return reduced;
}

export function QuickSort({ initialQueue, initialCategories, initialError }: { initialQueue: RefItem[]; initialCategories: Category[]; initialError: string | null }) {
  const [queue] = useState(initialQueue);
  const [index, setIndex] = useState(0);
  const [cats, setCats] = useState(initialCategories);
  const [sorted, setSorted] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [saving] = useState<TargetId | null>(null); // saves are optimistic now; kept for the disabled states
  const [allOpen, setAllOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const { toast, show, hide } = useToast();
  const reduced = useReducedMotion();

  // Drag state
  const [drag, setDrag] = useState<{ dx: number; dy: number; active: boolean }>({ dx: 0, dy: 0, active: false });
  const [hover, setHover] = useState<TargetId | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);

  const item = queue[index] ?? null;
  const done = index >= queue.length;
  // Every category is a target. The order is fixed for the whole session so a chip
  // never moves under the thumb; a category created mid-session joins at the front.
  const [order, setOrder] = useState(() => initialCategories.map((c) => c.id));
  const targets = useMemo(
    () => order.map((id) => cats.find((c) => c.id === id)).filter((c): c is Category => !!c),
    [order, cats],
  );
  const addCategory = (c: Category) => {
    setCats((cs) => [c, ...cs.filter((x) => x.id !== c.id)]);
    setOrder((ids) => (ids.includes(c.id) ? ids : [c.id, ...ids]));
  };
  const scrollRef = useRef<HTMLDivElement>(null);

  // Latest history for undo actions fired from an older toast.
  const historyRef = useRef(history);
  useEffect(() => {
    historyRef.current = history;
  }, [history]);

  function resetDrag() {
    setDrag({ dx: 0, dy: 0, active: false });
    setHover(null);
  }

  async function undoLast(): Promise<void> {
    const last = historyRef.current.at(-1);
    if (!last) return;
    if (last.kind === 'skip') {
      setHistory((h) => h.slice(0, -1));
      setSkipped((n) => n - 1);
      setIndex(last.index);
      return;
    }
    // Let a save that is still in flight land before reverting it.
    const pendingSave = inflight.current.get(last.result.item.id);
    if (pendingSave && !(await pendingSave)) return; // it failed: nothing to undo
    const r = await setItemCategories(last.result.item.id, last.result.previous);
    if (!r.ok) {
      show({ text: `הביטול לא נשמר. ${r.error}`, tone: 'error', action: { label: 'נסה שוב', run: () => void undoLast() } });
      return;
    }
    setHistory((h) => h.slice(0, -1));
    setSorted((n) => n - 1);
    setIndex(last.index);
    show({ text: 'השיוך בוטל. הכרטיס חזר לתור' }, 3000);
  }

  function recordAssign(result: AssignResult, at: number, refreshCats = true) {
    setHistory((h) => [...h, { kind: 'assign', index: at, result }]);
    setSorted((n) => n + 1);
    setIndex(at + 1);
    const names = result.item.categories.map((c) => c.name).join(', ');
    show({ text: `שויך ל־${names}`, action: { label: 'בטל', run: () => void undoLast() } }, 5000);
    if (refreshCats) void listCategories().then((c) => c.ok && setCats(c.data));
  }

  // Saves still on their way to the server, by item id. Undo waits for its save first.
  const inflight = useRef(new Map<string, Promise<boolean>>());

  /**
   * Optimistic: the next card appears the moment a category is chosen; the save
   * runs in the background. If it fails, the card comes back with a retry.
   */
  function assign(categoryIds: string[], _target: TargetId): void {
    if (!item) return;
    const at = index;
    const it = item;
    const chosen = cats.filter((c) => categoryIds.includes(c.id)).map((c) => ({ id: c.id, name: c.name }));
    resetDrag();
    recordAssign({ item: { ...it, categories: chosen }, previous: it.categories.map((c) => c.id) }, at, false);
    const save = setItemCategories(it.id, categoryIds).then((r) => {
      inflight.current.delete(it.id);
      if (r.ok) return true;
      setHistory((h) => h.filter((e) => !(e.kind === 'assign' && e.index === at && e.result.item.id === it.id)));
      setSorted((n) => n - 1);
      setIndex(at);
      show({ text: `${r.error}. השיוך לא נשמר והכרטיס חזר.`, tone: 'error', action: { label: 'נסה שוב', run: () => assign(categoryIds, _target) } });
      return false;
    });
    inflight.current.set(it.id, save);
  }

  function skip() {
    if (!item || saving) return;
    setHistory((h) => [...h, { kind: 'skip', index }]);
    setSkipped((n) => n + 1);
    resetDrag();
    setIndex(index + 1);
  }

  const act = (t: TargetId) => {
    if (t === 'skip') return skip();
    if (t === 'all') return setAllOpen(true);
    void assign([t], t);
  };

  // ── Pointer drag (touch + mouse). Drop targets are the visible buttons. ──
  const hitTest = (x: number, y: number): TargetId | null => {
    for (const el of document.querySelectorAll<HTMLElement>('[data-drop-target]')) {
      const r = el.getBoundingClientRect();
      if (x >= r.left - HIT_PAD && x <= r.right + HIT_PAD && y >= r.top - HIT_PAD && y <= r.bottom + HIT_PAD) return el.dataset.dropTarget!;
    }
    return null;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (saving || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button, a, iframe, video, input, textarea')) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!drag.active && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!drag.active) {
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        /* pointer already gone */
      }
    }
    setDrag({ dx, dy, active: true });
    setHover(hitTest(e.clientX, e.clientY));
    // Dragging the card to either end of the category row scrolls it.
    const box = scrollRef.current;
    if (box && box.scrollWidth > box.clientWidth) {
      const r = box.getBoundingClientRect();
      if (e.clientY >= r.top - EDGE && e.clientY <= r.bottom + EDGE) {
        if (e.clientX < r.left + EDGE) box.scrollLeft -= 14;
        else if (e.clientX > r.right - EDGE) box.scrollLeft += 14;
      }
    }
  };
  const endDrag = (e: React.PointerEvent, cancelled = false) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    start.current = null;
    const t = cancelled ? null : hitTest(e.clientX, e.clientY);
    if (drag.active && !t && !cancelled && swipeSkip) {
      // Flick away, then move on.
      setDrag({ dx: Math.sign(drag.dx) * window.innerWidth, dy: drag.dy, active: false });
      setTimeout(skip, reduced ? 0 : 200);
      return;
    }
    if (drag.active && t) {
      act(t);
      if (t === 'all') {
        setDrag({ dx: 0, dy: 0, active: false });
        setHover(null);
      }
    } else {
      setDrag({ dx: 0, dy: 0, active: false });
      setHover(null);
    }
  };

  // ── Keyboard ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (allOpen || createOpen || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, [contenteditable]')) return;
      if (e.ctrlKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        void undoLast();
        return;
      }
      if (e.ctrlKey || done) return;
      const n = Number(e.key);
      if (n >= 1 && n <= Math.min(9, targets.length)) {
        e.preventDefault();
        act(targets[n - 1]!.id);
      } else if (e.key === '0' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAllOpen(true);
      } else if (e.key.toLowerCase() === 's' || e.key === 'ArrowLeft') {
        e.preventDefault();
        skip();
      } else if (e.key.toLowerCase() === 'u') {
        e.preventDefault();
        void undoLast();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const swipeSkip = drag.active && !hover && Math.abs(drag.dx) > SWIPE_SKIP && Math.abs(drag.dx) > Math.abs(drag.dy);
  const total = queue.length;
  const position = Math.min(index + 1, total);
  const cardStyle: React.CSSProperties = drag.active
    ? { transform: `translate3d(${drag.dx}px, ${drag.dy}px, 0) rotate(${reduced ? 0 : drag.dx * 0.03}deg) scale(${hover ? 0.92 : 1})`, transition: 'none' }
    : drag.dx !== 0 && !saving
      ? { transform: `translate3d(${drag.dx}px, ${drag.dy}px, 0) rotate(${reduced ? 0 : drag.dx * 0.03}deg)`, opacity: 0, transition: 'transform 200ms ease-in, opacity 200ms ease-in' }
      : saving
      ? { transform: `translate3d(${drag.dx}px, ${drag.dy}px, 0) scale(.85)`, opacity: 0.6 }
      : {};

  return (
    <div className="sorter">
      <header className="sorter__top">
        <Link href="/references" className="iconbtn" aria-label="יציאה מהמיון" title="יציאה (Esc)">
          <X size={22} strokeWidth={1.5} aria-hidden />
        </Link>
        <div className="sorter__progress" aria-live="polite">
          <span className="sorter__count">{done ? 'הסתיים' : <><b>{position}</b> / {total}</>}</span>
          <span className="sorter__bar" aria-hidden><span style={{ transform: `scaleX(${total ? Math.min(index, total) / total : 0})` }} /></span>
        </div>
        <button type="button" className="iconbtn" onClick={() => void undoLast()} disabled={!history.length} aria-label="בטל פעולה אחרונה" title="בטל (U)">
          <Undo2 size={20} strokeWidth={1.5} aria-hidden />
        </button>
      </header>

      <EscapeToExit disabled={allOpen || createOpen} />

      {initialError ? (
        <div className="state state--error sorter__state" role="alert">
          <p>{initialError}</p>
          <button type="button" className="btn btn--line" onClick={() => location.reload()}>נסה שוב</button>
        </div>
      ) : total === 0 ? (
        <div className="state sorter__state">
          <p className="state__title">אין פריטים בתור</p>
          <Link className="btn btn--primary" href="/references">חזרה לרפרנסים</Link>
        </div>
      ) : done ? (
        <div className="state sorter__state sorter__done">
          <p className="state__title">המיון הסתיים</p>
          <dl className="tally">
            <div><dt>מוינו</dt><dd>{sorted}</dd></div>
            <div><dt>דולגו</dt><dd>{skipped}</dd></div>
          </dl>
          {skipped > 0 && <p className="muted">הפריטים שדילגת עליהם נשארו בממתינים.</p>}
          <div className="state__actions">
            <Link className="btn btn--primary" href="/references">חזרה לממתינים</Link>
            {skipped > 0 && <button type="button" className="btn btn--line" onClick={() => location.reload()}>מיון חוזר לדולגים</button>}
          </div>
        </div>
      ) : (
        <>
          <div className="sorter__stage">
            {queue[index + 1] && <div className="sorter__under" aria-hidden />}
            {item && (
              <article
                key={item.id}
                className={`sortcard${drag.active ? ' is-dragging' : ''}${saving ? ' is-saving' : ''}`}
                style={cardStyle}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={(e) => endDrag(e)}
                onPointerCancel={(e) => endDrag(e, true)}
                aria-roledescription="כרטיס למיון"
                aria-label={item.title ?? item.note ?? kindLabel(item)}
              >
                <div className="sortcard__grip" aria-hidden>
                  <GripHorizontal size={18} strokeWidth={1.5} /> גרור לקטגוריה · החלק הצידה לדילוג
                </div>
                {swipeSkip && <div className="sortcard__skip" aria-hidden><SkipForward size={22} strokeWidth={2} className="flip-rtl" /> דלג</div>}
                <div className="sortcard__media">
                  <MediaStage item={item} />
                </div>
                <div className="sortcard__meta">
                  {item.note && <p className="card__note">{item.note}</p>}
                  {item.url && <Url href={item.url} />}
                </div>
                {saving && <div className="sortcard__saving" role="status">שומר…</div>}
              </article>
            )}
          </div>

          <div className="targets" role="group" aria-label="קטגוריות למיון">
            <div className={`targets__chips${drag.active ? ' is-dragging' : ''}`} ref={scrollRef}>
              {targets.map((c, i) => (
                <button
                  key={c.id}
                  data-drop-target={c.id}
                  type="button"
                  className={`target target--chip${hover === c.id ? ' is-hover' : ''}${saving === c.id ? ' is-saving' : ''}`}
                  onClick={() => act(c.id)}
                  disabled={!!saving}
                >
                  <span className="target__name">{c.name}</span>
                  {i < 9 && <kbd className="target__key" aria-hidden>{i + 1}</kbd>}
                </button>
              ))}
              <button type="button" className="target target--chip target--new" onClick={() => setCreateOpen(true)} disabled={!!saving}>
                <Plus size={16} strokeWidth={2} aria-hidden /> {targets.length ? 'חדשה' : 'צור קטגוריה'}
              </button>
            </div>
            <div className="targets__row">
              <button data-drop-target="all" type="button" className={`target target--sub${hover === 'all' ? ' is-hover' : ''}`} onClick={() => act('all')} disabled={!!saving || !targets.length}>
                <ListChecks size={17} strokeWidth={1.6} aria-hidden /> כמה קטגוריות <kbd className="target__key" aria-hidden>0</kbd>
              </button>
              <button data-drop-target="skip" type="button" className={`target target--sub${hover === 'skip' ? ' is-hover' : ''}`} onClick={() => act('skip')} disabled={!!saving}>
                <SkipForward size={17} strokeWidth={1.5} aria-hidden className="flip-rtl" /> דלג <kbd className="target__key" aria-hidden>S</kbd>
              </button>
            </div>
          </div>
        </>
      )}

      <AssignSheet
        item={allOpen ? item : null}
        categories={cats}
        onClose={() => setAllOpen(false)}
        onSaved={(r) => {
          setAllOpen(false);
          if (r.item.categories.length === 0) return; // saved with nothing selected → still pending
          recordAssign(r, index);
        }}
        onCategoryCreated={addCategory}
      />
      <CreateCategorySheet open={createOpen} onClose={() => setCreateOpen(false)} onCreated={(c) => { addCategory(c); setCreateOpen(false); }} />
      <Toast toast={toast} onClose={hide} />
    </div>
  );
}

function EscapeToExit({ disabled }: { disabled: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (disabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') router.push('/references');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [disabled, router]);
  return null;
}

function CreateCategorySheet({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (c: Category) => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open={open} onClose={onClose} title="קטגוריה חדשה" labelId="sort-create">
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          const r = await createCategory(name);
          setBusy(false);
          if (!r.ok) return setError(r.error);
          setName('');
          onCreated(r.data);
        }}
      >
        <label className="field">
          <span className="field__label">שם</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} data-autofocus placeholder="למשל: רפרנסים למערכות" />
        </label>
        {error && <p className="form__error" role="alert">{error}</p>}
        <button className="btn btn--primary btn--block" disabled={!name.trim() || busy}>{busy ? 'יוצר…' : 'צור קטגוריה'}</button>
      </form>
    </Sheet>
  );
}
