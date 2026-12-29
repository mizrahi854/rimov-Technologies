'use client';

import { Download, Play, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Dialog, Empty, useToast } from '@/app/crm/_components/ui';
import { byDay, dayOf, daysAgo, dayTitle, within, type MadeStory, type Range } from '@/lib/story-library';
import { deleteStory, madeStories } from './actions';
import { canShare, download, KEEP_MAX, keepStory, saveHint, savesToPhotos, thumbOfFile } from './keep';

const ALL: Range = { from: '', to: '' };
const time = (at: number) => new Date(at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });

/** Every story that was made here, by day, with a choice of dates. */
export function StoryLibrary({ fresh }: { fresh: number }) {
  const toast = useToast();
  const [list, setList] = useState<MadeStory[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [range, setRange] = useState<Range>(ALL);
  const [open, setOpen] = useState<MadeStory | null>(null);
  const [ready, setReady] = useState<File | null>(null);
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState('');
  const pick = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const r = await madeStories().catch(() => ({ ok: false as const }));
    setFailed(!r.ok);
    if (r.ok) setList(r.data);
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the list comes from the server after the page is shown
  useEffect(() => { void load(); }, [load, fresh]);

  // the file is fetched as the story opens: a phone opens its share sheet only straight from a tap
  useEffect(() => {
    if (!open) return;
    let off = false;
    fetch(open.url).then((r) => { if (!r.ok) throw new Error('file'); return r.blob(); }).then((b) => {
      if (!off) setReady(new File([b], `RIMOV-story-${dayOf(open.at)}-${time(open.at).replace(':', '')}.${open.id.split('.').pop()}`, { type: b.type }));
    }).catch(() => { if (!off) toast('הקובץ לא נטען. סגרו ופתחו שוב', 'err'); });
    return () => { off = true; setReady(null); setSure(false); };
  }, [open, toast]);

  const today = daysAgo(0);
  const quick: { label: string; range: Range }[] = [
    { label: 'הכול', range: ALL }, { label: 'היום', range: { from: today, to: today } },
    { label: '7 ימים', range: { from: daysAgo(6), to: today } }, { label: '30 יום', range: { from: daysAgo(29), to: today } },
  ];
  const shown = useMemo(() => within(list ?? [], range), [list, range]);

  const save = () => {
    if (!ready) return;
    if (!savesToPhotos() && canShare(ready)) { void navigator.share({ files: [ready] }).catch(() => {}); return; }
    const url = URL.createObjectURL(ready);
    download(url, ready.name);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };
  const remove = async () => {
    if (!open) return;
    if (!sure) { setSure(true); return; }
    setBusy('del');
    const r = await deleteStory(open.id).catch(() => ({ ok: false }));
    setBusy('');
    if (!r.ok) { toast('המחיקה לא הצליחה. נסו שוב', 'err'); return; }
    setList((l) => l?.filter((s) => s.id !== open.id) ?? null); setOpen(null);
    toast('הסטורי נמחק');
  };
  /** Stories made before the library existed, or elsewhere: they stand on the day their file was made. */
  const add = async (files: File[]) => {
    const good = files.filter((f) => /^(video\/(mp4|quicktime|webm)|image\/(png|jpeg|webp))$/.test(f.type) && f.size <= KEEP_MAX);
    let ok = 0;
    for (const f of good) {
      setBusy(`${ok + 1} מתוך ${good.length}`);
      try { await keepStory(f, await thumbOfFile(f), Math.min(Date.now(), f.lastModified || Date.now())); ok++; } catch { /* counted below */ }
    }
    setBusy('');
    if (ok) { toast(ok === 1 ? 'הסטורי נוסף' : `${ok} סטוריז נוספו`); setRange(ALL); await load(); }
    if (ok < files.length) toast(`${files.length - ok} קבצים לא נוספו. אפשר סרטון או תמונה עד 50MB`, 'err');
  };

  return (
    <div className="stl">
      <input ref={pick} type="file" accept="video/mp4,video/quicktime,video/webm,image/png,image/jpeg,image/webp" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void add(f); }} />
      <div className="stl__bar">
        <div className="stl__quick" role="group" aria-label="סינון לפי תאריך">
          {quick.map((q) => <button key={q.label} type="button" aria-pressed={range.from === q.range.from && range.to === q.range.to} onClick={() => setRange(q.range)}>{q.label}</button>)}
        </div>
        <div className="stl__dates">
          <label>מתאריך<input type="date" value={range.from} max={today} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} /></label>
          <label>עד תאריך<input type="date" value={range.to} max={today} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} /></label>
        </div>
        <Button onClick={() => pick.current?.click()} disabled={busy !== ''}><Plus aria-hidden />{busy && busy !== 'del' ? `מוסיף ${busy}` : 'הוספה מהמכשיר'}</Button>
      </div>
      {failed ? <Alert kind="err">הסטוריז לא נטענו. <button type="button" className="stm__add" onClick={() => void load()}>לנסות שוב</button></Alert> : null}
      {!list && !failed ? <div className="stl__grid" aria-busy="true" aria-label="טוען">{[0, 1, 2, 3].map((i) => <i key={i} className="stl__wait" />)}</div> : null}
      {list && !shown.length ? (list.length
        ? <Empty center title="אין סטוריז בתאריכים האלה" action={<Button onClick={() => setRange(ALL)}>להציג הכול</Button>} />
        : <Empty center title="עדיין אין כאן סטוריז">כל סטורי שתשמרו יופיע כאן לבד. סטוריז קודמים אפשר להוסיף מהמכשיר.</Empty>) : null}
      {byDay(shown).map(({ day, items }) => (
        <section key={day} className="stl__day">
          <h2>{dayTitle(day)} <span>{items.length}</span></h2>
          <div className="stl__grid">
            {items.map((s) => (
              <button key={s.id} type="button" className="stl__one" aria-label={`סטורי מ${dayTitle(day)}, ${time(s.at)}`} onClick={() => setOpen(s)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a private picture with a short-lived address */}
                {s.thumb || s.type === 'image' ? <img src={s.thumb ?? s.url} alt="" loading="lazy" /> : <video src={`${s.url}#t=1`} muted playsInline preload="metadata" />}
                {s.type === 'video' ? <Play aria-hidden /> : null}
                <span>{time(s.at)}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      <Dialog open={!!open} onClose={() => setOpen(null)} title={open ? `${dayTitle(dayOf(open.at))}, ${time(open.at)}` : ''}
        footer={<>
          <Button variant="primary" disabled={!ready} onClick={save}><Download aria-hidden />{!ready ? 'טוען' : savesToPhotos() || canShare(ready) ? 'שמירה לתמונות' : 'הורדה'}</Button>
          <Button busy={busy === 'del'} onClick={() => void remove()}><Trash2 aria-hidden />{sure ? 'למחוק לתמיד?' : 'מחיקה'}</Button>
        </>}>
        {open ? <div className="stl__view">{open.type === 'video' ? <video src={open.url} poster={open.thumb ?? undefined} controls playsInline autoPlay loop />
          // eslint-disable-next-line @next/next/no-img-element -- a private picture with a short-lived address
          : <img src={open.url} alt="הסטורי" />}</div> : null}
        {ready && !savesToPhotos() && canShare(ready) ? <p className="small muted" style={{ marginTop: 12 }}>{saveHint(ready.type)}</p> : null}
      </Dialog>
    </div>
  );
}
