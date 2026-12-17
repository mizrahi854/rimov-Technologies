'use client';

import { Printer } from 'lucide-react';

export function PrintButton() {
  return <button type="button" className="cb cb--line cb--sm noprint" onClick={() => window.print()}><Printer aria-hidden />הדפסה / PDF</button>;
}
