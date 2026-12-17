'use client';

import Link from 'next/link';
import { Toast, useToast } from '@/app/references/_components/ui';
import { GLOBAL_DOCS, type Data } from '@/lib/site/content';
import type { SiteDoc } from '@/lib/site/types';
import { SchemaForm } from './SchemaForm';
import { SaveBar, useDoc, Versions } from './useDoc';

const NOTES: Record<keyof typeof GLOBAL_DOCS, string> = {
  settings: 'פרטים שמופיעים באתר ובכפתורי יצירת הקשר. שדה ריק לא מוצג באתר בכלל.',
  nav: 'הקישורים בתפריט העליון והכפתור הבולט שלידם.',
  footer: 'הטקסט והקישורים בתחתית כל עמוד.',
  redirects: 'כשכתובת של עמוד משתנה, מפנים מהישנה לחדשה כדי לא לאבד מבקרים ודירוג בגוגל.',
  blog: 'אזור המאמרים כבוי עד שהבלוג עולה. אפשר לכתוב מאמרים מראש ולפרסם אותם כשמפעילים.',
};

export function SettingsEditor({ tab, initial }: { tab: keyof typeof GLOBAL_DOCS; initial: SiteDoc }) {
  const { toast, show, hide } = useToast();
  const e = useDoc<Data>(initial, show);
  const def = GLOBAL_DOCS[tab];
  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <h1 className="ph__title">הגדרות האתר</h1>
          <p className="ph__sub">{NOTES[tab]}</p>
        </div>
      </header>
      <nav className="filters" aria-label="סוג הגדרות">
        {(Object.keys(GLOBAL_DOCS) as (keyof typeof GLOBAL_DOCS)[]).map((k) => (
          <Link key={k} href={`/site/settings?tab=${k}`} className={`fchip${k === tab ? ' is-on' : ''}`} aria-current={k === tab ? 'page' : undefined}>{GLOBAL_DOCS[k].title}</Link>
        ))}
      </nav>
      <SaveBar changed={e.changed} dirty={e.doc.dirty} pending={e.pending} version={e.doc.version} publishedAt={e.doc.publishedAt}
        updatedBy={e.doc.updatedBy} onSave={e.save} onPublish={e.publish} onDiscard={e.discard} />
      <div className="editor" style={{ marginTop: 12 }}>
        <div className="editor__main">
          <section className="g sect"><SchemaForm fields={def.fields} value={e.draft} onChange={(v) => e.setDraft({ ...v, title: def.title })} /></section>
        </div>
        <aside className="editor__aside">
          <Versions versions={e.doc.versions} current={e.doc.version} onRestore={e.restore} pending={e.pending} />
        </aside>
      </div>
      <Toast toast={toast} onClose={hide} />
    </>
  );
}
