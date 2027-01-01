'use client';

import { ExternalLink, MessageCircle, Pin, Plus, Send, Settings2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { reviewMessage, reviewUrl } from '@/lib/crm/flow';
import { date, relDay, waLink } from '@/lib/crm/format';
import { SOURCE, type ReviewRow, type ReviewSource, type ReviewsAll } from '@/lib/crm/os';
import { parseGoogleReviews } from '@/lib/site/reviews';
import { CopyButton, Stars } from '../../_components/os';
import { Button, Dialog, Empty, Field, Input, Select, Tabs, Textarea, useAction, useToast } from '../../_components/ui';
import { importReviews, reviewLink, reviewSent, saveReviewRules, setReview } from '../../os-actions';

const PAGE = 'https://rimov-technologies.com/reviews';
type Tab = 'all' | 'new' | 'published' | 'hidden' | 'asked';

export function ReviewsView({ data: d, ask }: { data: ReviewsAll; ask: string | null }) {
  const [tab, setTab] = useState<Tab>(d.reviews.some((r) => r.state === 'new') ? 'new' : 'all');
  const [src, setSrc] = useState<ReviewSource | null>(null);
  const [dlg, setDlg] = useState<'add' | 'google' | 'rules' | 'ask' | null>(ask ? 'ask' : null);
  const n = (s: ReviewRow['state']) => d.reviews.filter((r) => r.state === s).length;
  const list = d.reviews.filter((r) => (tab === 'all' || r.state === tab) && (!src || r.source === src));
  return (
    <>
      <div className="page-head"><div className="page-head__text"><h1>ביקורות</h1></div>
        <div className="page-head__end"><a className="cb cb--line" href={PAGE} target="_blank" rel="noopener noreferrer"><ExternalLink aria-hidden />העמוד הציבורי</a><Button icon aria-label="הגדרות ביקורות" onClick={() => setDlg('rules')}><Settings2 aria-hidden /></Button><Button onClick={() => setDlg('add')}><Plus aria-hidden />הוספה</Button><Button variant="primary" onClick={() => setDlg('ask')}><Send aria-hidden />לבקש ביקורת</Button></div></div>
      <dl className="os-tiles">
        <div><dt>ממוצע באתר</dt><dd className="num">{d.rating ?? '—'}</dd><p>{n('published')} ביקורות מוצגות</p></div>
        <div><dt>Google</dt><dd className="num">{d.google ? d.google.rating : '—'}</dd><p>{d.google ? `${d.google.total} ביקורות, נכון ל־${date(d.google.at)}` : 'עוד לא נטען קובץ'}</p></div>
        <div><dt>מחכות לך</dt><dd className="num">{n('new')}</dd></div>
        <div><dt>בקשות ששלחת</dt><dd className="num">{d.requests.filter((q) => q.sentAt).length}</dd><p>{d.requests.filter((q) => q.wentTo.length || q.receivedAt).length} עברו לכתוב</p></div>
      </dl>
      <div className="os-bar"><Tabs label="אילו ביקורות" value={tab} onChange={setTab} items={[{ value: 'all', label: 'כולן' }, { value: 'new', label: 'מחכות', count: n('new') }, { value: 'published', label: 'באתר' }, { value: 'hidden', label: 'מוסתרות' }, { value: 'asked', label: 'בקשות' }]} />
        {tab !== 'asked' ? <span className="end"><Select aria-label="מקור" value={src ?? ''} onChange={(e) => setSrc((e.target.value || null) as ReviewSource | null)} style={{ width: 170 }}><option value="">כל המקורות</option>{Object.entries(SOURCE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></span> : null}</div>
      {tab === 'asked' ? <div className="card">{d.requests.length ? <div className="list">{d.requests.map((q) => <div key={q.id} className="li"><span className="li__main"><span className="li__title">{q.clientName}</span><span className="li__sub">{q.projectTitle ? `${q.projectTitle} · ` : ''}{q.sentAt ? `נשלחה ${relDay(q.sentAt)}` : 'הקישור מוכן, עוד לא נשלח'}{q.wentTo.length ? ` · ${q.wentTo.map((x) => ({ google: 'גוגל', b144: 'בזק' })[x] ?? 'אתר נוסף').join(', ')}` : ''}</span></span>
        <span className={`bdg ${q.receivedAt || q.wentTo.length ? 'bdg--ok' : q.openedAt ? 'bdg--warn' : 'bdg--line'}`}>{q.receivedAt ? 'כתבו' : q.wentTo.length ? 'עברו לכתוב' : q.openedAt ? 'פתחו' : 'לא פתחו'}</span></div>)}</div> : <Empty center title="עוד לא ביקשת ביקורת" action={<Button variant="primary" onClick={() => setDlg('ask')}>לבקש מלקוח</Button>} />}</div>
        : list.length ? <div className="stack">{list.map((r) => <Row key={r.id} r={r} projects={d.projects} />)}</div> : <div className="card"><Empty center title="אין כאן ביקורות">הלקוחות כותבים ב־Google, בבזק ובפייסבוק. מכאן מוסיפים את הביקורות שיוצגו באתר.</Empty></div>}
      {dlg === 'add' ? <AddDialog onGoogle={() => setDlg('google')} onClose={() => setDlg(null)} /> : null}
      {dlg === 'google' ? <GoogleDialog onClose={() => setDlg(null)} /> : null}
      {dlg === 'rules' ? <RulesDialog rules={d.rules} onClose={() => setDlg(null)} /> : null}
      {dlg === 'ask' ? <AskReviewDialog clients={d.clients} projects={d.projects} initial={ask ?? undefined} onClose={() => setDlg(null)} /> : null}
    </>
  );
}

function Row({ r, projects }: { r: ReviewRow; projects: ReviewsAll['projects'] }) {
  const { run, pending, error } = useAction();
  const [why, setWhy] = useState<string | null>(null);
  return (
    <article className="card card--pad">
      <div className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: 14 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a small data URL kept with the review */}
        {r.photo ? <img className="os-photo" src={r.photo} alt="" /> : null}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div className="row"><b>{r.name}</b>{r.business ? <span className="muted">{r.business}</span> : null}<Stars n={r.stars} /><span className="bdg">{r.source === 'other' && r.sourceLabel ? r.sourceLabel : SOURCE[r.source]}</span>{r.verified ? <span className="bdg bdg--ok">לקוח שלנו</span> : null}<span className={`bdg ${r.state === 'published' ? 'bdg--ok' : r.state === 'new' ? 'bdg--warn' : 'bdg--line'}`}>{{ published: 'באתר', new: 'מחכה', hidden: 'מוסתרת' }[r.state]}</span></div>
          {r.text ? <p className="os-pre" style={{ margin: '8px 0' }}>{r.text}</p> : <p className="muted">דירוג בלי טקסט. נספר בממוצע ולא מוצג ככרטיס.</p>}
          <p className="small muted">{date(r.day)}{r.hiddenReason ? ` · הוסתרה: ${r.hiddenReason}` : ''}{r.sourceUrl ? <> · <a className="link" href={r.sourceUrl} target="_blank" rel="noopener noreferrer">למקור</a></> : null}</p>
        </div>
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        {r.state !== 'published' ? <Button size="sm" variant="primary" busy={pending} onClick={() => run(() => setReview(r.id, { state: 'published' }), { ok: 'הביקורת באתר' })}>לפרסם באתר</Button> : null}
        {r.state !== 'hidden' ? <Button size="sm" disabled={pending} onClick={() => setWhy(why === null ? '' : null)}>להסתיר</Button> : null}
        {r.state === 'published' ? <Button size="sm" aria-pressed={r.pinned} disabled={pending} onClick={() => run(() => setReview(r.id, { pinned: !r.pinned }), { ok: r.pinned ? 'הנעיצה הוסרה' : 'תופיע ראשונה' })}><Pin aria-hidden />{r.pinned ? 'נעוצה ראשונה' : 'להציג ראשונה'}</Button> : null}
        {projects.length ? <Select aria-label="פרויקט קשור" value={r.projectId ?? ''} disabled={pending} onChange={(e) => run(() => setReview(r.id, { projectId: e.target.value }), { ok: 'נשמר' })} style={{ width: 200 }}><option value="">בלי פרויקט</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select> : null}
      </div>
      {why !== null ? <form className="row" style={{ marginTop: 10 }} onSubmit={async (e) => { e.preventDefault(); const x = await run(() => setReview(r.id, { state: 'hidden', reason: why }), { ok: 'הוסתרה' }); if (x.ok) setWhy(null); }}><Input aria-label="למה להסתיר?" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="למה? למשל: ספאם, פרטים אישיים" maxLength={200} style={{ flex: 1, minWidth: 220 }} /><Button type="submit" busy={pending} disabled={why.trim().length < 2}>להסתיר</Button></form> : null}
      {error ? <p className="cf__err" role="alert">{error}</p> : null}
    </article>
  );
}

function AddDialog({ onClose, onGoogle }: { onClose: () => void; onGoogle: () => void }) {
  const { run, pending, error } = useAction();
  const toast = useToast();
  const [f, setF] = useState({ source: 'b144' as 'google' | 'b144' | 'other', name: '', business: '', stars: '5', text: '', day: '', url: '', sourceLabel: '' });
  const [pub, setPub] = useState(true);
  const [mine, setMine] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Dialog open wide onClose={onClose} title="הוספת ביקורת קיימת" footer={<><Button variant="primary" type="submit" form="rv" busy={pending} disabled={!mine || f.name.trim().length < 1 || (!f.text.trim() && !f.stars) || (f.source === 'other' && !f.sourceLabel.trim())}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <form id="rv" className="cform" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => importReviews([{ ...f, sourceLabel: f.source === 'other' ? f.sourceLabel : '' }], pub, null)); if (r.ok) { toast(r.data.added ? 'הביקורת נוספה' : 'הביקורת הזאת כבר קיימת'); onClose(); } }}>
        <div className="row"><Button onClick={onGoogle}><Upload aria-hidden />טעינת כל הביקורות מגוגל</Button></div>
        <p className="muted small">בבזק B144 אין חיבור אוטומטי, אז מעתיקים משם ביקורת אחת בכל פעם, מילה במילה.</p>
        <div className="cgrid">
          <Field label="מאיפה?">{(a) => <Select {...a} value={f.source} onChange={set('source')}><option value="b144">בזק B144</option><option value="google">Google</option><option value="other">מקור אחר</option></Select>}</Field>
          {f.source === 'other' ? <Field label="שם המקור">{(a) => <Input {...a} value={f.sourceLabel} onChange={set('sourceLabel')} maxLength={60} />}</Field> : null}
          <Field label="שם הכותב">{(a) => <Input {...a} value={f.name} onChange={set('name')} maxLength={80} required />}</Field>
          <Field label="שם העסק" optional>{(a) => <Input {...a} value={f.business} onChange={set('business')} maxLength={100} />}</Field>
          <Field label="דירוג">{(a) => <Select {...a} value={f.stars} onChange={set('stars')}>{[5, 4, 3, 2, 1].map((x) => <option key={x} value={x}>{x} כוכבים</option>)}<option value="">בלי דירוג</option></Select>}</Field>
          <Field label="תאריך" optional>{(a) => <Input {...a} type="date" dir="ltr" value={f.day} onChange={set('day')} />}</Field>
          <Field label="קישור לביקורת" optional>{(a) => <Input {...a} type="url" dir="ltr" value={f.url} onChange={set('url')} placeholder="https://" pattern="https://.*" />}</Field>
        </div>
        <Field label="מה כתבו">{(a) => <Textarea {...a} rows={4} value={f.text} onChange={set('text')} maxLength={4000} />}</Field>
        <label className="cc"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} />זו ביקורת אמיתית, והעתקתי אותה בלי לשנות</label>
        <label className="cc"><input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} />להציג מיד באתר</label>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </form>
    </Dialog>
  );
}

