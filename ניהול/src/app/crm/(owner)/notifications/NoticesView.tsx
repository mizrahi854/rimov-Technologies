'use client';

import { AlarmClock, CheckCheck, Settings2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { dateTime, relDay, time } from '@/lib/crm/format';
import type { Notice, NoticeRules } from '@/lib/crm/os';
import '../../_components/os';
import { Button, Dialog, Empty, Field, Select, Tabs, useAction } from '../../_components/ui';
import { actNotice, saveNoticeRules } from '../../os-actions';

const at = (d: number, h: number) => { const x = new Date(); x.setDate(x.getDate() + d); x.setHours(h, 0, 0, 0); return x.toISOString(); };
const SNOOZE: [string, () => string][] = [['שעה', () => new Date(Date.now() + 36e5).toISOString()], ['מחר בבוקר', () => at(1, 9)], ['בעוד שבוע', () => at(7, 9)]];
const KINDS: [keyof NoticeRules['days'], string][] = [['delivery', 'מסירת פרויקט'], ['task', 'משימה'], ['payment', 'תשלום צפוי'], ['renewal', 'חידוש דומיין, אחסון ותחזוקה'], ['content', 'פרסום תוכן'], ['goal', 'סוף יעד']];
const DAYS: [number, string][] = [[30, 'חודש'], [14, 'שבועיים'], [7, 'שבוע'], [2, 'יומיים'], [1, 'יום'], [0, 'באותו יום']];

export function NoticesView({ items, rules, all }: { items: Notice[]; rules: NoticeRules; all: boolean }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const [snooze, setSnooze] = useState<Notice | null>(null);
  const [edit, setEdit] = useState(false);
  const open = items.filter((n) => !n.readAt && !n.snoozedUntil);
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>{open.length ? `${open.length} התראות חדשות` : 'התראות'}</h1></div>
        <div className="page-head__end">{open.length > 1 ? <Button busy={pending} onClick={() => run(() => actNotice(null, 'read'), { ok: 'הכול סומן כנקרא' })}><CheckCheck aria-hidden />לסמן הכול כנקרא</Button> : null}<Button onClick={() => setEdit(true)}><Settings2 aria-hidden />מתי להתריע</Button></div></div>
      <div className="os-bar"><Tabs label="אילו התראות" value={all ? 'all' : 'open'} onChange={(v) => router.replace(v === 'all' ? '/crm/notifications?all=1' : '/crm/notifications')} items={[{ value: 'open', label: 'לא נקראו' }, { value: 'all', label: 'כולן' }]} /></div>
      <div className="card">{items.length ? <div className="list">{items.map((n) => (
        <div key={n.id} className="li ntc" style={{ flexWrap: 'wrap', opacity: n.readAt ? .62 : 1 }}>
          <Link href={n.path} className="li__main" onClick={() => { if (!n.readAt) void run(() => actNotice(n.id, 'read'), { refresh: false }); }}><span className="li__title os-wrap">{n.title}</span><span className="li__sub os-wrap">{n.body ? `${n.body} · ` : ''}{n.snoozedUntil ? `נדחה עד ${dateTime(n.snoozedUntil)}` : `${relDay(n.at)} ${time(n.at)}`}</span></Link>
          <span className="li__end"><Button size="sm" variant="ghost" onClick={() => setSnooze(n)}><AlarmClock aria-hidden />אחר כך</Button><Button size="sm" disabled={pending} onClick={() => run(() => actNotice(n.id, n.readAt ? 'unread' : 'read'))}>{n.readAt ? 'לא נקרא' : 'קראתי'}</Button></span>
        </div>))}</div> : <Empty center title="אין התראות חדשות">מסירות, תשלומים, חידושים ומשימות יופיעו כאן לפני הזמן.</Empty>}</div>
      <Dialog open={!!snooze} onClose={() => setSnooze(null)} title="להזכיר שוב"><div className="stack">{SNOOZE.map(([l, f]) => <Button key={l} block busy={pending} onClick={async () => { const r = await run(() => actNotice(snooze!.id, 'snooze', f()), { ok: `אזכיר: ${l}` }); if (r.ok) setSnooze(null); }}>{l}</Button>)}</div></Dialog>
      {edit ? <Rules rules={rules} onClose={() => setEdit(false)} /> : null}
    </>
  );
}

function Rules({ rules, onClose }: { rules: NoticeRules; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [r, setR] = useState(rules);
  const hours = Array.from({ length: 25 }, (_, i) => i);
  return (
    <Dialog open wide onClose={onClose} title="מתי להתריע" footer={<Button variant="primary" busy={pending} disabled={r.to <= r.from} onClick={async () => { const x = await run(() => saveNoticeRules(r), { ok: 'נשמר' }); if (x.ok) onClose(); }}>שמירה</Button>}>
      <div className="cform">
        {KINDS.map(([k, l]) => <fieldset key={k} className="opts"><legend>{l}</legend><div>{DAYS.map(([d, t]) => <button key={d} type="button" aria-pressed={r.days[k].includes(d)} onClick={() => setR({ ...r, days: { ...r.days, [k]: r.days[k].includes(d) ? r.days[k].filter((x) => x !== d) : [...r.days[k], d].sort((a, b) => b - a) } })}>{t}</button>)}</div></fieldset>)}
        <div className="cgrid">
          <Field label="הצעת מחיר בלי תשובה">{(a) => <Select {...a} value={r.quoteDays} onChange={(e) => setR({ ...r, quoteDays: Number(e.target.value) })}>{[1, 2, 3, 5, 7, 14].map((d) => <option key={d} value={d}>{d === 1 ? 'אחרי יום' : `אחרי ${d} ימים`}</option>)}</Select>}</Field><span />
          <Field label="לטלפון משעה">{(a) => <Select {...a} value={r.from} onChange={(e) => setR({ ...r, from: Number(e.target.value) })}>{hours.slice(0, 24).map((h) => <option key={h} value={h}>{h}:00</option>)}</Select>}</Field>
          <Field label="עד שעה" error={r.to <= r.from ? 'צריך להיות אחרי שעת ההתחלה' : null}>{(a) => <Select {...a} value={r.to} onChange={(e) => setR({ ...r, to: Number(e.target.value) })}>{hours.slice(1).map((h) => <option key={h} value={h}>{h}:00</option>)}</Select>}</Field>
        </div>
        <label className="cc"><input type="checkbox" checked={r.push} onChange={(e) => setR({ ...r, push: e.target.checked })} />לשלוח גם לטלפון ולמחשב שאישרתם בהם התראות</label>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
