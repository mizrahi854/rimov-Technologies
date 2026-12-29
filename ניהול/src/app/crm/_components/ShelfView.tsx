'use client';

import { Check, Copy, Download, FileText, Globe, Image as ImageIcon, Link2, Pencil, Pin, Plus, Search, StickyNote, Upload } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { bytes, date, isoDay, parseIls, relDay } from '@/lib/crm/format';
import { categoriesOf, daysTo, searchShelf, webAddress, type ShelfArea } from '@/lib/crm/shelf';
import type { ShelfItem } from '@/lib/crm/types';
import { finishUpload, saveShelf } from '../actions';
import { ACCEPT, fileUrl, sendFile } from './files';
import { Button, Dialog, Empty, Field, Input, Select, Tabs, Textarea, useAction, useToast } from './ui';

const VIEWABLE = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const PERIOD = { month: 'לחודש', year: 'לשנה', once: 'חד פעמי' } as const;
const NEW = '__new__';
const ALL = 'הכול';
/** the font library has its own screen; it sits in the category row next to the others */
const FONTS = '__fonts__';
const money = (x: ShelfItem) => new Intl.NumberFormat('he-IL', { style: 'currency', currency: x.currency, maximumFractionDigits: 2 }).format(x.amountAgorot! / 100);
const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

/** What the business owns (נכסים) and what it keeps (המסמכים שלי): the same shelf, two areas. */
export function ShelfView({ area, items }: { area: ShelfArea; items: ShelfItem[] }) {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState(ALL);
  const [form, setForm] = useState<ShelfItem | 'new' | null>(null);
  const [open, setOpen] = useState<ShelfItem | null>(null);
  const [up, setUp] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const { run } = useAction();
  const toast = useToast();
  const router = useRouter();
  const cats = useMemo(() => categoriesOf(area, items), [area, items]);
  const found = useMemo(() => searchShelf(items, q), [items, q]);
  const shown = cat === ALL ? cats : [cat];
  const today = isoDay(new Date().toISOString());
  const soon = area === 'asset' ? items.filter((x) => x.renewsOn && daysTo(x.renewsOn, today) <= 45).sort((a, b) => a.renewsOn!.localeCompare(b.renewsOn!)) : [];

  /** Several files at once: each becomes its own item, in the category that is open. */
  const upload = async (files: File[]) => {
    const failed: string[] = [];
    for (const [i, f] of files.entries()) {
      const tag = files.length > 1 ? `${i + 1} מתוך ${files.length}` : '';
      setUp(`מעלה ${tag}`);
      const base = { area, category: cat === ALL ? guess(f) : cat, title: f.name.replace(/\.[^.]+$/, '').slice(0, 160) || f.name };
      // a text file is kept as text, so it can be read and copied here
      if (/\.(md|txt)$/i.test(f.name) && f.size < 300_000) {
        const note = (await f.text()).trim();
        if (note && note.length <= 100_000) { if (!(await run(() => saveShelf(null, { ...base, note }))).ok) failed.push(f.name); continue; }
      }
      const t = await sendFile(f, {}, (p) => setUp(`מעלה ${tag} ${Math.round(p * 100)}%`)).catch(() => ({ ok: false as const, error: '' }));
      const done = t.ok ? await finishUpload(t.data.id).catch(() => ({ ok: false as const })) : t;
      const r = done.ok && t.ok ? await run(() => saveShelf(null, { ...base, fileId: t.data.id })) : done;
      if (!r.ok) failed.push(f.name);
    }
    setUp(null);
    if (files.length > failed.length) toast(files.length - failed.length === 1 ? 'הקובץ נשמר' : `${files.length - failed.length} קבצים נשמרו`);
    if (failed.length) toast(`לא נשמרו: ${failed.join(', ')}. אפשר עד 15MB לקובץ`, 'err');
  };
  const guess = (f: File) => (/\.(md|txt)$/i.test(f.name) && area === 'doc' ? 'טקסטים' : f.type.startsWith('image/') ? (area === 'asset' ? 'מותג' : 'תמונות ועיצוב') : 'אחר');

  return (
    <div className="stack shelf">
      <div className="page-head">
        <div className="page-head__text"><h1>{area === 'asset' ? 'נכסים' : 'המסמכים שלי'}</h1><p className="muted">{area === 'asset' ? 'כל מה ששייך ל־RIMOV: דומיינים, מנויים, חשבונות, מותג וסקילים.' : 'קבצים, טקסטים וקישורים, במקום אחד.'}</p></div>
        <div className="page-head__end">
          <input ref={picker} type="file" accept={`${ACCEPT},.md`} multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void upload(f); }} />
          <Button busy={!!up} onClick={() => picker.current?.click()}><Upload aria-hidden />{up ?? 'העלאת קבצים'}</Button>
          <Button variant="primary" onClick={() => setForm('new')}><Plus aria-hidden />{area === 'asset' ? 'נכס חדש' : 'טקסט או קישור'}</Button>
        </div>
      </div>
      {soon.length ? <section className="card" aria-label="מתחדשים בקרוב"><div className="card__head"><h2 className="h3">מתחדשים בקרוב</h2></div><div className="list">{soon.map((x) => <Row key={x.id} x={x} today={today} onOpen={setOpen} onEdit={setForm} />)}</div></section> : null}
      <label className="fl-search" style={{ marginBottom: 0 }}><Search size={20} aria-hidden /><span className="sr">חיפוש</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש בשם, בטקסט או בקישור" /></label>
      <Tabs label="קטגוריה" value={cat} onChange={(c) => (c === FONTS ? router.push('/crm/assets/fonts') : setCat(c))} items={[ALL, ...(area === 'asset' ? [FONTS] : []), ...cats].map((c) => (c === FONTS ? { value: c, label: 'פונטים' } : { value: c, label: c, count: (c === ALL ? items.length : items.filter((x) => x.category === c).length) || undefined }))} />
      {shown.map((c) => { const list = found.filter((x) => x.category === c); return list.length ? (
        <section key={c} className="card" aria-label={c}>
          <div className="card__head"><h2 className="h3">{c}</h2><span className="small muted">{list.length}</span></div>
          <div className="list">{list.map((x) => <Row key={x.id} x={x} today={today} onOpen={setOpen} onEdit={setForm} />)}</div>
        </section>) : null; })}
      {!found.some((x) => shown.includes(x.category)) ? <section className="card"><Empty center title={q ? `לא נמצא ״${q}״` : 'עוד אין כאן כלום'}>{q ? undefined : 'מעלים קובץ, או מוסיפים טקסט וקישור.'}</Empty></section> : null}
      {form ? <ShelfForm area={area} item={form === 'new' ? null : form} cats={cats} start={cat === ALL ? cats[0]! : cat} onClose={() => setForm(null)} /> : null}
      {open ? <Reader x={open} onClose={() => setOpen(null)} onEdit={() => { setForm(open); setOpen(null); }} /> : null}
    </div>
  );
}

