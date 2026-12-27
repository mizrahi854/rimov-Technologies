'use client';

import { Download, Film, Monitor, Plus, RotateCcw, Share, Smartphone, Trash2, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Button, useIsClient, useToast } from '@/app/crm/_components/ui';
import { FIRST, restore, retype, STORY, toggleWord, TONES, words, type Line, type Place, type Story, type Template, type Tone } from '@/lib/story';
import { createPainter, loadAssets, type Painter } from './paint';
import { SaveError, saveStory } from './save';
import './story.css';

const KEY = 'rimov-story';
const TEMPLATES: { id: Template; label: string; Icon: typeof Film }[] = [
  { id: 'phone', label: 'בתוך טלפון', Icon: Smartphone },
  { id: 'wide', label: 'סרטון לרוחב', Icon: Monitor },
  { id: 'full', label: 'מסך מלא', Icon: Film },
];
const PLACES: { id: Place; label: string }[] = [{ id: 'top', label: 'טקסט למעלה' }, { id: 'bottom', label: 'טקסט למטה' }];
const PROBLEM = {
  old: 'הדפדפן הזה ישן מדי לשמירת סרטון. צריך לעדכן אותו ולנסות שוב.',
  open: 'הסרטון לא נפתח בדפדפן הזה. נסו לשמור אותו כ־MP4 ולבחור שוב.',
  fail: 'השמירה נעצרה באמצע. השאירו את המסך פתוח ונסו שוב.',
};
const newId = () => Math.random().toString(36).slice(2, 9);
const fileName = () => `RIMOV-story-${new Date().toLocaleDateString('en-CA')}-${new Date().toTimeString().slice(0, 5).replace(':', '')}.mp4`;

export function StoryMaker(props: { font: string; phone: string; screen: string }) {
  // the draft lives on the device, so the editor starts only in the browser
  return useIsClient() ? <Maker {...props} /> : <div className="stm"><div className="fl-head"><h1>סטורי</h1></div></div>;
}

