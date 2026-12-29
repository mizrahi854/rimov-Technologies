'use client';

import { Download, Film, Monitor, Plus, RotateCcw, Share, Smartphone, Trash2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, Tabs, useIsClient, useToast } from '@/app/crm/_components/ui';
import { FIRST, restore, retype, SLIDE, STORY, suits, toggleWord, TONES, VIEW, words, ZOOM, type Line, type Place, type Story, type Template, type Tone, type View } from '@/lib/story';
import { canShare, download, KEEP_MAX, keepStory, thumbOf, saveHint, savesToPhotos } from './keep';
import { createPainter, loadAssets, type Painter, type Picture } from './paint';
import { createShow, openPhotos } from './photos';
import { SaveError, savePhoto, saveSlides, saveStory } from './save';
import { StoryLibrary } from './StoryLibrary';
import './story.css';

const KEY = 'rimov-story';
const TEMPLATES: { id: Template; label: string; Icon: typeof Film }[] = [
  { id: 'phone', label: 'בתוך טלפון', Icon: Smartphone },
  { id: 'wide', label: 'לרוחב', Icon: Monitor },
  { id: 'full', label: 'מסך מלא', Icon: Film },
];
const PLACES: { id: Place; label: string }[] = [{ id: 'top', label: 'טקסט למעלה' }, { id: 'bottom', label: 'טקסט למטה' }];
const PROBLEM = {
  old: 'הדפדפן הזה ישן מדי לשמירת סרטון. צריך לעדכן אותו ולנסות שוב.',
  open: 'הסרטון לא נפתח בדפדפן הזה. נסו לשמור אותו כ־MP4 ולבחור שוב.',
  photo: 'אחת התמונות לא נפתחה בדפדפן הזה. נסו לשמור אותה כ־JPG ולבחור שוב.',
  fail: 'השמירה נעצרה באמצע. השאירו את המסך פתוח ונסו שוב.',
};
const newId = () => Math.random().toString(36).slice(2, 9);
const fileName = () => `RIMOV-story-${new Date().toLocaleDateString('en-CA')}-${new Date().toTimeString().slice(0, 5).replace(':', '')}`;
const isVideo = (f: File) => f.type.startsWith('video/') || /\.(mp4|mov|m4v|webm)$/i.test(f.name);
const isPhoto = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|avif|gif)$/i.test(f.name);
type Clip = { w: number; h: number } & ({ el: HTMLVideoElement; seconds: number; photos?: undefined } | { photos: Picture[]; el?: undefined });

export function StoryMaker(props: { font: string; phone: string; screen: string }) {
  // the draft lives on the device, so the editor starts only in the browser
  return useIsClient() ? <Maker {...props} /> : <div className="stm"><div className="fl-head"><h1>סטורי</h1></div></div>;
}