function CopyButton({ text, label, full }: { text: string; label: string; full?: boolean }) {
  const [done, setDone] = useState(false);
  const toast = useToast();
  const copy = () => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1800); }, () => toast('ההעתקה לא הצליחה', 'err'));
  return <Button size={full ? undefined : 'sm'} variant={full ? 'primary' : 'ghost'} icon={!full} aria-label={label} onClick={() => void copy()}>{done ? <Check aria-hidden /> : <Copy aria-hidden />}{full ? (done ? 'הועתק' : 'העתקה') : null}</Button>;
}

function Row({ x, today, onOpen, onEdit }: { x: ShelfItem; today: string; onOpen: (x: ShelfItem) => void; onEdit: (x: ShelfItem) => void }) {
  const Icon = x.file ? (x.file.mime.startsWith('image/') ? ImageIcon : FileText) : x.category === 'דומיינים' ? Globe : x.url ? Link2 : StickyNote;
  const view = !!x.file && VIEWABLE.includes(x.file.mime);
  const left = x.renewsOn ? daysTo(x.renewsOn, today) : null;
  const sub = [x.amountAgorot ? `${money(x)}${x.period ? ` ${PERIOD[x.period]}` : ''}` : null, x.renewsOn ? `${left! < 0 ? 'היה אמור להתחדש' : 'מתחדש'} ${date(x.renewsOn)}` : null,
    x.file ? `${bytes(x.file.bytes)} · ${relDay(x.createdAt)}` : null, x.url ? host(x.url) : null, x.note && !x.url && !x.file ? x.note.replace(/\s+/g, ' ').slice(0, 140) : null].filter(Boolean).join(' · ');
  return (
    <div className="li">
      <span className="tl__icon" aria-hidden><Icon /></span>
      <span className="li__main">
        {x.note ? <button type="button" className="li__title link shelf__open" onClick={() => onOpen(x)}>{x.title}</button>
          : x.file ? <a className="li__title link" href={fileUrl(x.file.id, view)} target={view ? '_blank' : undefined} rel="noopener">{x.title}</a>
          : x.url ? <a className="li__title link" href={x.url} target="_blank" rel="noopener noreferrer">{x.title}</a>
          : <button type="button" className="li__title link shelf__open" onClick={() => onEdit(x)}>{x.title}</button>}
        {sub ? <span className="li__sub">{sub}</span> : null}
      </span>
      <span className="li__end">
        {x.pinned ? <Pin size={16} aria-label="נעוץ למעלה" /> : null}
        {left !== null && left <= 45 ? <span className={`bdg ${left < 0 ? 'bdg--err' : 'bdg--warn'}`}>{left < 0 ? 'לבדוק' : relDay(x.renewsOn)}</span> : null}
        {x.file ? <a className="cb cb--ghost cb--sm cb--icon" href={fileUrl(x.file.id)} aria-label={`הורדה: ${x.title}`}><Download aria-hidden /></a>
          : x.note || x.url ? <CopyButton text={x.note ?? x.url!} label={`העתקה: ${x.title}`} /> : null}
        <Button size="sm" variant="ghost" icon aria-label={`עריכה: ${x.title}`} onClick={() => onEdit(x)}><Pencil aria-hidden /></Button>
      </span>
    </div>
  );
}

