'use client';

import { Check, Copy } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ils } from '@/lib/crm/format';
import { Button, useToast } from './ui';
import './os.css';

export const num = (v: number, unit: 'ils' | 'count' = 'count') => (unit === 'ils' ? ils(Math.round(v / 100) * 100) : v.toLocaleString('he-IL'));
/** What people type in a sum field → agorot. Zero is a real answer here. */
export const agorot = (s: string) => { const t = s.replace(/[₪,\s]/g, ''); return /^\d{1,9}(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : null; };

export function CopyButton({ text, children, onCopied, variant = 'line' }: { text: string; children: ReactNode; onCopied?: () => void; variant?: 'line' | 'ghost' }) {
  const toast = useToast();
  const [done, setDone] = useState(false);
  return <Button variant={variant} onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); toast('הועתק'); onCopied?.(); setTimeout(() => setDone(false), 2000); } catch { toast('ההעתקה נכשלה', 'err'); } }}>{done ? <Check aria-hidden /> : <Copy aria-hidden />}{children}</Button>;
}

export function Meter({ value, mark, label }: { value: number; mark?: number | null; label: string }) {
  return <div className="os-meter" role="progressbar" aria-label={label} aria-valuenow={Math.min(100, value)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />{mark && mark < 100 ? <em style={{ insetInlineStart: `${mark}%` }} title="כאן צריך להיות היום" /> : null}</div>;
}

export interface Bar { key: string; label: string; full: string; value: number; target?: number | null }
/** Columns in one scale. Tapping a column reads it out; the dark line is the target. */
export function Bars({ items, unit = 'count', at, name }: { items: Bar[]; unit?: 'ils' | 'count'; at?: string; name: string }) {
  const [pick, setPick] = useState(at ?? items[items.length - 1]?.key);
  const max = Math.max(1, ...items.flatMap((b) => [b.value, b.target ?? 0]));
  const b = items.find((x) => x.key === pick) ?? items[0];
  const every = Math.ceil(items.length / 12);
  return (
    <>
      <p className="os-read" aria-live="polite">{b ? <><span>{b.full}</span><b className="num">{num(b.value, unit)}</b>{b.target ? <span className="muted">יעד {num(b.target, unit)} · {Math.round((b.value / b.target) * 100)}%</span> : null}</> : null}</p>
      <div className="os-bars" data-many={items.length > 14} role="group" aria-label={name}>
        {items.map((x, i) => (
          <button key={x.key} type="button" aria-pressed={x.key === b?.key} onClick={() => setPick(x.key)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPick(x.key); }} onFocus={() => setPick(x.key)}
            aria-label={`${x.full}: ${num(x.value, unit)}${x.target ? `, יעד ${num(x.target, unit)}` : ''}`}>
            <span>{x.value > 0 ? <i style={{ height: `${Math.max(1.5, (x.value / max) * 96)}%` }} /> : null}{x.target ? <em style={{ bottom: `${(x.target / max) * 96}%` }} /> : null}</span>
            <small data-mid={i % (every * 2) !== 0}>{i % every ? '' : x.label}</small>
          </button>))}
      </div>
    </>
  );
}

export function HBars({ rows, unit = 'count', empty }: { rows: { name: string; value: number; note?: string }[]; unit?: 'ils' | 'count'; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return rows.length ? <ul className="os-h">{rows.map((r) => <li key={r.name}><span>{r.name}</span><span><i style={{ width: `${(r.value / max) * 100}%` }} /></span><b className="num">{num(r.value, unit)}{r.note ? <small className="muted"> {r.note}</small> : null}</b></li>)}</ul> : <p className="muted">{empty}</p>;
}
export const Stars = ({ n }: { n: number | null }) => (n ? <span className="os-stars" role="img" aria-label={`${n} מתוך 5 כוכבים`}>{'★'.repeat(n)}<span style={{ color: '#d9d5dc' }}>{'★'.repeat(5 - n)}</span></span> : null);
