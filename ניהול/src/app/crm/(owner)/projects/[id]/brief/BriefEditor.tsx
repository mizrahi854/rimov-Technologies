'use client';

import { Copy, ExternalLink, MessageCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { dateTime, waLink } from '@/lib/crm/format';
import { briefMessage, type BriefQuestion, type ProjectKit } from '@/lib/crm/flow';
import type { ProjectDetail } from '@/lib/crm/types';
import { Button, useAction, useToast } from '../../../../_components/ui';
import { markBriefSent, saveBrief } from '../../../../flow-actions';

/** The database returns object keys in its own order, so compare values, not raw JSON. */
const same = (l: BriefQuestion[]) => l.map((q) => [q.id, q.label.trim(), q.hint ?? '', q.group ?? '', !!q.long].join('|')).join('\n');

export function BriefEditor({ project: p, brief, template }: { project: ProjectDetail; brief: ProjectKit['brief']; template: BriefQuestion[] }) {
  const { run, pending, error } = useAction();
  const toast = useToast();
  const [qs, setQs] = useState<BriefQuestion[]>(brief?.questions ?? template);
  const [editing, setEditing] = useState(!brief?.answeredAt);
  const contact = p.contacts.find((c) => c.primary) ?? p.contacts[0] ?? null;
  const dirty = !brief || same(brief.questions) !== same(qs);
  const valid = qs.length > 0 && qs.every((q) => q.label.trim());

  const ensure = async () => {
    if (!dirty && brief) return brief.token;
    const r = await run(() => saveBrief(p.id, qs));
    return r.ok ? r.data.brief!.token : null;
  };
  const linkOf = (t: string) => `${window.location.origin}${BASE_PATH}/brief/${t}`;
  const send = async () => {
    // opened inside the click, so the phone does not block it
    const w = window.open('', '_blank');
    const t = await ensure();
    if (!t) { w?.close(); return; }
    const url = `${waLink(contact?.phone ?? null) ?? 'https://wa.me/'}?text=${encodeURIComponent(briefMessage(contact?.name.split(' ')[0] ?? '', linkOf(t)))}`;
    if (w) w.location.href = url; else window.location.href = url;
    void run(() => markBriefSent(p.id));
  };
  const copy = async () => {
    const t = await ensure();
    if (!t) return;
    try { await navigator.clipboard.writeText(linkOf(t)); toast('הקישור הועתק'); void run(() => markBriefSent(p.id)); } catch { toast('ההעתקה נכשלה', 'err'); }
  };

  return (
    <>
      <nav className="crumbs" aria-label="פירורי לחם"><Link href={`/crm/projects/${p.id}`}>{p.title}</Link></nav>
      <div className="fl-head" style={{ marginTop: 10 }}><h1>{brief?.answeredAt && !editing ? 'התשובות של הלקוח' : 'שאלון אפיון'}</h1>
        {brief?.answeredAt ? <Button onClick={() => setEditing((e) => !e)}>{editing ? 'לתשובות' : <><Pencil aria-hidden />עריכת השאלות</>}</Button> : null}</div>

      <div className="qed">
        {brief?.answeredAt && !editing ? (
          <dl className="qa">{brief.questions.filter((q) => brief.answers[q.id]).map((q) => <div key={q.id}><dt>{q.label}</dt><dd>{brief.answers[q.id]}</dd></div>)}</dl>
        ) : (
          <div>
            <ul className="qed__list">
              {qs.map((q, i) => (
                <li key={q.id}>
                  {q.group && q.group !== qs[i - 1]?.group ? <p className="qed__group">{q.group}</p> : null}
                  <div className="qed__q">
                    <input value={q.label} maxLength={300} aria-label={`שאלה ${i + 1}`} onChange={(e) => setQs((l) => l.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="מה לשאול?" />
                    <Button variant="ghost" size="sm" icon aria-label={`מחיקת שאלה ${i + 1}`} onClick={() => setQs((l) => l.filter((_, j) => j !== i))}><Trash2 aria-hidden /></Button>
                  </div>
                </li>
              ))}
            </ul>
            <Button style={{ marginTop: 14 }} onClick={() => setQs((l) => [...l, { id: `x${Date.now().toString(36)}`, label: '', hint: '', group: l.at(-1)?.group ?? '', long: true }])}><Plus aria-hidden />הוספת שאלה</Button>
          </div>
        )}
        <aside className="qed__side">
          <h2>{brief?.answeredAt ? `מולא ${dateTime(brief.answeredAt)}` : brief?.sentAt ? `נשלח ${dateTime(brief.sentAt)}` : `${qs.length} שאלות מוכנות`}</h2>
          <p>{brief?.answeredAt ? 'הלקוח יכול לעדכן תשובות באותו קישור.' : contact ? `ההודעה ל${contact.name} כבר כתובה. נשאר ללחוץ שליחה בוואטסאפ.` : 'אין איש קשר עם טלפון. אפשר להעתיק את הקישור.'}</p>
          <Button variant="primary" size="big" block busy={pending} disabled={!valid} onClick={send}><MessageCircle aria-hidden />שליחה בוואטסאפ</Button>
          <Button block disabled={pending || !valid} onClick={copy}><Copy aria-hidden />העתקת קישור</Button>
          {dirty ? <Button block disabled={pending || !valid} onClick={() => run(() => saveBrief(p.id, qs), { ok: 'השאלון נשמר' })}>שמירה בלי לשלוח</Button>
            : <a className="cb cb--line cb--block" href={`${BASE_PATH}/brief/${brief!.token}`} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />איך זה נראה ללקוח</a>}
          {error ? <p role="alert" style={{ color: '#ffb59a' }}>{error}</p> : null}
        </aside>
      </div>
    </>
  );
}