function Maker({ font, phone, screen }: { font: string; phone: string; screen: string }) {
  const toast = useToast();
  const [story, setStory] = useState<Story>(() => { try { return restore(localStorage.getItem(KEY)); } catch { return FIRST; } });
  // one video, or one photo and more
  const [files, setFiles] = useState<File[] | null>(null);
  const [clip, setClip] = useState<Clip | null>(null);
  const [painter, setPainter] = useState<Painter | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [done, setDone] = useState<{ file: File; url: string } | null>(null);
  const [view, setTab] = useState<'make' | 'mine'>('make');
  // the finished story also goes to the library; `fresh` tells the list that something was added
  const [kept, setKept] = useState<'up' | 'ok' | 'fail' | 'big' | null>(null);
  const [fresh, setFresh] = useState(0);
  const again = useRef<(() => void) | null>(null);
  const [centre, setCentre] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pick = useRef<HTMLInputElement>(null);
  const inputs = useRef(new Map<string, HTMLInputElement>());
  const abort = useRef<AbortController | null>(null);
  const live = useRef(story);
  const set = useCallback((part: Partial<Story>) => { setStory((s) => ({ ...s, ...part })); setDone(null); }, []);
  const setLine = (id: string, fn: (l: Line) => Line) => set({ lines: story.lines.map((l) => (l.id === id ? fn(l) : l)) });

  useEffect(() => { live.current = story; try { localStorage.setItem(KEY, JSON.stringify(story)); } catch { /* private window: no draft */ } }, [story]);
  useEffect(() => {
    let off = false;
    loadAssets(font, phone, screen).then((a) => { if (!off) setPainter(createPainter(a)); }, () => { if (!off) setError('העורך לא נטען עד הסוף. רעננו את הדף.'); });
    return () => { off = true; };
  }, [font, phone, screen]);
  useEffect(() => () => { abort.current?.abort(); }, []);
  useEffect(() => () => { if (done) URL.revokeObjectURL(done.url); }, [done]);

  // the chosen photos
  useEffect(() => {
    if (!files || isVideo(files[0]!)) return;
    let off = false;
    openPhotos(files).then((photos) => {
      if (off) return;
      const { w, h } = photos[0]!;
      setClip({ photos, w, h });
      setStory((s) => ({ ...s, template: suits(s.template, w / h, true), view: undefined }));
    }, () => { if (!off) { setError(PROBLEM.photo); setFiles(null); } });
    return () => { off = true; setClip(null); };
  }, [files]);

  // the chosen clip, playing quietly behind the preview
  useEffect(() => {
    const file = files?.[0];
    if (!file || !isVideo(file)) return;
    const url = URL.createObjectURL(file), el = document.createElement('video');
    let off = false;
    el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'auto'; el.autoplay = true;
    // iPhone reads no picture before the clip is asked to play, so the size is taken as soon as it is known
    el.onloadedmetadata = () => {
      if (off) return;
      const w = el.videoWidth, h = el.videoHeight;
      if (!w || !h) { setError(PROBLEM.open); return; }
      setClip({ el, w, h, seconds: el.duration });
      // a wide clip opens in the wide template, a standing one never does
      setStory((s) => ({ ...s, template: suits(s.template, w / h, false), view: undefined }));
      void el.play().catch(() => {});
    };
    el.onerror = () => { if (!off) { setError(PROBLEM.open); setFiles(null); } };
    el.src = url;
    void el.play().catch(() => {});
    return () => { off = true; el.pause(); el.removeAttribute('src'); el.load(); URL.revokeObjectURL(url); setClip(null); };
  }, [files]);

  const ratio = clip ? clip.w / clip.h : 16 / 9;
  const at = useMemo(() => painter?.layout(story, ratio) ?? null, [painter, story, ratio]);

  // the preview: every frame while a clip plays, once per change without one
  const saving = busy !== null;
  useEffect(() => {
    const g = canvas.current?.getContext('2d', { alpha: false });
    if (!g || !painter || !at || saving) return;
    if (!clip) { painter.paint(g, story, at, null, 9); return; }
    let raf = 0;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (clip.photos) {
      const { photos } = clip, show = createShow(photos, story.template), all = photos.length * SLIDE.seconds, from = performance.now();
      const slide = () => {
        const t = photos.length > 1 && !calm ? ((performance.now() - from) / 1000) % all : 0;
        painter.paint(g, story, at, show(t), photos.length > 1 && !calm ? t : 99);
        if (photos.length > 1 && !calm) raf = requestAnimationFrame(slide);
      };
      slide();
      return () => cancelAnimationFrame(raf);
    }
    if (calm) clip.el.pause(); else void clip.el.play().catch(() => {});
    const draw = () => {
      if (clip.el.readyState >= 2) painter.paint(g, story, at, { image: clip.el, w: clip.w, h: clip.h }, calm ? 9 : clip.el.currentTime);
      if (!calm || clip.el.readyState < 2) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [painter, at, clip, story, saving]);

  const choose = (list: FileList | null) => {
    const all = [...(list ?? [])];
    if (!all.length) return;
    const film = all.find(isVideo), photos = all.filter((f) => !isVideo(f) && isPhoto(f));
    if (!film && !photos.length) { setError('צריך לבחור סרטון או תמונות.'); return; }
    setError(''); setDone(null); setFiles(film ? [film] : photos.slice(0, SLIDE.max));
    if (film && all.length > 1) toast('נבחר הסרטון בלבד. אפשר סרטון אחד, או כמה תמונות יחד', 'err');
    else if (photos.length > SLIDE.max) toast(`נבחרו ${SLIDE.max} התמונות הראשונות`, 'err');
  };

  const keep = (file: File) => {
    if (file.size > KEEP_MAX) { setKept('big'); return; }
    const c = document.createElement('canvas'), at = Date.now();
    c.width = 540; c.height = 960;
    const picture = clip!.photos?.[0] ?? (clip!.el && clip!.el.readyState >= 2 ? { image: clip!.el, w: clip!.w, h: clip!.h } : null);
    painter!.paint(c.getContext('2d', { alpha: false })!, live.current, painter!.layout(live.current, clip!.w / clip!.h), picture, 99);
    const thumb = thumbOf(c, c.width, c.height);
    const go = async () => {
      setKept('up');
      try { await keepStory(file, await thumb, at); setKept('ok'); setFresh((n) => n + 1); } catch (e) { console.error(e); setKept('fail'); }
    };
    again.current = () => void go();
    void go();
  };

  const save = async () => {
    if (!files || !painter || !clip) return;
    setError(''); setDone(null); setKept(null); setBusy(0);
    clip.el?.pause();
    const ctl = new AbortController();
    abort.current = ctl;
    const awake = await navigator.wakeLock?.request('screen').catch(() => null);
    try {
      const { blob, mute } = clip.el ? await saveStory(files[0]!, live.current, painter, (p) => setBusy(p), ctl.signal)
        : { blob: clip.photos.length > 1 ? await saveSlides(clip.photos, live.current, painter, (p) => setBusy(p), ctl.signal) : await savePhoto(clip.photos[0]!, live.current, painter), mute: false };
      if (ctl.signal.aborted) return;
      const ready = new File([blob], fileName() + (blob.type === 'image/png' ? '.png' : '.mp4'), { type: blob.type });
      const url = URL.createObjectURL(ready);
      setDone({ file: ready, url });
      keep(ready);
      if (mute) toast('הסרטון נשמר בלי קול: הדפדפן לא מכיר את סוג הקול שלו', 'err');
      if (!canShare(ready)) download(url, ready.name);
    } catch (e) {
      if (!ctl.signal.aborted) { console.error(e); setError(PROBLEM[e instanceof SaveError ? e.kind : 'fail']); }
    } finally { void awake?.release().catch(() => {}); setBusy(null); }
  };

  const moveLine = (id: string, move: [number, number]) => set({ lines: live.current.lines.map((l) => (l.id === id ? { ...l, move } : l)) });
  const drag = (id: string) => (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = e.currentTarget, x0 = e.clientX, y0 = e.clientY, k = STORY.h / canvas.current!.clientHeight;
    const line = live.current.lines.find((l) => l.id === id), now = at?.lines.find((l) => l.id === id);
    if (!line || !now) return;
    // measured from where the line is really seen, so it follows the finger at once even after it was held at an edge
    const home = painter!.layout({ ...live.current, lines: live.current.lines.map((l) => (l.id === id ? { ...l, move: undefined } : l)) }, ratio).lines.find((l) => l.id === id)!.rect;
    const from = [now.rect.x - home.x, now.rect.y - home.y] as const;
    let moved = false;
    el.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => {
      if (!moved && Math.hypot(m.clientX - x0, m.clientY - y0) < 4) return;
      moved = true;
      const x = Math.round(from[0] + (m.clientX - x0) * k), y = Math.round(from[1] + (m.clientY - y0) * k);
      // near the middle it settles exactly on it
      const mid = Math.abs(x) < 16;
      setCentre(mid);
      moveLine(id, [mid ? 0 : x, y]);
    };
    const end = (u: PointerEvent) => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end);
      setCentre(false);
      if (!moved && u.type === 'pointerup') inputs.current.get(id)?.focus();
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  };

  // the picture itself: one finger moves it, two fingers resize it
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const setView = (v: View) => {
    const next = { x: v.x, y: v.y, zoom: Math.min(ZOOM.max, Math.max(ZOOM.min, v.zoom)) };
    set({ view: next.x || next.y || next.zoom !== 1 ? next : undefined });
  };
  /** What is really seen: a picture held at the edge answers at once when it is pulled back. */
  const seen = (): View => {
    const v = live.current.view ?? VIEW, a = painter!.layout({ ...live.current, view: undefined }, ratio).media, b = painter!.layout(live.current, ratio).media;
    return { x: b.x + b.w / 2 - a.x - a.w / 2, y: b.y + b.h / 2 - a.y - a.h / 2, zoom: v.zoom };
  };
  const hold = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const slide = (e: React.PointerEvent<HTMLButtonElement>) => {
    const all = fingers.current, was = all.get(e.pointerId);
    if (!was || all.size > 2) return;
    const k = STORY.h / canvas.current!.clientHeight, v = seen(), now = { x: e.clientX, y: e.clientY }, other = [...all].find(([id]) => id !== e.pointerId)?.[1];
    const far = (p: { x: number; y: number }) => (other ? Math.max(20, Math.hypot(p.x - other.x, p.y - other.y)) : 1), part = other ? 0.5 : 1;
    all.set(e.pointerId, now);
    setView({ x: v.x + (now.x - was.x) * k * part, y: v.y + (now.y - was.y) * k * part, zoom: (v.zoom * far(now)) / far(was) });
  };
  const leave = (e: React.PointerEvent<HTMLButtonElement>) => { fingers.current.delete(e.pointerId); };

  const add = (place: Place) => {
    const id = newId();
    set({ lines: [...story.lines, { id, place, text: '', tone: 'white', mark: [] }] });
    requestAnimationFrame(() => inputs.current.get(id)?.focus());
  };
  const oldApp = navigator.userAgent.includes('RIMOVApp/1.0');
  const photos = clip?.photos?.length ?? 0;
  const long = !!clip?.el && Number.isFinite(clip.seconds) && clip.seconds > STORY.seconds + 0.5;

  return (
    <div className="stm">
      <div className="fl-head stm__head"><h1>סטורי</h1><Tabs label="סטורי" value={view} onChange={setTab} items={[{ value: 'make', label: 'יצירה' }, { value: 'mine', label: 'הסטוריז שלי' }]} /></div>
      {view === 'mine' ? <StoryLibrary fresh={fresh} /> : null}
      <input ref={pick} type="file" accept="image/*,video/*,.mov,.mp4" multiple hidden onChange={(e) => { choose(e.target.files); e.target.value = ''; }} />
      <div className="stm__grid" hidden={view !== 'make'}>
        <div className="stm__see" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!saving) choose(e.dataTransfer.files); }}>
          <div className="stm__frame" data-saving={saving}>
            <canvas ref={canvas} width={720} height={1280} role="img" aria-label="תצוגה מקדימה של הסטורי" />
            {!saving && clip && painter ? (
              <button type="button" className="stm__photo" aria-label="התמונה. גוררים כדי להזיז, או עם מקשי החצים"
                onPointerDown={hold} onPointerMove={slide} onPointerUp={leave} onPointerCancel={leave}
                onKeyDown={(e) => {
                  const step = { ArrowUp: [0, -20], ArrowDown: [0, 20], ArrowLeft: [-20, 0], ArrowRight: [20, 0] }[e.key];
                  if (!step) return;
                  e.preventDefault();
                  const v = seen();
                  setView({ ...v, x: v.x + step[0]!, y: v.y + step[1]! });
                }} />
            ) : null}
            {!saving && at?.lines.map(({ id, rect: r }) => (
              <button key={id} type="button" className="stm__drag" aria-label={`${story.lines.find((l) => l.id === id)?.text}. גוררים לכל מקום, או עם מקשי החצים`}
                style={{ left: `${(r.x / STORY.w) * 100}%`, width: `${(r.w / STORY.w) * 100}%`, top: `${(r.y / STORY.h) * 100}%`, height: `${(r.h / STORY.h) * 100}%` }}
                onPointerDown={drag(id)}
                onKeyDown={(e) => {
                  const step = { ArrowUp: [0, -10], ArrowDown: [0, 10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] }[e.key];
                  if (!step) return;
                  e.preventDefault();
                  const [x, y] = story.lines.find((l) => l.id === id)?.move ?? [0, 0];
                  moveLine(id, [x + step[0]!, y + step[1]!]);
                }} />
            ))}
            {centre && <i className="stm__mid" aria-hidden />}
            {!files && <button type="button" className="stm__pick" onClick={() => pick.current?.click()}><Upload size={22} aria-hidden />סרטון או תמונות</button>}
            {saving && <div className="stm__prog" role="progressbar" aria-label="שומר את הסטורי" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(busy * 100)}><b>{Math.round(busy * 100)}%</b><i><u style={{ transform: `scaleX(${busy})` }} /></i></div>}
          </div>
          {files ? (
            <div className="stm__go" aria-live="polite">
              {saving ? <Button size="big" block onClick={() => abort.current?.abort()}><X aria-hidden />עצירה</Button>
                : done ? (savesToPhotos() ? (
                  <>
                    <Button variant="primary" size="big" onClick={() => download(done.url, done.file.name)}><Download aria-hidden />שמירה לתמונות</Button>
                    {canShare(done.file) ? <Button size="big" onClick={() => { void navigator.share({ files: [done.file] }).catch(() => {}); }}><Share aria-hidden />שיתוף</Button> : null}
                  </>
                ) : canShare(done.file) ? (
                  <>
                    <Button variant="primary" size="big" onClick={() => { void navigator.share({ files: [done.file] }).catch(() => {}); }}><Download aria-hidden />שמירה לתמונות</Button>
                    <p>{oldApp ? 'באפליקציה הזו עדיין אי אפשר לשמור לתמונות. בחרו אינסטגרם או ״שמור בקבצים״, או פתחו את המערכת ב־Safari.' : saveHint(done.file.type)}</p>
                  </>
                ) : <><Button variant="primary" size="big" onClick={() => download(done.url, done.file.name)}><Download aria-hidden />להורדה שוב</Button><p>הסטורי ירד לתיקיית ההורדות.</p></>)
                  : <Button variant="primary" size="big" block disabled={!clip || !painter} onClick={save}><Download aria-hidden />שמירת הסטורי</Button>}
              {done && kept ? <p>{kept === 'up' ? 'נשמר גם ב״הסטוריז שלי״, עוד רגע…' : kept === 'ok' ? <button type="button" className="stm__link" onClick={() => setTab('mine')}>נשמר ב״הסטוריז שלי״. לצפייה</button> : kept === 'big' ? 'הסטורי גדול מדי ל״הסטוריז שלי״, אבל הקובץ מוכן.' : <button type="button" className="stm__link" onClick={() => again.current?.()}>לא נשמר ב״הסטוריז שלי״. לנסות שוב</button>}</p> : null}
            </div>
          ) : null}
        </div>

        <div className="stm__set">
          {error && <Alert kind="err">{error}</Alert>}
          <section className="stm__card">
            <div className="stm__tpl" role="group" aria-label="תבנית">
              {TEMPLATES.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={story.template === id} onClick={() => set({ template: id, view: undefined })}><Icon size={22} strokeWidth={1.7} aria-hidden />{photos && id === 'wide' ? 'תמונה שלמה' : label}</button>)}
            </div>
            {files ? <Button block onClick={() => pick.current?.click()} disabled={saving}><Upload aria-hidden />החלפת סרטון או תמונות</Button> : null}
            <p className="stm__note">{clip ? `גוררים את ${photos ? 'התמונה' : 'הסרטון'} או כל שורת טקסט לאן שרוצים.` : 'גוררים כל שורה על הסטורי לאן שרוצים.'}</p>
            {clip ? <label className="stm__size"><span>{photos ? 'גודל התמונה' : 'גודל הסרטון'}</span><input type="range" min={ZOOM.min} max={ZOOM.max} step={0.02} value={story.view?.zoom ?? 1} disabled={saving} onChange={(e) => setView({ ...(story.view ?? VIEW), zoom: Number(e.target.value) })} /></label> : null}
            {clip && story.view ? <button type="button" className="stm__add" disabled={saving} onClick={() => set({ view: undefined })}><RotateCcw size={17} aria-hidden />{photos ? 'החזרת התמונה למקום' : 'החזרת הסרטון למקום'}</button> : null}
            {story.lines.some((l) => l.move) || story.shift.top || story.shift.bottom ? <button type="button" className="stm__add" onClick={() => set({ shift: { top: 0, bottom: 0 }, lines: story.lines.map((l) => ({ ...l, move: undefined })) })}><RotateCcw size={17} aria-hidden />החזרת הטקסט למקום</button> : null}
            {photos > 1 ? <p className="stm__note">{photos} תמונות יישמרו כסרטון אחד של {photos * SLIDE.seconds} שניות.</p> : null}
            {long ? <p className="stm__note">הסרטון ארוך מדקה. יישמרו 60 השניות הראשונות, כמו באינסטגרם.</p> : null}
          </section>

          {PLACES.map(({ id: place, label }) => (
            <section key={place} className="stm__card">
              <h2>{label}</h2>
              <ul className="stm__lines">
                {story.lines.filter((l) => l.place === place).map((l) => (
                  <li key={l.id}>
                      <input ref={(el) => { if (el) inputs.current.set(l.id, el); else inputs.current.delete(l.id); }} data-tone={l.tone} value={l.text} maxLength={160} placeholder="מה כתוב כאן?" aria-label="טקסט השורה" enterKeyHint="done"
                        onChange={(e) => setLine(l.id, (x) => retype(x, e.target.value))} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
                    <div className="stm__opts">
                      <div className="stm__tones" role="group" aria-label="צבע השורה">
                        {(Object.keys(TONES) as Tone[]).map((t) => <button key={t} type="button" data-tone={t} aria-pressed={l.tone === t} aria-label={TONES[t].label} title={TONES[t].label} onClick={() => setLine(l.id, (x) => ({ ...x, tone: t }))}><i /></button>)}
                      </div>
                      <button type="button" className="stm__del" aria-label="מחיקת השורה" onClick={() => set({ lines: story.lines.filter((x) => x.id !== l.id) })}><Trash2 size={18} aria-hidden /></button>
                    </div>
                      {l.tone !== 'orange' && l.text.trim() ? (
                        <div className="stm__words" role="group" aria-label="מילים בכתום"><span>מילה בכתום</span>
                          {words(l).map((w) => <button key={w.from} type="button" aria-pressed={w.on} onClick={() => setLine(l.id, (x) => toggleWord(x, w))}>{w.text}</button>)}
                        </div>
                      ) : null}
                  </li>
                ))}
              </ul>
              {story.lines.length < 10 ? <button type="button" className="stm__add" onClick={() => add(place)}><Plus size={18} aria-hidden />הוספת שורה</button> : null}
            </section>
          ))}

          <section className="stm__card stm__more">
            <label className="stm__size"><span>גודל הטקסט</span><input type="range" min={0.7} max={1.4} step={0.02} value={story.size} onChange={(e) => set({ size: Number(e.target.value) })} /></label>
            {story.template !== 'full' || story.view ? (
              <div className="stm__two" role="group" aria-label="רקע"><span>רקע</span>
                <div><button type="button" aria-pressed={story.backdrop === 'video'} onClick={() => set({ backdrop: 'video' })}>מטושטש</button><button type="button" aria-pressed={story.backdrop === 'black'} onClick={() => set({ backdrop: 'black' })}>שחור</button></div>
              </div>
            ) : null}
            {photos !== 1 ? <div className="stm__two" role="group" aria-label="כניסת הטקסט"><span>כניסת הטקסט</span>
              <div><button type="button" aria-pressed={story.enter} onClick={() => set({ enter: true })}>עם תנועה</button><button type="button" aria-pressed={!story.enter} onClick={() => set({ enter: false })}>מיד</button></div>
            </div> : null}
            {!photos ? <div className="stm__two" role="group" aria-label="קול"><span>קול</span>
              <div><button type="button" aria-pressed={story.sound} onClick={() => set({ sound: true })}><Volume2 size={17} aria-hidden />פועל</button><button type="button" aria-pressed={!story.sound} onClick={() => set({ sound: false })}><VolumeX size={17} aria-hidden />כבוי</button></div>
            </div> : null}
            <button type="button" className="stm__add" onClick={() => { if (window.confirm('להחזיר את הטקסטים והעיצוב של הסטורי הראשון?')) set({ ...FIRST, template: story.template, view: undefined }); }}><RotateCcw size={17} aria-hidden />חזרה לתבנית המקורית</button>
          </section>
        </div>
      </div>
    </div>
  );
}
