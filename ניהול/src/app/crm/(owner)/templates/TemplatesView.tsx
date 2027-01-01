'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { PROJECT_KIND } from '@/lib/crm/format';
import type { WorkTemplate } from '@/lib/crm/os';
import type { ProjectKind } from '@/lib/crm/types';
import '../../_components/os';
import { Button, Field, Input, Tabs, Textarea, useAction } from '../../_components/ui';
import { saveTemplate } from '../../os-actions';

const ORDER: ProjectKind[] = ['brand', 'shop', 'landing', 'crm', 'automation', 'maintenance', 'other'];
export function TemplatesView({ list }: { list: WorkTemplate[] }) {
  const kinds = ORDER.filter((k) => list.some((t) => t.kind === k));
  const [kind, setKind] = useState<ProjectKind>(kinds[0] ?? 'brand');
  const t = list.find((x) => x.kind === kind);
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>תבניות עבודה</h1><p className="muted">פרויקט חדש נפתח עם המשימות והתאריכים שכאן</p></div></div>
      <div className="os-bar"><Tabs label="סוג פרויקט" value={kind} onChange={setKind} items={kinds.map((k) => ({ value: k, label: PROJECT_KIND[k] }))} /></div>
      {t ? <Editor key={t.kind} t={t} /> : null}
    </>
  );
}

const lines = (s: string) => s.split('\n').map((x) => x.trim().slice(0, 200)).filter(Boolean);
function Editor({ t }: { t: WorkTemplate }) {
  const { run, pending, error } = useAction();
  const [auto, setAuto] = useState(t.auto);
  const [tasks, setTasks] = useState(() => t.tasks.map((x, i) => ({ key: i, title: x.title, day: String(x.day), items: (x.items ?? []).join('\n') })));
  const [hand, setHand] = useState(t.handover.join('\n'));
  const set = (key: number, v: Partial<(typeof tasks)[number]>) => setTasks((l) => l.map((x) => (x.key === key ? { ...x, ...v } : x)));
  const ok = tasks.every((x) => x.title.trim() && /^\d{1,3}$/.test(x.day) && Number(x.day) <= 365);
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void run(() => saveTemplate(t.kind, { auto, tasks: tasks.map((x) => ({ title: x.title.trim(), day: Number(x.day), items: lines(x.items) })), handover: lines(hand) }), { ok: 'התבנית נשמרה' }); }}>
      <section className="card card--pad stack">
        <label className="cc"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />ליצור את המשימות לבד כשנפתח פרויקט</label>
        {tasks.map((x, i) => (
          <div key={x.key} style={{ display: 'grid', gap: 8, borderTop: '1px solid var(--c-line)', paddingTop: 14 }}>
            <div className="row" style={{ flexWrap: 'nowrap' }}><Input aria-label={`משימה ${i + 1}`} value={x.title} onChange={(e) => set(x.key, { title: e.target.value })} maxLength={160} /><Input aria-label="כמה ימים מההתחלה" title="כמה ימים מההתחלה" inputMode="numeric" dir="ltr" value={x.day} onChange={(e) => set(x.key, { day: e.target.value.trim() })} style={{ width: 76, flex: 'none' }} /><span className="small muted" style={{ flex: 'none' }}>ימים</span><Button icon variant="ghost" aria-label={`מחיקת ${x.title}`} onClick={() => setTasks((l) => l.filter((y) => y.key !== x.key))}><Trash2 aria-hidden /></Button></div>
            <Textarea aria-label={`תתי משימות של ${x.title}`} rows={Math.max(1, lines(x.items).length)} style={{ minHeight: 48 }} value={x.items} onChange={(e) => set(x.key, { items: e.target.value })} placeholder="תת משימה בכל שורה" />
          </div>))}
        <div><Button disabled={tasks.length >= 40} onClick={() => setTasks((l) => [...l, { key: Math.max(0, ...l.map((x) => x.key)) + 1, title: '', day: l.at(-1)?.day ?? '0', items: '' }])}><Plus aria-hidden />משימה</Button></div>
      </section>
      <section className="card card--pad"><Field label="מה בודקים לפני מסירה" hint="בדיקה אחת בכל שורה">{(a) => <Textarea {...a} rows={Math.min(14, lines(hand).length + 2)} value={hand} onChange={(e) => setHand(e.target.value)} />}</Field></section>
      {error ? <p className="cf__err" role="alert">{error}</p> : null}
      <div><Button type="submit" variant="primary" size="big" busy={pending} disabled={!ok}>שמירה</Button></div>
    </form>
  );
}
