'use client';

import { Pencil, Sparkles, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DeleteSheet, RenameSheet } from './CategorySheets';
import { PromptSheet } from './PromptSheet';

export function CategoryTools({ id, name }: { id: string; name: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<'rename' | 'delete' | 'prompt' | null>(null);
  return (
    <div className="cattools">
      <button type="button" className="btn btn--primary btn--sm cattools__prompt" onClick={() => setMode('prompt')}>
        <Sparkles size={15} strokeWidth={1.8} aria-hidden /> צור פרומט
      </button>
      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setMode('rename')}>
        <Pencil size={15} strokeWidth={1.6} aria-hidden /> שנה שם
      </button>
      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setMode('delete')}>
        <Trash2 size={15} strokeWidth={1.6} aria-hidden /> מחק
      </button>
      <PromptSheet open={mode === 'prompt'} onClose={() => setMode(null)} categoryId={id} categoryName={name} />
      <RenameSheet target={mode === 'rename' ? { id, name } : null} onClose={() => setMode(null)} onDone={() => { setMode(null); router.refresh(); }} />
      <DeleteSheet target={mode === 'delete' ? { id, name } : null} onClose={() => setMode(null)} onDone={() => router.replace('/references?view=categories')} />
    </div>
  );
}
