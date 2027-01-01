'use client';

import { ChevronLeft, ChevronRight, ExternalLink, Plus } from 'lucide-react';
import { useState, type CSSProperties } from 'react';
import { agorot, CopyButton } from '@/app/crm/_components/os';
import { Button, Dialog, Empty, Field, Input, Select, Tabs, Textarea, useAction } from '@/app/crm/_components/ui';
import { moveItem, saveCampaign, saveContent } from '@/app/crm/os-actions';
import { dateShort, fromLocalInput, ils, isoDay, relDay, time, toLocalInput } from '@/lib/crm/format';
import { addMonths, CONTENT_KIND, CONTENT_STATE, monthGrid, type Campaign, type Content, type ContentKind, type ContentState } from '@/lib/crm/os';
import type { ShelfItem } from '@/lib/crm/types';

const TONE: Record<ContentState, string> = { idea: '#8a858e', draft: '#a3661b', ready: '#2f6fdb', published: '#1c7a46' };
type View = 'month' | 'board' | 'ideas' | 'campaigns';

export function ContentBoard({ today, items, campaigns, openId, assets }: { today: string; items: Content[]; campaigns: Campaign[]; openId: string | null; assets: ShelfItem[] }) {
  const { run } = useAction();
  const [view, setView] = useState<View>('month');
  const [m, setM] = useState(today);
  const [open, setOpen] = useState<Content | { day: string | null } | null>(items.find((i) => i.id === openId) ?? null);
  const [camp, setCamp] = useState<Campaign | 'new' | null>(null);
  const [drag, setDrag] = useState<Content | null>(null);
  const day = (i: Content) => (i.publishAt ? isoDay(i.publishAt) : null);
  const ideas = items.filter((i) => i.state === 'idea' && !i.publishAt);
  const late = items.filter((i) => i.state !== 'published' && i.publishAt && day(i)! < today);
  const item = (i: Content) => <button key={i.id} type="button" className="cn" onClick={() => setOpen(i)}><span>{i.title}</span><span className="small muted">{CONTENT_KIND[i.kind]}{i.publishAt ? ` · ${relDay(i.publishAt)} ${time(i.publishAt)}` : ''}</span></button>;
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>לוח תוכן</h1></div><div className="page-head__end">{view === 'campaigns' ? <Button variant="primary" onClick={() => setCamp('new')}><Plus aria-hidden />קמפיין חדש</Button> : <><Button onClick={() => setOpen({ day: null })}>רעיון חדש</Button><Button variant="primary" onClick={() => setOpen({ day: today })}><Plus aria-hidden />תוכן חדש</Button></>}</div></div>
      {late.length ? <div className="alert alert--warn" style={{ marginBottom: 16 }}><div>{late.length === 1 ? `״${late[0]!.title}״ היה צריך לעלות ${relDay(late[0]!.publishAt)}` : `${late.length} תכנים עברו את מועד הפרסום`}</div></div> : null}
      <div className="os-bar"><Tabs label="תצוגה" value={view} onChange={setView} items={[{ value: 'month', label: 'חודש' }, { value: 'board', label: 'בעבודה' }, { value: 'ideas', label: 'בנק רעיונות', count: ideas.length }, { value: 'campaigns', label: 'קמפיינים' }]} />
        {view === 'month' ? <span className="end"><Button icon size="sm" aria-label="חודש קודם" onClick={() => setM(addMonths(m, -1))}><ChevronRight aria-hidden /></Button><b>{new Date(`${m}T12:00:00Z`).toLocaleDateString('he-IL', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><Button icon size="sm" aria-label="חודש הבא" onClick={() => setM(addMonths(m, 1))}><ChevronLeft aria-hidden /></Button></span> : null}</div>
      {view === 'month' ? <>
        <div className="cal"><div className="cal__dow" aria-hidden>{['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'].map((d) => <span key={d}>{d}</span>)}</div>
          {monthGrid(m).map((w) => <div key={w[0]} className="cal__week">{w.map((d) => <div key={d} className="cal__day" data-out={d.slice(0, 7) !== m.slice(0, 7)} data-today={d === today} onDragOver={(e) => drag && e.preventDefault()} onDrop={(e) => { e.preventDefault(); const i = drag; setDrag(null); if (i && day(i) && day(i) !== d) void run(() => moveItem('content', i.id, day(i)!, d), { ok: 'התאריך עודכן' }); }}>
            <button type="button" className="cal__n num" aria-label={`תוכן חדש ב־${dateShort(d)}`} onClick={() => setOpen({ day: d })}>{Number(d.slice(8))}</button>
            {items.filter((i) => day(i) === d).map((i) => <button key={i.id} type="button" className="cal__i" style={{ '--k': TONE[i.state] } as CSSProperties} draggable onDragStart={() => setDrag(i)} onDragEnd={() => setDrag(null)} onClick={() => setOpen(i)} title={`${CONTENT_KIND[i.kind]} · ${CONTENT_STATE[i.state]}`}><span className="os-dot" aria-hidden /><span>{i.title}</span></button>)}</div>)}</div>)}</div>
        <div className="phone-only cn__cols" style={{ marginTop: 12 }}>{items.filter((i) => day(i)?.slice(0, 7) === m.slice(0, 7)).map(item)}</div>
        <div className="os-chips" style={{ marginTop: 12 }}>{(Object.keys(TONE) as ContentState[]).map((s) => <span key={s} className="small" style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginInlineEnd: 10, '--k': TONE[s] } as CSSProperties}><span className="os-dot" aria-hidden />{CONTENT_STATE[s]}</span>)}</div></>
      : view === 'board' ? <div className="cn__cols">{(['draft', 'ready', 'published'] as const).map((s) => { const l = items.filter((i) => i.state === s || (s === 'draft' && i.state === 'idea' && i.publishAt)); return <section key={s}><h2>{CONTENT_STATE[s]} <span className="muted">{l.length}</span></h2>{l.length ? (s === 'published' ? [...l].reverse().slice(0, 15) : l).map(item) : <p className="small muted" style={{ paddingInline: 4 }}>ריק</p>}</section>; })}</div>
      : view === 'ideas' ? (ideas.length ? <div className="gl">{ideas.map(item)}</div> : <div className="card"><Empty center title="עוד אין רעיונות" action={<Button onClick={() => setOpen({ day: null })}>רעיון ראשון</Button>}>כותבים כאן כל מה שעולה בראש, ומוסיפים תאריך כשמוכנים.</Empty></div>)
      : campaigns.length ? <div className="gl">{campaigns.map((c) => <button key={c.id} type="button" className="gl__c" onClick={() => setCamp(c)}><header><span>{c.name}</span></header>{c.goal ? <p className="small muted" style={{ margin: 0 }}>{c.goal}</p> : null}<div className="gl__f"><span>{c.startsOn ? `${dateShort(c.startsOn)}${c.endsOn ? ` עד ${dateShort(c.endsOn)}` : ''}` : 'בלי תאריכים'}</span>{c.budgetAgorot ? <span>תקציב {ils(c.budgetAgorot)}</span> : null}<span>{c.posts} תכנים</span><span>{c.visits} כניסות לאתר</span><span>{c.leads} פניות</span>{c.reach ? <span>חשיפה {c.reach.toLocaleString('he-IL')}</span> : null}</div></button>)}</div> : <div className="card"><Empty center title="עוד אין קמפיינים" action={<Button variant="primary" onClick={() => setCamp('new')}>קמפיין ראשון</Button>}>קמפיין מחבר בין תכנים, כניסות לאתר ופניות.</Empty></div>}
      {open ? <Editor key={'id' in open ? open.id : 'new'} i={'id' in open ? open : null} day={'day' in open ? open.day : null} campaigns={campaigns} assets={assets} onClose={() => setOpen(null)} /> : null}
      {camp ? <CampaignDialog c={camp === 'new' ? null : camp} onClose={() => setCamp(null)} /> : null}
    </>
  );
}

