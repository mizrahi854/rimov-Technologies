'use client';

import { AlertTriangle, Eye, EyeOff, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  useSyncExternalStore, createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState, useTransition,
  type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import type { ActionResult } from '@/lib/types';

/* ── Toasts ── */
type Toast = { id: number; text: string; kind: 'ok' | 'err' };
const ToastCtx = createContext<(text: string, kind?: 'ok' | 'err') => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: 'ok' | 'err' = 'ok') => {
    const id = Date.now() + Math.random();
    setList((l) => [...l.slice(-2), { id, text, kind }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), kind === 'err' ? 6000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {list.map((t) => <div key={t.id} className={`toast${t.kind === 'err' ? ' toast--err' : ''}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/**
 * Runs a server action, keeps the button busy, refreshes the server data on success and
 * reports the result. Errors stay next to the form (returned) and as a toast.
 */
export function useAction() {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(
    <T,>(fn: () => Promise<ActionResult<T>>, opts: { ok?: string; onOk?: (d: T) => void; refresh?: boolean } = {}) =>
      new Promise<ActionResult<T>>((resolve) => {
        setError(null);
        start(async () => {
          let r: ActionResult<T>;
          try {
            r = await fn();
          } catch {
            r = { ok: false, error: 'אין חיבור לשרת. השינוי לא נשמר' };
          }
          if (r.ok) {
            if (opts.ok) toast(opts.ok);
            opts.onOk?.(r.data);
            if (opts.refresh !== false) router.refresh();
          } else {
            setError(r.error);
            toast(r.error, 'err');
          }
          resolve(r);
        });
      }),
    [router, toast],
  );
  return { run, pending, error, setError };
}

/* ── Buttons ── */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'dark' | 'lime' | 'line' | 'ghost' | 'danger'; size?: 'sm' | 'big'; busy?: boolean; icon?: boolean; block?: boolean };
export function Button({ variant = 'line', size, busy, icon, block, className = '', children, disabled, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={`cb cb--${variant}${size ? ` cb--${size}` : ''}${icon ? ' cb--icon' : ''}${block ? ' cb--block' : ''} ${className}`}
    >
      {busy ? <span className="cb__spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

/* ── Fields ── */
export function Field({ label, hint, error, children, optional, className = '' }: { label: string; hint?: ReactNode; error?: string | null; optional?: boolean; children: (ids: { id: string; 'aria-describedby'?: string }) => ReactNode; className?: string }) {
  const id = useId();
  const dId = `${id}-d`;
  return (
    <div className={`cf ${className}`}>
      <label className="cf__label" htmlFor={id}>{label}{optional ? <small>רשות</small> : null}</label>
      {children({ id, 'aria-describedby': hint || error ? dId : undefined })}
      {error ? <p className="cf__err" id={dId}><AlertTriangle size={14} aria-hidden />{error}</p> : hint ? <p className="cf__hint" id={dId}>{hint}</p> : null}
    </div>
  );
}
export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`ci ${props.className ?? ''}`} />;
}
export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`ci ${props.className ?? ''}`} />;
}
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`ci ${props.className ?? ''}`} />;
}
export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw">
      <input {...props} type={show ? 'text' : 'password'} className="ci" dir="ltr" />
      <button type="button" className="pw__toggle" onClick={() => setShow((s) => !s)} aria-label={show ? 'הסתר סיסמה' : 'הצג סיסמה'}>
        {show ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
      </button>
    </div>
  );
}

export function Alert({ kind = 'info', children }: { kind?: 'err' | 'warn' | 'ok' | 'info'; children: ReactNode }) {
  return <div className={`alert alert--${kind}`} role={kind === 'err' ? 'alert' : undefined}><AlertTriangle aria-hidden /><div>{children}</div></div>;
}

const noop = () => () => {};
/** true after hydration, false on the server — without a setState-in-effect. */
export function useIsClient() {
  return useSyncExternalStore(noop, () => true, () => false);
}

/* ── Dialog: focus kept inside, Escape closes, focus returns. Bottom sheet on phones. ── */
export function Dialog({ open, onClose, title, children, footer, wide, drawer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean; drawer?: boolean }) {
  const panel = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const mounted = useIsClient();
  const closeRef = useRef(onClose);
  useLayoutEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    if (!open || !mounted) return;
    back.current = document.activeElement as HTMLElement;
    const el = panel.current;
    const first = el?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])');
    (first ?? el)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); closeRef.current(); }
      if (e.key === 'Tab' && el) {
        const f = [...el.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])')];
        if (!f.length) return;
        const [a, z] = [f[0]!, f[f.length - 1]!];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
      back.current?.focus?.();
    };
  }, [open, mounted]);
  if (!open || !mounted) return null;
  return createPortal(
    <div className="crm dlg-root" style={{ minHeight: 0, background: 'transparent' }}>
      <div className={`dlg${drawer ? ' dlg--drawer' : ''}`}>
        <div className="dlg__scrim" onClick={onClose} />
        <div ref={panel} className={`dlg__panel${wide ? ' dlg__panel--wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
          <div className="dlg__head">
            <h2 id={titleId}>{title}</h2>
            <button className="cb cb--ghost cb--icon cb--sm" onClick={onClose} aria-label="סגירה" data-close><X aria-hidden /></button>
          </div>
          <div className="dlg__body">{children}</div>
          {footer ? <div className="dlg__foot">{footer}</div> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}

/* ── Segmented tabs with a shared indicator that slides (transform + width only). ── */
export function Tabs<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: string; count?: number }[]; label: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState<{ x: number; w: number } | null>(null);
  const widths = items.map((t) => `${t.label}${t.count ?? ''}`).join('|');
  useLayoutEffect(() => {
    const el = wrap.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (el && wrap.current) {
      const r = el.getBoundingClientRect();
      const p = wrap.current.getBoundingClientRect();
      setPill({ x: r.left - p.left - 4 + wrap.current.scrollLeft, w: r.width });
    }
  }, [value, widths]);
  return (
    <div className="tabs" role="tablist" aria-label={label} ref={wrap}
      onKeyDown={(e) => {
        const i = items.findIndex((x) => x.value === value);
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const dir = (e.key === 'ArrowLeft' ? 1 : -1); // RTL: left = next
          const n = items[(i + dir + items.length) % items.length]!;
          onChange(n.value);
          requestAnimationFrame(() => wrap.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
        }
      }}>
      {pill ? <span className="tabs__pill" aria-hidden style={{ transform: `translateX(${pill.x}px)`, width: pill.w, left: 4 }} /> : null}
      {items.map((t) => (
        <button key={t.value} role="tab" type="button" className="tab" aria-selected={t.value === value} tabIndex={t.value === value ? 0 : -1} onClick={() => onChange(t.value)}>
          {t.label}{t.count !== undefined ? <span className="count">{t.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Empty({ title, children, action, center }: { title: string; children?: ReactNode; action?: ReactNode; center?: boolean }) {
  return <div className={`empty${center ? ' empty--center' : ''}`}><b>{title}</b>{children ? <p>{children}</p> : null}{action}</div>;
}

export function Skeleton({ h = 16, w = '100%' }: { h?: number; w?: number | string }) {
  return <div className="sk" style={{ height: h, width: w }} aria-hidden />;
}

/** Keeps phone numbers, e-mails and ids in the right direction inside Hebrew text. */
export function Ltr({ children }: { children: ReactNode }) {
  return <bdi dir="ltr">{children}</bdi>;
}
