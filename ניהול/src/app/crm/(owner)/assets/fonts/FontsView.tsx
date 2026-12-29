'use client';

import { ArrowRight, Download, Pencil, Upload } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { faceFor, families, guessFont } from '@/lib/crm/fonts';
import { bytes } from '@/lib/crm/format';
import type { Font, Fonts } from '@/lib/crm/types';
import { finishUpload, saveFont } from '../../../actions';
import { fileUrl, sendFile } from '../../../_components/files';
import { Button, Dialog, Empty, Field, Input, Select, useAction, useToast } from '../../../_components/ui';
import './fonts.css';

const STYLES = { sans: 'ללא תגים', serif: 'עם תגים', display: 'כותרות', script: 'כתב יד', mono: 'רוחב קבוע' } as const;
const HE = 'דג סקרן שט בים מאוכזב ולפתע מצא לו חברה';
const EN = 'The quick brown fox jumps over the lazy dog 0123456789';
const alias = (id: string) => `rf-${id}`;

export function FontsView({ data }: { data: Fonts }) {
  const [q, setQ] = useState('');
  const [style, setStyle] = useState('');
  const [project, setProject] = useState('');
  const [text, setText] = useState('');
  const [size, setSize] = useState(44);
  const [weight, setWeight] = useState(400);
  const [up, setUp] = useState<string | null>(null);
  const [edit, setEdit] = useState<Font | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const loaded = useRef(new Set<string>());
  const { run } = useAction();
  const toast = useToast();

  // each file is its own face, under a private name, so fonts never leak into the rest of the app
  useEffect(() => {
    for (const f of data.fonts) {
      if (loaded.current.has(f.id)) continue;
      loaded.current.add(f.id);
      const face = new FontFace(alias(f.id), `url("${fileUrl(f.file.id)}")`, { weight: f.variable ? '1 1000' : String(f.weight), style: f.italic ? 'italic' : 'normal' });
      face.load().then((x) => document.fonts.add(x), () => toast(`לא ניתן לקרוא את ${f.file.name}`, 'err'));
    }
  }, [data.fonts, toast]);

  const upload = async (files: File[]) => {
    const failed: string[] = [];
    for (const [i, file] of files.entries()) {
      if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) { failed.push(file.name); continue; }
      setUp(`מעלה ${i + 1} מתוך ${files.length}`);
      const t = await sendFile(file, {}, () => {}).catch(() => null);
      const done = t?.ok ? await finishUpload(t.data.id).catch(() => null) : null;
      const r = t?.ok && done?.ok ? await run(() => saveFont(null, { ...guessFont(file.name), fileId: t.data.id })) : null;
      if (!r?.ok) failed.push(file.name);
    }
    setUp(null);
    if (files.length > failed.length) toast('הפונטים נשמרו');
    if (failed.length) toast(`לא נשמרו: ${failed.join(', ')}. TTF, OTF, WOFF או WOFF2, עד 15MB`, 'err');
  };

  const needle = q.trim().toLowerCase();
  const shown = families(data.fonts).filter((faces) =>
    (!needle || faces.some((f) => `${f.family} ${f.file.name} ${f.license ?? ''} ${f.source ?? ''}`.toLowerCase().includes(needle)))
    && (!style || faces.some((f) => f.style === style))
    && (!project || faces.some((f) => f.projectIds.includes(project))));
  const names = (ids: string[]) => data.projects.filter((p) => ids.includes(p.id)).map((p) => p.name).join(', ');

  return (
    <div className="stack">
      <div className="page-head">
        <div className="page-head__text">
          <Link className="link small fn-back" href="/crm/assets"><ArrowRight size={14} aria-hidden /> נכסים</Link>
          <h1>פונטים</h1>
          <p className="muted">הספרייה של RIMOV. העלאה כאן לא משנה את הפונט של האתר.</p>
        </div>
        <div className="page-head__end">
          <input ref={picker} type="file" accept=".ttf,.otf,.woff,.woff2" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; if (f.length) void upload(f); }} />
          <Button variant="primary" busy={!!up} onClick={() => picker.current?.click()}><Upload aria-hidden />{up ?? 'העלאת פונטים'}</Button>
        </div>
      </div>

      <section className="card card--pad fn-bar">
        <Field label="טקסט לבדיקה">{(a) => <Input {...a} dir="auto" value={text} placeholder="אפשר לכתוב כאן כל טקסט" onChange={(e) => setText(e.target.value)} />}</Field>
        <Field label={`גודל ${size}`}>{(a) => <input {...a} type="range" min={16} max={120} value={size} onChange={(e) => setSize(Number(e.target.value))} />}</Field>
        <Field label={`משקל ${weight}`}>{(a) => <input {...a} type="range" min={100} max={900} step={100} value={weight} onChange={(e) => setWeight(Number(e.target.value))} />}</Field>
      </section>

      <div className="row fn-filters">
        <Input aria-label="חיפוש פונט" type="search" placeholder="חיפוש משפחה, קובץ, רישיון או מקור" value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="סוג" value={style} onChange={(e) => setStyle(e.target.value)}><option value="">כל הסוגים</option>{Object.entries(STYLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
        <Select aria-label="פרויקט" value={project} onChange={(e) => setProject(e.target.value)}><option value="">כל הפרויקטים</option>{data.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
      </div>

      {shown.map((faces) => {
        const face = faceFor(faces, weight);
        const css = { fontFamily: `'${alias(face.id)}'`, fontWeight: weight, fontSize: size };
        return (
          <section key={faces[0]!.id} className="card card--pad fn" aria-label={faces[0]!.family}>
            <div className="between">
              <h2 className="h3"><bdi>{faces[0]!.family}</bdi></h2>
              <span className="small muted">{STYLES[faces[0]!.style]} · {faces.length === 1 ? 'קובץ אחד' : `${faces.length} קבצים`}</span>
            </div>
            <p className="fn-sample" style={css} dir="auto">{text || HE}</p>
            {text ? null : <p className="fn-sample fn-sample--en" style={css} dir="ltr">{EN}</p>}
            <ul className="fn-faces">{faces.map((f) => (
              <li key={f.id}>
                <span><b className="num">{f.variable ? 'משתנה' : f.weight}</b>{f.italic ? ' · נטוי' : ''} <span className="small muted"><bdi>{f.file.name}</bdi> · {bytes(f.file.bytes)}</span>
                  <span className="small muted fn-meta">{f.license ? `רישיון: ${f.license}` : 'רישיון לא צוין'}{f.source ? <> · מקור: <bdi>{f.source}</bdi></> : null}{f.projectIds.length ? ` · בפרויקטים: ${names(f.projectIds)}` : ''}</span></span>
                <span className="row">
                  <a className="cb cb--ghost cb--sm cb--icon" href={fileUrl(f.file.id)} aria-label={`הורדת ${f.file.name}`}><Download aria-hidden /></a>
                  <Button size="sm" variant="ghost" icon aria-label={`עריכת ${f.file.name}`} onClick={() => setEdit(f)}><Pencil aria-hidden /></Button>
                </span>
              </li>))}</ul>
          </section>
        );
      })}
      {shown.length ? null : <section className="card"><Empty center title={data.fonts.length ? 'לא נמצא פונט מתאים' : 'עוד אין פונטים'}>{data.fonts.length ? undefined : 'מעלים קובצי TTF, OTF, WOFF או WOFF2. המשקל והמשפחה מזוהים לפי שם הקובץ.'}</Empty></section>}
      {edit ? <FontForm font={edit} projects={data.projects} onClose={() => setEdit(null)} /> : null}
    </div>
  );
}

function FontForm({ font: f, projects, onClose }: { font: Font; projects: Fonts['projects']; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [v, setV] = useState({ family: f.family, weight: f.weight, italic: f.italic, variable: f.variable, style: f.style, license: f.license ?? '', source: f.source ?? '', projectIds: f.projectIds });
  const [sure, setSure] = useState(false);
  const set = <K extends keyof typeof v>(k: K, value: (typeof v)[K]) => setV((x) => ({ ...x, [k]: value }));
  const save = (data: Record<string, unknown>, ok: string) => run(() => saveFont(f.id, data), { ok, onOk: onClose });
  return (
    <Dialog open onClose={onClose} title={f.file.name} footer={<><Button variant="primary" busy={pending} disabled={!v.family.trim()} onClick={() => save(v, 'נשמר')}>שמירה</Button><Button variant="ghost" onClick={onClose}>ביטול</Button><Button variant="ghost" disabled={pending} onBlur={() => setSure(false)} onClick={() => (sure ? save({ archived: true }, 'הוסר') : setSure(true))}>{sure ? 'להסיר מהספרייה?' : 'הסרה'}</Button></>}>
      <div className="cform">
        <div className="cgrid">
          <Field label="משפחה">{(a) => <Input {...a} value={v.family} maxLength={80} onChange={(e) => set('family', e.target.value)} />}</Field>
          <Field label="משקל">{(a) => <Select {...a} value={v.weight} onChange={(e) => set('weight', Number(e.target.value))}>{[100, 200, 300, 400, 500, 600, 700, 800, 900].map((w) => <option key={w} value={w}>{w}</option>)}</Select>}</Field>
          <Field label="סוג">{(a) => <Select {...a} value={v.style} onChange={(e) => set('style', e.target.value as Font['style'])}>{Object.entries(STYLES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</Select>}</Field>
        </div>
        <label className="row"><input type="checkbox" checked={v.italic} onChange={(e) => set('italic', e.target.checked)} />נטוי</label>
        <label className="row"><input type="checkbox" checked={v.variable} onChange={(e) => set('variable', e.target.checked)} />פונט משתנה (כל המשקלים בקובץ אחד)</label>
        <Field label="רישיון" optional>{(a) => <Input {...a} value={v.license} maxLength={500} placeholder="למשל OFL, או רישיון שנרכש" onChange={(e) => set('license', e.target.value)} />}</Field>
        <Field label="מקור" optional>{(a) => <Input {...a} dir="auto" value={v.source} maxLength={500} placeholder="מאיפה הגיע" onChange={(e) => set('source', e.target.value)} />}</Field>
        {projects.length ? <fieldset className="fn-projects"><legend>בשימוש בפרויקטים</legend>{projects.map((p) => (
          <label key={p.id} className="row"><input type="checkbox" checked={v.projectIds.includes(p.id)} onChange={(e) => set('projectIds', e.target.checked ? [...v.projectIds, p.id] : v.projectIds.filter((x) => x !== p.id))} />{p.name}</label>))}</fieldset> : null}
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
