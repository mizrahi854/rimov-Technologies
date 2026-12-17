'use client';

import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { useId, useState } from 'react';
import type { Data, Field } from '@/lib/site/content';
import { MediaPicker } from './media';

/** Renders any schema from lib/site/content as a form. Controlled: value in, whole new value out. */
export function SchemaForm({ fields, value, onChange }: { fields: Field[]; value: Data; onChange: (v: Data) => void }) {
  const set = (k: string, v: unknown) => onChange({ ...value, [k]: v });
  return (
    <div className="sf">
      {fields.map((f) => (
        <FieldInput key={f.key} field={f} value={value[f.key]} onChange={(v) => set(f.key, v)} />
      ))}
    </div>
  );
}

function Count({ v, max }: { v: string; max?: number }) {
  if (!max) return null;
  return <span className={`sf__count${v.length > max ? ' is-over' : ''}`} aria-hidden>{v.length}/{max}</span>;
}

function Label({ id, field, v }: { id: string; field: Field; v?: string }) {
  return (
    <span className="field__row">
      <label htmlFor={id} className="field__label">{field.label}</label>
      {v !== undefined && 'max' in field && <Count v={v} max={field.max} />}
    </span>
  );
}

function FieldInput({ field, value, onChange }: { field: Field; value: unknown; onChange: (v: unknown) => void }) {
  const id = useId();
  const str = typeof value === 'string' ? value : '';
  const help = field.help ? <span className="form__hint" style={{ paddingInline: 4 }}>{field.help}</span> : null;
  switch (field.kind) {
    case 'text':
    case 'url':
      return (
        <div className="field">
          <Label id={id} field={field} v={str} />
          <input id={id} className="input" value={str} onChange={(e) => onChange(e.target.value)}
            maxLength={field.kind === 'text' && field.max ? field.max + 40 : 500} dir={field.kind === 'url' ? 'ltr' : undefined}
            placeholder={field.placeholder} inputMode={field.kind === 'url' ? 'url' : undefined} />
          {help}
        </div>
      );
    case 'textarea':
      return (
        <div className="field">
          <Label id={id} field={field} v={str} />
          <textarea id={id} className="input input--area" rows={Math.min(10, Math.max(3, Math.ceil(str.length / 80)))} value={str}
            onChange={(e) => onChange(e.target.value)} maxLength={(field.max ?? 4000) + 200} />
          {help}
        </div>
      );
    case 'toggle':
      return (
        <label className="switch">
          <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          <i aria-hidden />
          <span>{field.label}{field.help && <span className="form__hint" style={{ display: 'block' }}>{field.help}</span>}</span>
        </label>
      );
    case 'select':
      return (
        <div className="field">
          <Label id={id} field={field} />
          <select id={id} className="input" value={str} onChange={(e) => onChange(e.target.value)}>
            {field.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          {help}
        </div>
      );
    case 'multiselect': {
      const list = Array.isArray(value) ? (value as string[]) : [];
      return (
        <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="field__label" style={{ marginBottom: 6 }}>{field.label}</legend>
          <div className="checks">
            {field.options.map((o) => (
              <label key={o.value}>
                <input type="checkbox" checked={list.includes(o.value)} onChange={(e) => onChange(e.target.checked ? [...list, o.value] : list.filter((x) => x !== o.value))} />
                {o.label}
              </label>
            ))}
          </div>
          {help}
        </fieldset>
      );
    }
    case 'media':
      return (
        <div className="field">
          <span className="field__label">{field.label}</span>
          <MediaPicker value={str} accept={field.accept} onChange={onChange} />
          {help}
        </div>
      );
    case 'tags':
      return <TagsInput id={id} field={field} value={Array.isArray(value) ? (value as string[]) : []} onChange={onChange} />;
    case 'list':
      return <ListInput field={field} value={Array.isArray(value) ? (value as Data[]) : []} onChange={onChange} />;
  }
}

function TagsInput({ id, field, value, onChange }: { id: string; field: Extract<Field, { kind: 'tags' }>; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState('');
  const add = () => {
    const t = text.trim();
    if (t && !value.includes(t) && value.length < (field.max ?? 20)) onChange([...value, t]);
    setText('');
  };
  return (
    <div className="field">
      <label htmlFor={id} className="field__label">{field.label}</label>
      <div className="tagsin">
        {value.map((t) => (
          <span key={t} className="chip-ghost">{t}<button type="button" onClick={() => onChange(value.filter((x) => x !== t))} aria-label={`הסרת ${t}`}><X size={13} /></button></span>
        ))}
        <input id={id} value={text} onChange={(e) => setText(e.target.value)} placeholder="הקלידו ולחצו Enter"
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } }} onBlur={add} />
      </div>
      {field.help && <span className="form__hint" style={{ paddingInline: 4 }}>{field.help}</span>}
    </div>
  );
}

function ListInput({ field, value, onChange }: { field: Extract<Field, { kind: 'list' }>; value: Data[]; onChange: (v: Data[]) => void }) {
  const blank = () => Object.fromEntries(field.of.map((f) => [f.key, f.kind === 'toggle' ? false : f.kind === 'tags' || f.kind === 'multiselect' || f.kind === 'list' ? [] : '']));
  const move = (i: number, d: number) => {
    const n = [...value];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x!);
    onChange(n);
  };
  return (
    <div className="field">
      <span className="field__label">{field.label}</span>
      {field.help && <span className="form__hint" style={{ paddingInline: 4 }}>{field.help}</span>}
      <div className="sf-list">
        {value.map((item, i) => (
          <div key={i} className="sf-list__item">
            <div className="sf-list__head">
              <span>{field.itemLabel} {i + 1}</span>
              <button type="button" className="iconbtn iconbtn--sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="הזזה למעלה"><ArrowUp size={15} /></button>
              <button type="button" className="iconbtn iconbtn--sm" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label="הזזה למטה"><ArrowDown size={15} /></button>
              <button type="button" className="iconbtn iconbtn--sm" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`מחיקת ${field.itemLabel} ${i + 1}`}><Trash2 size={15} /></button>
            </div>
            <SchemaForm fields={field.of} value={item} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} />
          </div>
        ))}
        {value.length < (field.max ?? 50) && (
          <button type="button" className="btn btn--glass btn--sm" style={{ justifySelf: 'start' }} onClick={() => onChange([...value, blank()])}>
            <Plus size={15} aria-hidden /> הוספת {field.itemLabel}
          </button>
        )}
      </div>
    </div>
  );
}
