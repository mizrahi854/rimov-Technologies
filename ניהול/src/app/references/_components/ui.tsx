'use client';

import { X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

/** Keeps a bottom sheet above the iOS keyboard (visualViewport shrinks, layout viewport does not). */
function useKeyboardInset(active: boolean) {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const update = () => setInset(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
    };
  }, [active]);
  return inset;
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
  labelId,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  labelId: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const inset = useKeyboardInset(open);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // showModal focuses the first control (the close button); move focus to the field meant for input.
      d.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={labelId}
      style={{ '--kb': `${inset}px` } as React.CSSProperties}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="sheet__panel">
          <div className="sheet__grip" aria-hidden />
          <header className="sheet__head">
            <h2 id={labelId} className="sheet__title">{title}</h2>
            <button type="button" className="iconbtn" onClick={onClose} aria-label="סגור">
              <X size={20} strokeWidth={1.5} aria-hidden />
            </button>
          </header>
          <div className="sheet__body">{children}</div>
          {footer && <footer className="sheet__foot">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

export interface ToastData {
  id: number;
  text: string;
  tone?: 'ok' | 'error';
  action?: { label: string; run: () => void };
}

export function useToast() {
  const [toast, setToast] = useState<ToastData | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((t: Omit<ToastData, 'id'>, ms = 6000) => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ ...t, id: Date.now() });
    timer.current = setTimeout(() => setToast(null), ms);
  }, []);
  const hide = useCallback(() => setToast(null), []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return { toast, show, hide };
}

export function Toast({ toast, onClose }: { toast: ToastData | null; onClose: () => void }) {
  return (
    <div className="toast-region" aria-live="polite" aria-atomic="true">
      {toast && (
        <div key={toast.id} className={`toast${toast.tone === 'error' ? ' toast--error' : ''}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
          <span className="toast__text">{toast.text}</span>
          {toast.action && (
            <button
              type="button"
              className="toast__action"
              onClick={() => {
                toast.action!.run();
                onClose();
              }}
            >
              {toast.action.label}
            </button>
          )}
          <button type="button" className="toast__close" onClick={onClose} aria-label="סגור הודעה">
            <X size={16} strokeWidth={1.75} aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

export function Url({ href, className }: { href: string; className?: string }) {
  return (
    <bdi dir="ltr" className={`url ${className ?? ''}`}>
      {href.replace(/^https:\/\/(www\.)?/, '')}
    </bdi>
  );
}
