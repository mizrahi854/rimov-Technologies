'use client';

import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { date } from '@/lib/crm/format';
import { IDEA, type SiteIdea } from '@/lib/crm/os';
import type { SiteDetail } from '@/lib/crm/types';
import '../../../_components/os';
import { Button, Input, Select, useAction } from '../../../_components/ui';
import { saveBackup, siteIdea } from '../../../os-actions';

export function SiteIdeas({ siteId, ideas }: { siteId: string; ideas: SiteIdea[] }) {
  const { run, pending, error } = useAction();
  const [kind, setKind] = useState<keyof typeof IDEA>('upgrade'); const [body, setBody] = useState('');
  return (
    <section className="card card--pad"><h2 className="h3" style={{ marginBottom: 8 }}>רעיונות ושדרוגים</h2>
      {(Object.keys(IDEA) as (keyof typeof IDEA)[]).map((k) => { const l = ideas.filter((i) => i.kind === k); return l.length ? <div key={k} style={{ marginBottom: 10 }}><p className="small muted">{IDEA[k]}</p>{l.map((i) => <label key={i.id} className="ck" data-on={!!i.doneAt}><input type="checkbox" checked={!!i.doneAt} disabled={pending} onChange={() => run(() => siteIdea(siteId, i.id, { done: !i.doneAt }))} /><span>{i.body}</span><button type="button" className="cb cb--ghost cb--icon cb--sm" aria-label={`הסרת ${i.body}`} disabled={pending} onClick={(e) => { e.preventDefault(); void run(() => siteIdea(siteId, i.id, { remove: true }), { ok: 'הוסר' }); }}><X aria-hidden /></button></label>)}</div> : null; })}
      <form className="row" onSubmit={async (e) => { e.preventDefault(); if (body.trim().length < 2) return; const r = await run(() => siteIdea(siteId, null, { kind, body }), { ok: 'נוסף' }); if (r.ok) setBody(''); }}><Select aria-label="סוג" value={kind} onChange={(e) => setKind(e.target.value as keyof typeof IDEA)} style={{ width: 150 }}>{Object.entries(IDEA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select><Input aria-label="רעיון חדש" value={body} onChange={(e) => setBody(e.target.value)} placeholder="מה אפשר לשפר באתר?" maxLength={500} style={{ flex: 1, minWidth: 180 }} /><Button type="submit" icon aria-label="הוספה" disabled={body.trim().length < 2 || pending}><Plus aria-hidden /></Button></form>
      {error ? <p className="cf__err" role="alert">{error}</p> : null}
    </section>
  );
}

export function SiteHealth({ s, today }: { s: SiteDetail; today: string }) {
  const { run, pending, error } = useAction();
  const [day, setDay] = useState(today); const [note, setNote] = useState('');
  return (
    <section className="card card--pad stack" style={{ gap: 10 }}><h2 className="h3">SSL וגיבוי</h2>
      <p className="small">SSL: {s.sslExpiresOn ? `בתוקף עד ${date(s.sslExpiresOn)}. נבדק אוטומטית מול האתר` : 'ייבדק בבדיקת הזמינות הבאה'}</p><p className="small">גיבוי אחרון: {s.backupOn ? `${date(s.backupOn)}${s.backupNote ? `, ${s.backupNote}` : ''}` : 'עוד לא נרשם'}</p>
      <form className="row" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => saveBackup(s.id, day, note), { ok: 'הגיבוי נרשם' }); if (r.ok) setNote(''); }}><Input type="date" dir="ltr" aria-label="תאריך הגיבוי" max={today} value={day} onChange={(e) => setDay(e.target.value)} required style={{ width: 160 }} /><Input aria-label="איפה הגיבוי נשמר" value={note} onChange={(e) => setNote(e.target.value)} placeholder="איפה נשמר?" maxLength={200} style={{ flex: 1, minWidth: 130 }} /><Button type="submit" size="sm" busy={pending}>עשיתי גיבוי</Button></form>
      {error ? <p className="cf__err" role="alert">{error}</p> : null}</section>
  );
}
