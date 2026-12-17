'use client';

import { Check, Copy, ExternalLink, Share2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { buildPrompt, claudeUrl, describeRef, isPromptable } from '@/lib/build-prompt';
import type { RefItem } from '@/lib/types';
import { listItems } from '../actions';
import { copyText } from './CopyLinkButton';
import { Cover } from './Preview';
import { Sheet } from './ui';

type Load = { state: 'loading' } | { state: 'error'; error: string } | { state: 'ready'; items: RefItem[] };

/** Pick references from one category → a ready prompt that explains how to build the same thing. */
export function PromptSheet({ open, onClose, categoryId, categoryName }: { open: boolean; onClose: () => void; categoryId: string; categoryName: string }) {
  return (
    <Sheet open={open} onClose={onClose} title={`פרומט מ־${categoryName}`} labelId="prompt-sheet">
      {open && <PromptBody categoryId={categoryId} categoryName={categoryName} />}
    </Sheet>
  );
}

function PromptBody({ categoryId, categoryName }: { categoryId: string; categoryName: string }) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [goal, setGoal] = useState('');
  const [off, setOff] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<'ok' | 'fail' | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    void listItems('category', { categoryId, limit: 200 }).then((r) => {
      if (!alive) return;
      setLoad(r.ok ? { state: 'ready', items: r.data.items.filter(isPromptable) } : { state: 'error', error: r.error });
    });
    return () => {
      alive = false;
    };
  }, [categoryId, attempt]);

  const items = useMemo(() => (load.state === 'ready' ? load.items : []), [load]);
  const chosen = useMemo(() => items.filter((i) => !off.has(i.id)), [items, off]);
  const prompt = useMemo(() => buildPrompt({ goal, categoryName, items: chosen }), [goal, categoryName, chosen]);
  const toggle = (id: string) =>
    setOff((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allOn = off.size === 0;

  const copy = async () => {
    const ok = await copyText(prompt);
    setCopied(ok ? 'ok' : 'fail');
    setTimeout(() => setCopied(null), 2200);
  };
  const share = async () => {
    try {
      await navigator.share({ text: prompt });
    } catch {
      /* dismissed */
    }
  };

  if (load.state === 'loading') return <p className="muted prompt__state" role="status">טוען את הרפרנסים…</p>;
  if (load.state === 'error') {
    return (
      <div className="state state--error" role="alert">
        <p>{load.error}</p>
        <button type="button" className="btn btn--line btn--sm" onClick={() => { setLoad({ state: 'loading' }); setAttempt((a) => a + 1); }}>נסה שוב</button>
      </div>
    );
  }
  if (!items.length) return <p className="muted prompt__state">אין עדיין בקטגוריה הזו רפרנסים עם קישור או תיאור.</p>;

  return (
    <div className="prompt">
      <label className="field">
        <span className="field__label">מה תרצה לבנות?</span>
        <input
          className="input"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          maxLength={200}
          placeholder={`למשל: ${categoryName} בחצר שלי`}
          enterKeyHint="done"
        />
      </label>

      <div className="block">
        <div className="prompt__listhead">
          <h3 className="block__label">רפרנסים לפרומט · {chosen.length} מתוך {items.length}</h3>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => setOff(allOn ? new Set(items.map((i) => i.id)) : new Set())}>
            {allOn ? 'נקה הכול' : 'בחר הכול'}
          </button>
        </div>
        <ul className="picklist">
          {items.map((it) => {
            const on = !off.has(it.id);
            return (
              <li key={it.id}>
                <button type="button" className={`pick${on ? ' is-on' : ''}`} onClick={() => toggle(it.id)} aria-pressed={on}>
                  <span className="pick__box" aria-hidden>{on && <Check size={15} strokeWidth={2.6} />}</span>
                  <span className="prompt__thumb" aria-hidden><Cover item={it} /></span>
                  <span className="pick__name prompt__ref">
                    <span>{it.title || it.note || describeRef(it)}</span>
                    {(it.title || it.note) && <span className="pick__count">{describeRef(it)}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="block">
        <h3 className="block__label">הפרומט</h3>
        <pre className="prompt__text" dir="rtl" tabIndex={0} aria-label="הפרומט שנוצר">{prompt}</pre>
      </div>

      <div className="prompt__actions">
        <button type="button" className="btn btn--primary btn--block" onClick={copy} disabled={!chosen.length} aria-live="polite">
          {copied === 'ok' ? <Check size={18} strokeWidth={2.2} aria-hidden /> : <Copy size={18} strokeWidth={1.8} aria-hidden />}
          {copied === 'ok' ? 'הפרומט הועתק' : copied === 'fail' ? 'ההעתקה נכשלה' : 'העתק פרומט'}
        </button>
        <div className="row prompt__more">
          <a className={`btn btn--tinted btn--sm${chosen.length ? '' : ' is-disabled'}`} href={claudeUrl(prompt)} target="_blank" rel="noopener noreferrer" aria-disabled={!chosen.length}>
            <ExternalLink size={16} strokeWidth={1.8} aria-hidden /> פתח ב־Claude
          </a>
          {typeof navigator !== 'undefined' && 'share' in navigator && (
            <button type="button" className="btn btn--tinted btn--sm" onClick={share} disabled={!chosen.length}>
              <Share2 size={16} strokeWidth={1.8} aria-hidden /> שתף
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
