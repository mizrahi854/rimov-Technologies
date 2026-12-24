'use client';

import { Building2, CheckSquare, FileText, Folder, FolderKanban, Globe, Search, X, type Sun } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { SearchHit } from '@/lib/crm/types';
import { search } from '../actions';

const HIT_ICON: Record<SearchHit['type'], typeof Sun> = { client: Building2, project: FolderKanban, task: CheckSquare, file: Folder, site: Globe, document: FileText };
const HIT_GROUP: Record<SearchHit['type'], string> = { client: 'לקוחות ואנשי קשר', project: 'פרויקטים', task: 'משימות', file: 'קבצים', site: 'אתרים', document: 'מסמכים' };
const hitHref = (h: SearchHit) => ({ client: `/crm/clients/${h.id}`, project: `/crm/projects/${h.id}`, task: `/crm/tasks?open=${h.id}`, file: `/crm/files?q=${encodeURIComponent(h.title)}`, site: `/crm/sites/${h.id}`, document: `/crm/documents/${h.id}` })[h.type];

export function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [state, setState] = useState<'idle' | 'loading' | 'error' | 'done'>('idle');
  const [sel, setSel] = useState(0);
  const seq = useRef(0);

  useEffect(() => {
    back.current = document.activeElement as HTMLElement;
    input.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; back.current?.focus?.(); };
  }, []);

  const short = q.trim().length < 2;
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const n = ++seq.current;
    const t = setTimeout(async () => {
      setState('loading');
      const r = await search(term).catch(() => null);
      if (n !== seq.current) return;
      if (!r || !r.ok) { setState('error'); return; }
      // de-duplicate (a client can match by name and by contact)
      const seen = new Set<string>();
      setHits(r.data.filter((h) => { const k = h.type + h.id; if (seen.has(k)) return false; seen.add(k); return true; }));
      setSel(0);
      setState('done');
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const go = useCallback((h: SearchHit) => { onClose(); router.push(hitHref(h)); }, [onClose, router]);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(s + 1, shownHits.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === 'Enter' && shownHits[sel]) { e.preventDefault(); go(shownHits[sel]!); }
  };

  const view = short ? 'idle' : state;
  const shownHits = short ? [] : hits;
  const rows = shownHits.map((h, i) => ({ h, i, head: i === 0 || HIT_GROUP[shownHits[i - 1]!.type] !== HIT_GROUP[h.type] }));
  return (
    <div className="pal" onKeyDown={onKey}>
      <div className="pal__scrim" onClick={onClose} />
      <div className="pal__panel" role="dialog" aria-modal="true" aria-label="חיפוש">
        <div className="pal__input">
          <Search size={18} strokeWidth={1.6} aria-hidden />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש לקוח, טלפון, מייל, פרויקט, משימה או קובץ"
            role="combobox" aria-expanded={shownHits.length > 0} aria-controls="pal-list" aria-activedescendant={shownHits[sel] ? `pal-${sel}` : undefined} aria-autocomplete="list" />
          <button className="cb cb--ghost cb--icon cb--sm" onClick={onClose} aria-label="סגירה"><X aria-hidden /></button>
        </div>
        <div className="pal__results" id="pal-list" role="listbox" aria-label="תוצאות">
          {view === 'idle' ? <p className="pal__status">הקלד לפחות שני תווים. חצים לבחירה, Enter לפתיחה, Esc לסגירה.</p> : null}
          {view === 'loading' && !shownHits.length ? <p className="pal__status" aria-live="polite">מחפש…</p> : null}
          {view === 'error' ? <p className="pal__status" role="alert">החיפוש לא זמין כרגע. נסה שוב.</p> : null}
          {view === 'done' && !shownHits.length ? <p className="pal__status" aria-live="polite">אין תוצאות ל״{q.trim()}״</p> : null}
          {rows.map(({ h, i, head }) => {
            const Icon = HIT_ICON[h.type];
            return (
              <div key={h.type + h.id}>
                {head ? <div className="pal__group">{HIT_GROUP[h.type]}</div> : null}
                <div id={`pal-${i}`} role="option" aria-selected={i === sel} className="pal__opt" onMouseEnter={() => setSel(i)} onClick={() => go(h)}>
                  <Icon aria-hidden /><span className="li__main"><span className="li__title">{h.title}</span>{h.sub ? <span className="li__sub">{h.sub}</span> : null}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