function GoogleDialog({ onClose }: { onClose: () => void }) {
  const { run, pending, error } = useAction();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<ReturnType<typeof parseGoogleReviews> | null>(null);
  const [bad, setBad] = useState('');
  const pick = async (files: FileList | null) => {
    setBad(''); const all: ReturnType<typeof parseGoogleReviews> = [];
    for (const f of files ?? []) { try { all.push(...parseGoogleReviews(JSON.parse(await f.text()))); } catch { setBad('אחד הקבצים לא נקרא. צריך את קובצי ה־JSON מהחבילה של גוגל'); return; } }
    if (!all.length) { setBad('לא מצאתי ביקורות בקובץ הזה'); return; }
    setFound([...new Map(all.map((r) => [r.id, r])).values()]);
  };
  const stars = found?.filter((r) => r.stars) ?? [];
  const avg = stars.length ? Math.round((stars.reduce((n, r) => n + r.stars, 0) / stars.length) * 10) / 10 : 0;
  return (
    <Dialog open onClose={onClose} title="ביקורות מ־Google" footer={found ? <Button variant="primary" busy={pending} onClick={async () => { const r = await run(() => importReviews(found.map((x) => ({ source: 'google', externalId: x.id, name: x.name, stars: x.stars ? String(x.stars) : '', text: x.text, day: x.at })), true, stars.length ? { rating: avg, total: found.length } : null)); if (r.ok) { toast(`נוספו ${r.data.added}. ${r.data.known} כבר היו`); onClose(); } }}>להוסיף ולהציג באתר</Button> : undefined}>
      <div className="stack">
        {found ? <p><b>{found.length} ביקורות</b>, ממוצע {avg}. מה שכבר קיים לא ייכנס פעמיים.</p> : <><p>גוגל נותן לבעל הפרופיל קובץ עם כל הביקורות.</p><ol className="stack" style={{ gap: 6, paddingInlineStart: 20 }}><li>נכנסים ל־<a className="link" href="https://takeout.google.com/settings/takeout/custom/mybusiness" target="_blank" rel="noopener noreferrer">Google Takeout</a> ומורידים את Business Profile.</li><li>פותחים את הקובץ שירד ובוחרים כאן את קובצי reviews.</li></ol></>}
        <input ref={input} type="file" accept=".json,application/json" multiple hidden onChange={(e) => { void pick(e.target.files); e.target.value = ''; }} />
        <Button onClick={() => input.current?.click()}><Upload aria-hidden />{found ? 'קובץ אחר' : 'בחירת קבצים'}</Button>
        {bad || error ? <p className="cf__err" role="alert">{bad || error}</p> : null}
        <p className="small muted">סנכרון אוטומטי מגוגל דורש אישור של גוגל לחשבון העסק. עד אז טוענים קובץ.</p>
      </div>
    </Dialog>
  );
}