function Maker({ font, phone, screen }: { font: string; phone: string; screen: string }) {
  const toast = useToast();
  const [story, setStory] = useState<Story>(() => { try { return restore(localStorage.getItem(KEY)); } catch { return FIRST; } });
  const [file, setFile] = useState<File | null>(null);
  const [clip, setClip] = useState<{ el: HTMLVideoElement; w: number; h: number; seconds: number } | null>(null);
  const [painter, setPainter] = useState<Painter | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<number | null>(null);
  const [done, setDone] = useState<{ file: File; url: string } | null>(null);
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

  // the chosen clip, playing quietly behind the preview
  useEffect(() => {
    if (!file) return;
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
      setStory((s) => (w > h && s.template !== 'wide' ? { ...s, template: 'wide' } : w < h && s.template === 'wide' ? { ...s, template: 'phone' } : s));
      void el.play().catch(() => {});
    };
    el.onerror = () => { if (!off) { setError(PROBLEM.open); setFile(null); } };
    el.src = url;
    void el.play().catch(() => {});
    return () => { off = true; el.pause(); el.removeAttribute('src'); el.load(); URL.revokeObjectURL(url); setClip(null); };
  }, [file]);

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
    if (calm) clip.el.pause(); else void clip.el.play().catch(() => {});
    const draw = () => {
      if (clip.el.readyState >= 2) painter.paint(g, story, at, { image: clip.el, w: clip.w, h: clip.h }, calm ? 9 : clip.el.currentTime);
      if (!calm || clip.el.readyState < 2) raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [painter, at, clip, story, saving]);

  const choose = (f: File | undefined | null) => {
    if (!f) return;
    if (!f.type.startsWith('video/') && !/\.(mp4|mov|m4v|webm)$/i.test(f.name)) { setError('צריך לבחור קובץ סרטון.'); return; }
    setError(''); setDone(null); setFile(f);
  };

  const save = async () => {
    if (!file || !painter || !clip) return;
    setError(''); setDone(null); setBusy(0);
    clip.el.pause();
    const ctl = new AbortController();
    abort.current = ctl;
    const awake = await navigator.wakeLock?.request('screen').catch(() => null);
    try {
      const { blob, mute } = await saveStory(file, live.current, painter, (p) => setBusy(p), ctl.signal);
      if (ctl.signal.aborted) return;
      const ready = new File([blob], fileName(), { type: 'video/mp4' });
      const url = URL.createObjectURL(ready);
      setDone({ file: ready, url });
      if (mute) toast('הסרטון נשמר בלי קול: הדפדפן לא מכיר את סוג הקול שלו', 'err');
      if (!canShare(ready)) download(url, ready.name);
    } catch (e) {
      if (!ctl.signal.aborted) { console.error(e); setError(PROBLEM[e instanceof SaveError ? e.kind : 'fail']); }
    } finally { void awake?.release().catch(() => {}); setBusy(null); }
  };

  const drag = (place: Place) => (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = e.currentTarget, y0 = e.clientY, from = live.current.shift[place], k = STORY.h / canvas.current!.clientHeight;
    let moved = false;
    el.setPointerCapture(e.pointerId);
    const move = (m: PointerEvent) => {
      if (!moved && Math.abs(m.clientY - y0) < 4) return;
      moved = true;
      set({ shift: { ...live.current.shift, [place]: Math.round(from + (m.clientY - y0) * k) } });
    };
    const end = (u: PointerEvent) => {
      el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end);
      if (!moved && u.type === 'pointerup') {
        const y = ((u.clientY - canvas.current!.getBoundingClientRect().top) * k);
        const hit = at?.boxes.find((b) => b.place === place && y >= b.y && y <= b.y + b.h);
        if (hit) inputs.current.get(hit.line)?.focus();
      }
    };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  };

  const add = (place: Place) => {
    const id = newId();
    set({ lines: [...story.lines, { id, place, text: '', tone: 'white', mark: [] }] });
    requestAnimationFrame(() => inputs.current.get(id)?.focus());
  };
  const oldApp = navigator.userAgent.includes('RIMOVApp/1.0');
  const long = !!clip && Number.isFinite(clip.seconds) && clip.seconds > STORY.seconds + 0.5;

  return (
    <div className="stm">
      <div className="fl-head"><h1>סטורי</h1></div>
      <input ref={pick} type="file" accept="video/*,.mov,.mp4" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
      <div className="stm__grid">
        <div className="stm__see" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!saving) choose(e.dataTransfer.files[0]); }}>
          <div className="stm__frame" data-saving={saving}>
            <canvas ref={canvas} width={720} height={1280} role="img" aria-label="תצוגה מקדימה של הסטורי" />
            {!saving && PLACES.map(({ id }) => { const r = at?.blocks[id]; return r ? (
              <button key={id} type="button" className="stm__drag" aria-label={`${id === 'top' ? 'הטקסט העליון' : 'הטקסט התחתון'}. גוררים למעלה או למטה, או עם מקשי החצים`}
                style={{ left: `${(r.x / STORY.w) * 100}%`, width: `${(r.w / STORY.w) * 100}%`, top: `${(r.y / STORY.h) * 100}%`, height: `${(r.h / STORY.h) * 100}%` }}
                onPointerDown={drag(id)}
                onKeyDown={(e) => { const d = e.key === 'ArrowUp' ? -10 : e.key === 'ArrowDown' ? 10 : 0; if (d) { e.preventDefault(); set({ shift: { ...story.shift, [id]: story.shift[id] + d } }); } }} />
            ) : null; })}
            {!file && <button type="button" className="stm__pick" onClick={() => pick.current?.click()}><Upload size={22} aria-hidden />בחירת סרטון</button>}
            {saving && <div className="stm__prog" role="progressbar" aria-label="שומר את הסטורי" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(busy * 100)}><b>{Math.round(busy * 100)}%</b><i><u style={{ transform: `scaleX(${busy})` }} /></i></div>}
          </div>
          {file ? (
            <div className="stm__go" aria-live="polite">
              {saving ? <Button size="big" block onClick={() => abort.current?.abort()}><X aria-hidden />עצירה</Button>
                : done ? (canShare(done.file) ? (
                  <>
                    <Button variant="primary" size="big" onClick={() => { void navigator.share({ files: [done.file] }).catch(() => {}); }}><Share aria-hidden />שמירה לטלפון</Button>
                    <p>{oldApp ? 'באפליקציה הזו עדיין אי אפשר לשמור לתמונות. בחרו אינסטגרם או ״שמור בקבצים״, או פתחו את המערכת ב־Safari.' : 'הסטורי מוכן. בחלון שנפתח בוחרים ״שמירת הסרטון״ או אינסטגרם.'}</p>
                  </>
                ) : <><Button variant="primary" size="big" onClick={() => download(done.url, done.file.name)}><Download aria-hidden />להורדה שוב</Button><p>הסטורי ירד לתיקיית ההורדות.</p></>)
                  : <Button variant="primary" size="big" block disabled={!clip || !painter} onClick={save}><Download aria-hidden />שמירת הסטורי</Button>}
            </div>
          ) : null}
        </div>

        <div className="stm__set">
          {error && <Alert kind="err">{error}</Alert>}
          <section className="stm__card">
            <div className="stm__tpl" role="group" aria-label="תבנית">
              {TEMPLATES.map(({ id, label, Icon }) => <button key={id} type="button" aria-pressed={story.template === id} onClick={() => set({ template: id })}><Icon size={22} strokeWidth={1.7} aria-hidden />{label}</button>)}
            </div>
            {file ? <Button block onClick={() => pick.current?.click()} disabled={saving}><Upload aria-hidden />החלפת סרטון</Button> : null}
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
            {story.template !== 'full' ? (
              <div className="stm__two" role="group" aria-label="רקע"><span>רקע</span>
                <div><button type="button" aria-pressed={story.backdrop === 'video'} onClick={() => set({ backdrop: 'video' })}>מטושטש</button><button type="button" aria-pressed={story.backdrop === 'black'} onClick={() => set({ backdrop: 'black' })}>שחור</button></div>
              </div>
            ) : null}
            <div className="stm__two" role="group" aria-label="כניסת הטקסט"><span>כניסת הטקסט</span>
              <div><button type="button" aria-pressed={story.enter} onClick={() => set({ enter: true })}>עם תנועה</button><button type="button" aria-pressed={!story.enter} onClick={() => set({ enter: false })}>מיד</button></div>
            </div>
            <div className="stm__two" role="group" aria-label="קול"><span>קול</span>
              <div><button type="button" aria-pressed={story.sound} onClick={() => set({ sound: true })}><Volume2 size={17} aria-hidden />פועל</button><button type="button" aria-pressed={!story.sound} onClick={() => set({ sound: false })}><VolumeX size={17} aria-hidden />כבוי</button></div>
            </div>
            <button type="button" className="stm__add" onClick={() => { if (window.confirm('להחזיר את הטקסטים והעיצוב של הסטורי הראשון?')) set({ ...FIRST, template: story.template }); }}><RotateCcw size={17} aria-hidden />חזרה לתבנית המקורית</button>
          </section>
        </div>
      </div>
    </div>
  );
}

/** A phone or tablet with a share sheet that takes the file; a computer simply downloads it. */
function canShare(f: File) {
  return matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [f] });
}
function download(url: string, name: string) {
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
}