function Reader({ x, onClose, onEdit }: { x: ShelfItem; onClose: () => void; onEdit: () => void }) {
  return (
    <Dialog open wide onClose={onClose} title={x.title} footer={<><CopyButton full text={x.note!} label="העתקת הטקסט" /><Button onClick={onEdit}><Pencil aria-hidden />עריכה</Button></>}>
      <div className="stack">
        {x.url ? <a className="link" href={x.url} target="_blank" rel="noopener noreferrer"><bdi dir="ltr">{host(x.url)}</bdi></a> : null}
        {x.file ? <a className="link" href={fileUrl(x.file.id, VIEWABLE.includes(x.file.mime))} target="_blank" rel="noopener">{x.file.name}</a> : null}
        <p className="shelf__text" dir="auto">{x.note}</p>
      </div>
    </Dialog>
  );
}

function ShelfForm({ area, item: x, cats, start, onClose }: { area: ShelfArea; item: ShelfItem | null; cats: string[]; start: string; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [title, setTitle] = useState(x?.title ?? '');
  const [pick, setPick] = useState(x?.category ?? start);
  const [own, setOwn] = useState('');
  const [note, setNote] = useState(x?.note ?? '');
  const [url, setUrl] = useState(x?.url ?? '');
  const [renewsOn, setRenews] = useState(x?.renewsOn ?? '');
  const [amount, setAmount] = useState(x?.amountAgorot ? String(x.amountAgorot / 100) : '');
  const [currency, setCurrency] = useState<string>(x?.currency ?? 'ILS');
  const [period, setPeriod] = useState<string>(x?.period ?? 'month');
  const [pinned, setPinned] = useState(x?.pinned ?? false);
  const [sure, setSure] = useState(false);
  const category = pick === NEW ? own.trim() : pick;
  const link = url.trim() ? webAddress(url) : '';
  const agorot = amount.trim() ? parseIls(amount) : null;
  const badAmount = !!amount.trim() && !agorot;
  const save = () => run(() => saveShelf(x?.id ?? null, { area, category, title, note, url: link ?? '', pinned, ...(area === 'asset' ? { renewsOn, amountAgorot: agorot, currency, period: agorot ? period : null } : {}) }), { ok: 'נשמר', onOk: onClose });
  return (
    <Dialog open onClose={onClose} title={x ? 'עריכה' : area === 'asset' ? 'נכס חדש' : 'טקסט או קישור'} footer={<>
      <Button variant="primary" busy={pending} disabled={!title.trim() || !category || link === null || badAmount} onClick={save}>שמירה</Button>
      {x ? <Button variant="ghost" disabled={pending} onBlur={() => setSure(false)} onClick={() => (sure ? void run(() => saveShelf(x.id, { archived: true }), { ok: 'הוסר', onOk: onClose }) : setSure(true))}>{sure ? 'להסיר מהרשימה?' : 'הסרה'}</Button> : null}
    </>}>
      <div className="stack">
        <Field label="שם">{(a) => <Input {...a} value={title} maxLength={160} onChange={(e) => setTitle(e.target.value)} />}</Field>
        <Field label="קטגוריה">{(a) => <Select {...a} value={pick} onChange={(e) => setPick(e.target.value)}>{cats.map((c) => <option key={c}>{c}</option>)}<option value={NEW}>קטגוריה חדשה…</option></Select>}</Field>
        {pick === NEW ? <Field label="שם הקטגוריה">{(a) => <Input {...a} value={own} maxLength={40} onChange={(e) => setOwn(e.target.value)} />}</Field> : null}
        <Field label="קישור" optional error={link === null ? 'הכתובת לא תקינה' : null}>{(a) => <Input {...a} dir="ltr" inputMode="url" value={url} maxLength={2000} onChange={(e) => setUrl(e.target.value)} />}</Field>
        <Field label="טקסט" optional hint="סיסמאות שומרים רק בעמוד הסיסמאות">{(a) => <Textarea {...a} dir="auto" rows={area === 'doc' ? 8 : 4} maxLength={100000} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        {area === 'asset' ? <>
          <Field label="תאריך חידוש" optional>{(a) => <Input {...a} type="date" value={renewsOn} onChange={(e) => setRenews(e.target.value)} />}</Field>
          <Field label="עלות" optional error={badAmount ? 'כותבים מספר, למשל 85.83' : null}>{(a) => <Input {...a} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
          {amount.trim() ? <div className="shelf__two">
            <Field label="מטבע">{(a) => <Select {...a} value={currency} onChange={(e) => setCurrency(e.target.value)}><option value="ILS">שקל</option><option value="USD">דולר</option><option value="EUR">אירו</option></Select>}</Field>
            <Field label="כל כמה זמן">{(a) => <Select {...a} value={period} onChange={(e) => setPeriod(e.target.value)}><option value="month">כל חודש</option><option value="year">כל שנה</option><option value="once">חד פעמי</option></Select>}</Field>
          </div> : null}
        </> : null}
        <label className="cc"><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} /><span>לנעוץ למעלה</span></label>
        {error ? <p className="small" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