function RulesDialog({ rules, onClose }: { rules: ReviewsAll['rules']; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [r, setR] = useState({ ...rules, links: rules.links ?? [] });
  const link = (i: number, v: Partial<{ label: string; url: string }>) => setR({ ...r, links: r.links.map((l, j) => (j === i ? { ...l, ...v } : l)) });
  const linksOk = r.links.every((l) => l.label.trim() && /^https:\/\/[^\s"<>]+$/.test(l.url));
  const ok = !r.b144Url || /^https:\/\/([a-z0-9-]+\.)*b144\.co\.il(\/.*)?$/.test(r.b144Url);
  return (
    <Dialog open onClose={onClose} title="הגדרות ביקורות" footer={<Button variant="primary" busy={pending} disabled={!ok || !linksOk} onClick={async () => { const x = await run(() => saveReviewRules(r), { ok: 'נשמר' }); if (x.ok) onClose(); }}>שמירה</Button>}>
      <div className="cform">
        <Field label="כמה להציג בעמוד הבית">{(a) => <Select {...a} value={r.show} onChange={(e) => setR({ ...r, show: Number(e.target.value) })}>{[...new Set([3, 6, 9, 12, 20, 30, r.show])].sort((x, y) => x - y).map((n) => <option key={n}>{n}</option>)}</Select>}</Field>
        <Field label="הכתובת שלנו בבזק B144" hint="בלי כתובת, הכפתור של בזק לא מופיע בעמוד הביקורות" error={ok ? null : 'צריך כתובת מלאה של b144.co.il'}>{(a) => <Input {...a} dir="ltr" value={r.b144Url} onChange={(e) => setR({ ...r, b144Url: e.target.value.trim() })} placeholder="https://www.b144.co.il/…" />}</Field>
        {r.links.map((l, i) => <div key={i} className="cgrid">
          <Field label="מקום נוסף">{(a) => <Input {...a} value={l.label} maxLength={40} onChange={(e) => link(i, { label: e.target.value })} placeholder="פייסבוק" />}</Field>
          <Field label="קישור לכתיבת ביקורת">{(a) => <Input {...a} dir="ltr" value={l.url} maxLength={400} onChange={(e) => link(i, { url: e.target.value.trim() })} placeholder="https://" />}</Field>
          <Button size="sm" onClick={() => setR({ ...r, links: r.links.filter((_, j) => j !== i) })}>להסיר את {l.label || 'המקום'}</Button>
        </div>)}
        {r.links.length < 6 ? <div><Button size="sm" onClick={() => setR({ ...r, links: [...r.links, { label: '', url: '' }] })}><Plus aria-hidden />מקום נוסף לביקורות</Button></div> : null}
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}

/** Makes the client's own link and opens WhatsApp with the message. The owner sends it. */
export function AskReviewDialog({ clients, projects, initial, onClose }: { clients: ReviewsAll['clients']; projects: ReviewsAll['projects']; initial?: string; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [client, setClient] = useState(initial ?? '');
  const [project, setProject] = useState('');
  const [link, setLink] = useState<{ id: string; token: string } | null>(null);
  const [text, setText] = useState('');
  const c = clients.find((x) => x.id === client);
  const wa = waLink(c?.phone ?? null);
  const make = async () => { const r = await run(() => reviewLink(client, project || null), { refresh: false }); if (r.ok) { setLink(r.data); setText(reviewMessage('', projects.find((p) => p.id === project)?.name ?? '', reviewUrl(r.data.token))); } };
  return (
    <Dialog open onClose={onClose} title="לבקש ביקורת">
      <div className="cform">
        <Field label="ממי?">{(a) => <Select {...a} value={client} onChange={(e) => { setClient(e.target.value); setProject(''); setLink(null); }}><option value="" disabled>בחירת לקוח</option>{clients.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>}</Field>
        {client && projects.some((p) => p.clientId === client) ? <Field label="על איזה פרויקט?" optional>{(a) => <Select {...a} value={project} onChange={(e) => { setProject(e.target.value); setLink(null); }}><option value="">בכללי</option>{projects.filter((p) => p.clientId === client).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>}</Field> : null}
        {link ? <><Field label="ההודעה">{(a) => <Textarea {...a} rows={6} value={text} onChange={(e) => setText(e.target.value)} />}</Field>
          <div className="row">{wa ? <a className="cb cb--primary" href={`${wa}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" onClick={() => run(() => reviewSent(link.id, 'whatsapp'), { ok: 'נרשם שנשלחה בקשה' })}><MessageCircle aria-hidden />לוואטסאפ</a> : null}<CopyButton text={text} onCopied={() => void run(() => reviewSent(link.id, 'link'))}>העתקה</CopyButton></div></>
          : <Button variant="primary" busy={pending} disabled={!client} onClick={make}>להכין הודעה</Button>}
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
