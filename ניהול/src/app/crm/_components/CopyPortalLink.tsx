'use client';

import { Check, Link2 } from 'lucide-react';
import { useState } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { Button } from './ui';

/** Copies the sign-up address a client gets. */
export function CopyPortalLink({ size, variant = 'line' }: { size?: 'sm'; variant?: 'line' | 'dark' }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    const url = `${location.origin}${BASE_PATH}/crm/portal/register`;
    try { await navigator.clipboard.writeText(url); setDone(true); setTimeout(() => setDone(false), 2500); }
    catch { prompt('הקישור לשליחה ללקוח', url); }
  };
  return <Button size={size} variant={variant} onClick={copy}>{done ? <Check aria-hidden /> : <Link2 aria-hidden />}<span aria-live="polite">{done ? 'הקישור הועתק' : 'העתקת קישור לפורטל'}</span></Button>;
}
