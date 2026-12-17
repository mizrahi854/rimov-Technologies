'use client';

import { ArrowDown, ArrowRight, ArrowUp, ChevronDown, Eye, EyeOff, Monitor, Search, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Toast, useToast } from '@/app/references/_components/ui';
import { SECTIONS, SEO_FIELDS, type Data, type PageDoc, type Section } from '@/lib/site/content';
import { siteFileUrl } from '@/lib/site/media-url';
import type { SiteDoc } from '@/lib/site/types';
import { SchemaForm } from './SchemaForm';
import { SaveBar, useDoc, Versions } from './useDoc';

const s = (v: unknown) => (typeof v === 'string' ? v : '');

function summary(sec: Section) {
  return s(sec.data.title) || s(sec.data.kicker) || s(sec.data.body).slice(0, 60) || 'ריק';
}

export function PageEditor({ initial }: { initial: SiteDoc<PageDoc> }) {
  const { toast, show, hide } = useToast();
  const e = useDoc<PageDoc>(initial, show, (d) => (d.seo.title.trim() ? [] : ['חסרה כותרת לגוגל']));
  const { draft, setDraft } = e;
  const [open, setOpen] = useState<string | null>(draft.sections[0]?.id ?? null);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');

  const setSection = (id: string, patch: Partial<Section>) =>
    setDraft({ ...draft, sections: draft.sections.map((x) => (x.id === id ? { ...x, ...patch } : x)) });
  const move = (i: number, d: number) => {
    const n = [...draft.sections];
    const [x] = n.splice(i, 1);
    n.splice(i + d, 0, x!);
    setDraft({ ...draft, sections: n });
  };

  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <p className="ph__eyebrow"><Link href="/site/pages"><ArrowRight size={14} aria-hidden /> עמודים</Link></p>
          <h1 className="ph__title">{draft.title}</h1>
          <p className="ph__sub"><span dir="ltr">{draft.path}</span>{!draft.live && ' · העמוד עוד לא קיים באתר, אפשר להכין את התוכן מראש'}</p>
        </div>
      </header>

      <SaveBar changed={e.changed} dirty={e.doc.dirty} pending={e.pending} version={e.doc.version} publishedAt={e.doc.publishedAt}
        updatedBy={e.doc.updatedBy} onSave={e.save} onPublish={e.publish} onDiscard={e.discard} />

      <div className="editor" style={{ marginTop: 12 }}>
        <div className="editor__main">
          {draft.sections.map((sec, i) => {
            const def = SECTIONS[sec.type];
            if (!def) return null;
            const isOpen = open === sec.id;
            return (
              <section key={sec.id} className={`g secblock${sec.hidden ? ' is-hidden' : ''}`}>
                <div className="secblock__head">
                  <button type="button" className="secblock__toggle" onClick={() => setOpen(isOpen ? null : sec.id)} aria-expanded={isOpen}>
                    <span className="secblock__num">{i + 1}</span>
                    <span style={{ display: 'grid', minWidth: 0 }}><b>{def.label}{sec.hidden ? ' · מוסתר' : ''}</b><span>{summary(sec)}</span></span>
                    <ChevronDown size={18} aria-hidden style={{ marginInlineStart: 'auto', transform: isOpen ? 'rotate(180deg)' : 'none', transition: 'transform 200ms' }} />
                  </button>
                  {def.movable && (
                    <>
                      <button type="button" className="iconbtn iconbtn--sm" onClick={() => move(i, -1)} disabled={i === 0 || !SECTIONS[draft.sections[i - 1]!.type]?.movable} aria-label="הזזת הסקשן למעלה"><ArrowUp size={16} /></button>
                      <button type="button" className="iconbtn iconbtn--sm" onClick={() => move(i, 1)} disabled={i === draft.sections.length - 1 || !SECTIONS[draft.sections[i + 1]!.type]?.movable} aria-label="הזזת הסקשן למטה"><ArrowDown size={16} /></button>
                    </>
                  )}
                  {def.hideable && (
                    <button type="button" className="iconbtn iconbtn--sm" onClick={() => setSection(sec.id, { hidden: !sec.hidden })} aria-label={sec.hidden ? 'הצגת הסקשן' : 'הסתרת הסקשן'} title={sec.hidden ? 'הצגה' : 'הסתרה'}>
                      {sec.hidden ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  )}
                </div>
                {isOpen && (
                  <div className="secblock__body">
                    <SchemaForm fields={def.fields} value={sec.data} onChange={(v) => setSection(sec.id, { data: v })} />
                  </div>
                )}
              </section>
            );
          })}

          <section className="g secblock">
            <div className="secblock__head">
              <button type="button" className="secblock__toggle" onClick={() => setOpen(open === '__seo' ? null : '__seo')} aria-expanded={open === '__seo'}>
                <span className="secblock__num"><Search size={14} aria-hidden /></span>
                <span style={{ display: 'grid', minWidth: 0 }}><b>הופעה בגוגל ושיתוף</b><span>{draft.seo.title || 'חסרה כותרת'}</span></span>
                <ChevronDown size={18} aria-hidden style={{ marginInlineStart: 'auto', transform: open === '__seo' ? 'rotate(180deg)' : 'none', transition: 'transform 200ms' }} />
              </button>
            </div>
            {open === '__seo' && (
              <div className="secblock__body">
                <SchemaForm fields={SEO_FIELDS} value={draft.seo as unknown as Data} onChange={(v) => setDraft({ ...draft, seo: v as PageDoc['seo'] })} />
                <div className="note--box" aria-label="כך זה ייראה בגוגל">
                  <p style={{ color: '#1a0dab', fontSize: 17, lineHeight: 1.3 }}>{draft.seo.title || draft.title}</p>
                  <p style={{ color: '#006621', fontSize: 13, direction: 'ltr', textAlign: 'right' }}>rimov-technologies.vercel.app{draft.path === '/' ? '' : draft.path}</p>
                  <p style={{ color: '#545454', fontSize: 13.5, lineHeight: 1.5 }}>{draft.seo.description.slice(0, 155) || 'אין תיאור. גוגל יבחר טקסט מהעמוד.'}</p>
                </div>
                <p className="note">כשמשנים כתובת של עמוד, מוסיפים הפניה מהכתובת הישנה ב<Link href="/site/settings?tab=redirects">הגדרות האתר</Link>.</p>
              </div>
            )}
          </section>
        </div>

        <aside className="editor__aside">
          <section className="g pv" aria-label="תצוגה מקדימה">
            <div className="pv__bar">
              <b style={{ fontSize: 15 }}>תצוגה מקדימה</b>
              <div className="seg" role="group" aria-label="מכשיר">
                <button type="button" className={device === 'desktop' ? 'is-on' : ''} onClick={() => setDevice('desktop')} aria-pressed={device === 'desktop'}><Monitor size={14} aria-hidden /> מחשב</button>
                <button type="button" className={device === 'mobile' ? 'is-on' : ''} onClick={() => setDevice('mobile')} aria-pressed={device === 'mobile'}><Smartphone size={14} aria-hidden /> נייד</button>
              </div>
            </div>
            <div className="pv__stage">
              <div className={`pv__frame${device === 'mobile' ? ' is-mobile' : ''}`}>
                {draft.sections.map((sec) => <PreviewSection key={sec.id} sec={sec} />)}
              </div>
            </div>
            <p className="pv__note">סקיצה של התוכן לפי הסדר באתר, כולל הטיוטה. העיצוב המלא של האתר נשאר כמו שהוא.</p>
          </section>
          <Versions versions={e.doc.versions} current={e.doc.version} onRestore={e.restore} pending={e.pending} />
        </aside>
      </div>
      <Toast toast={toast} onClose={hide} />
    </>
  );
}

