'use client';

import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import { Toast, useToast } from '@/app/references/_components/ui';
import type { Data } from '@/lib/site/content';
import { LIVE, type LiveKey } from '@/lib/site/live';
import type { SiteDoc } from '@/lib/site/types';
import { SchemaForm } from './SchemaForm';
import { SaveBar, useDoc, Versions } from './useDoc';
import './live.css';

const at = (d: Data, path: string[]): Data => path.reduce<Data>((o, k) => (o[k] && typeof o[k] === 'object' ? (o[k] as Data) : {}), d);
const put = (d: Data, path: string[], v: Data): Data => (path.length ? { ...d, [path[0]!]: put(at(d, path.slice(0, 1)), path.slice(1), v) } : { ...d, ...v });

/** Edits one connected document: pick a part, change its texts, publish to the site. */
export function LiveEditor({ doc, initial }: { doc: LiveKey; initial: SiteDoc }) {
  const { toast, show, hide } = useToast();
  const e = useDoc<Data>(initial, show);
  const def = LIVE[doc];
  const [id, setId] = useState(def.parts[0]!.id);
  const part = def.parts.find((p) => p.id === id) ?? def.parts[0]!;
  const label = (p: (typeof def.parts)[number]) => {
    const v = at(e.draft, p.path);
    return p.group && p.id !== 'head' ? String(v.name || v.title || p.label) : p.label;
  };
  return (
    <>
      <header className="ph">
        <div className="ph__text"><h1 className="ph__title">{def.title}</h1><p className="ph__sub">{def.sub}</p></div>
        <div className="ph__actions"><a className="btn btn--glass btn--sm" href={def.view} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden /> לראות באתר</a></div>
      </header>
      <SaveBar changed={e.changed} dirty={e.doc.dirty} pending={e.pending} version={e.doc.version} publishedAt={e.doc.publishedAt}
        updatedBy={e.doc.updatedBy} onSave={e.save} onPublish={e.publish} onDiscard={e.discard} />
      <div className="live">
        <nav className="live__parts" aria-label="מה לערוך">
          {def.parts.map((p, i) => (
            <div key={p.id}>
              {p.group && p.group !== def.parts[i - 1]?.group ? <p>{p.group}</p> : null}
              <button type="button" aria-pressed={p.id === part.id} onClick={() => setId(p.id)}>{label(p)}{JSON.stringify(at(e.draft, p.path)) !== JSON.stringify(at((e.doc.published ?? {}) as Data, p.path)) ? <i aria-label="שונה ועוד לא באתר" /> : null}</button>
            </div>
          ))}
        </nav>
        <div className="live__main">
          <section className="g sect" aria-label={label(part)}>
            <SchemaForm key={part.id} fields={part.fields} value={at(e.draft, part.path)} onChange={(v) => e.setDraft((d) => put(d, part.path, v))} />
          </section>
          <Versions versions={e.doc.versions} current={e.doc.version} onRestore={e.restore} pending={e.pending} />
        </div>
      </div>
      <Toast toast={toast} onClose={hide} />
    </>
  );
}