const NUMS = [['reach', 'חשיפה'], ['likes', 'לייקים'], ['saves', 'שמירות'], ['replies', 'תגובות והודעות']] as const;
function Editor({ i, day, campaigns, assets, onClose }: { i: Content | null; day: string | null; campaigns: Campaign[]; assets: ShelfItem[]; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [f, setF] = useState({ title: i?.title ?? '', kind: i?.kind ?? ('post' as ContentKind), state: i?.state ?? ((day ? 'draft' : 'idea') as ContentState), at: i?.publishAt ? toLocalInput(i.publishAt) : day ? `${day}T19:00` : '', caption: i?.caption ?? '', assetUrl: i?.assetUrl ?? '', link: i?.link ?? '', campaignId: i?.campaignId ?? '', reach: i?.reach?.toString() ?? '', likes: i?.likes?.toString() ?? '', saves: i?.saves?.toString() ?? '', replies: i?.replies?.toString() ?? '' });
  const set = (v: Partial<typeof f>) => setF((x) => ({ ...x, ...v }));
  const urls = [f.assetUrl, f.link].every((u) => !u || /^https:\/\/\S+$/.test(u)), nums = NUMS.every(([k]) => /^\d{0,9}$/.test(f[k]));
  const refs = assets.filter((a) => a.url);
  const save = async (archived = false) => { const { at, ...x } = f; const r = await run(() => saveContent(i?.id ?? null, archived ? { archived: true } : { ...x, publishAt: at ? fromLocalInput(at) ?? '' : '' }), { ok: archived ? 'הוסר' : 'נשמר' }); if (r.ok) onClose(); };
  return (
    <Dialog open wide onClose={onClose} title={i ? i.title : 'תוכן חדש'} footer={<><Button variant="primary" busy={pending} disabled={!f.title.trim() || !urls || !nums} onClick={() => save()}>שמירה</Button>{i ? <Button variant="ghost" disabled={pending} onClick={() => save(true)}>להסיר</Button> : null}</>}>
      <div className="cform">
        <Field label="על מה?">{(a) => <Input {...a} value={f.title} onChange={(e) => set({ title: e.target.value })} maxLength={160} />}</Field>
        <fieldset className="opts"><legend>סוג</legend><div>{Object.entries(CONTENT_KIND).map(([k, l]) => <button key={k} type="button" aria-pressed={f.kind === k} onClick={() => set({ kind: k as ContentKind })}>{l}</button>)}</div></fieldset>
        <fieldset className="opts"><legend>מצב</legend><div>{Object.entries(CONTENT_STATE).map(([k, l]) => <button key={k} type="button" aria-pressed={f.state === k} onClick={() => set({ state: k as ContentState })}>{l}</button>)}</div></fieldset>
        <div className="cgrid"><Field label="מתי לפרסם" optional>{(a) => <Input {...a} type="datetime-local" dir="ltr" value={f.at} onChange={(e) => set({ at: e.target.value })} />}</Field><Field label="קמפיין" optional>{(a) => <Select {...a} value={f.campaignId} onChange={(e) => set({ campaignId: e.target.value })}><option value="">בלי</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field></div>
        <Field label="הטקסט של הפוסט" optional>{(a) => <Textarea {...a} rows={5} value={f.caption} onChange={(e) => set({ caption: e.target.value })} maxLength={4000} />}</Field>{f.caption ? <div><CopyButton text={f.caption}>העתקת הטקסט</CopyButton></div> : null}
        <div className="cgrid"><Field label="קישור לתמונה, לסרטון או לרפרנס" optional error={urls ? null : 'כתובת https מלאה'}>{(a) => <><Input {...a} type="url" dir="ltr" list="content-assets" value={f.assetUrl} onChange={(e) => set({ assetUrl: e.target.value.trim() })} /><datalist id="content-assets">{refs.map((r) => <option key={r.id} value={r.url!}>{r.title}</option>)}</datalist></>}</Field><Field label="קישור לפוסט שפורסם" optional>{(a) => <Input {...a} type="url" dir="ltr" value={f.link} onChange={(e) => set({ link: e.target.value.trim() })} />}</Field></div>
        {i?.link || i?.assetUrl ? <div className="row">{i.assetUrl ? <a className="cb cb--line cb--sm" href={i.assetUrl} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />הקובץ</a> : null}{i.link ? <a className="cb cb--line cb--sm" href={i.link} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />הפוסט</a> : null}</div> : null}
        {f.state === 'published' ? <fieldset className="opts"><legend>התוצאות, מתוך אינסטגרם</legend><div className="cgrid" style={{ display: 'grid' }}>{NUMS.map(([k, l]) => <Field key={k} label={l} optional>{(a) => <Input {...a} inputMode="numeric" dir="ltr" value={f[k]} onChange={(e) => set({ [k]: e.target.value.trim() })} />}</Field>)}</div></fieldset> : null}
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

function CampaignDialog({ c, onClose }: { c: Campaign | null; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [f, setF] = useState({ name: c?.name ?? '', goal: c?.goal ?? '', startsOn: c?.startsOn ?? '', endsOn: c?.endsOn ?? '', budget: c?.budgetAgorot ? String(c.budgetAgorot / 100) : '' });
  const b = f.budget ? agorot(f.budget) : null, bad = (!!f.budget && b === null) || (!!f.endsOn && f.endsOn < f.startsOn);
  const link = `https://rimov-technologies.com/?utm_source=instagram&utm_campaign=${encodeURIComponent(f.name.trim())}`;
  const save = async (archived = false) => { const r = await run(() => saveCampaign(c?.id ?? null, archived ? { archived: true } : { name: f.name, goal: f.goal, startsOn: f.startsOn, endsOn: f.endsOn, budgetAgorot: b ?? '' }), { ok: archived ? 'הוסר' : 'נשמר' }); if (r.ok) onClose(); };
  return (
    <Dialog open onClose={onClose} title={c ? c.name : 'קמפיין חדש'} footer={<><Button variant="primary" busy={pending} disabled={!f.name.trim() || bad} onClick={() => save()}>שמירה</Button>{c ? <Button variant="ghost" disabled={pending} onClick={() => save(true)}>להסיר</Button> : null}</>}>
      <div className="cform"><Field label="שם">{(a) => <Input {...a} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={80} />}</Field><Field label="מה רוצים להשיג" optional>{(a) => <Input {...a} value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} maxLength={300} />}</Field>
        <div className="cgrid"><Field label="מתאריך" optional>{(a) => <Input {...a} type="date" dir="ltr" value={f.startsOn} onChange={(e) => setF({ ...f, startsOn: e.target.value })} />}</Field><Field label="עד תאריך" optional>{(a) => <Input {...a} type="date" dir="ltr" value={f.endsOn} min={f.startsOn} onChange={(e) => setF({ ...f, endsOn: e.target.value })} />}</Field><Field label="תקציב בשקלים" optional>{(a) => <Input {...a} inputMode="decimal" dir="ltr" value={f.budget} onChange={(e) => setF({ ...f, budget: e.target.value })} />}</Field></div>
        {f.name.trim() ? <div className="stack" style={{ gap: 8 }}><p className="small muted">כניסות ופניות נספרות רק מהקישור הזה, ולפי השם של הקמפיין:</p><div><CopyButton text={link}>העתקת הקישור לפרסום</CopyButton></div></div> : null}{error ? <p className="cf__err" role="alert">{error}</p> : null}</div>
    </Dialog>
  );
}