function PreviewSection({ sec }: { sec: Section }) {
  const d = sec.data;
  const media = s(d.media);
  const items = Array.isArray(d.items) ? (d.items as Data[]) : [];
  return (
    <div className={`pv__sec${sec.hidden ? ' is-hidden' : ''}${sec.type === 'hero' ? ' pv__sec--hero' : ''}${sec.type === 'contact' ? ' pv__sec--dark' : ''}`}>
      {s(d.kicker) && <p className="pv__k">{s(d.kicker)}</p>}
      {(s(d.title) || s(d.title2)) && (
        <p className="pv__h">{s(d.title)}{s(d.title2) && <><br /><mark>{s(d.title2)}</mark></>}</p>
      )}
      {(s(d.subtitle) || s(d.body) || s(d.intro)) && <p className="pv__p" style={sec.type === 'contact' ? { color: 'rgba(255,255,255,.7)' } : undefined}>{s(d.subtitle) || s(d.body) || s(d.intro)}</p>}
      {items.length > 0 && <div className="pv__steps">{items.map((it, i) => <div key={i}><b>{s(it.title)}</b>{s(it.body).slice(0, 90)}</div>)}</div>}
      {sec.type === 'collection' && <p className="pv__p" style={{ fontStyle: 'italic' }}>כאן מוצגים הפריטים מהרשימה (פרויקטים או שירותים)</p>}
      {(s(d.ctaLabel) || s(d.button)) && <span className="pv__btn" style={sec.type === 'contact' ? { background: 'var(--lime)', color: '#111' } : undefined}>{s(d.ctaLabel) || s(d.button)}</span>}
      {media && (/\.(mp4|webm|mov)$/.test(media)
        ? <video className="pv__img" src={siteFileUrl(media)} muted playsInline />
        // eslint-disable-next-line @next/next/no-img-element
        : <img className="pv__img" src={siteFileUrl(media)} alt="" />)}
    </div>
  );
}
