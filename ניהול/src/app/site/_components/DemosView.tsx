'use client';

import { Copy, ExternalLink, Maximize2, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Sheet, Toast, useToast } from '@/app/references/_components/ui';
import { DemoView } from '@/components/site/DemoView';
import { BASE_PATH } from '@/config/base-path';
import { ACCENTS, type DemoScreen, type DemoTemplate, type Demos, type ScreenKind } from '@/lib/site/demos';
import type { Capability } from '@/lib/site/quiz';
import { can, type DemoLink, type SiteDoc, type SiteRole } from '@/lib/site/types';
import { createDemoLink, listDemoLinks, revokeDemoLink } from '../actions';
import { ago } from './format';
import { SaveBar, useDoc, Versions } from './useDoc';

const KIND_LABEL: Record<ScreenKind, string> = { table: 'טבלה', board: 'לוח שלבים', calendar: 'יומן שבועי', messages: 'הודעות' };
const ROW_HINT: Record<ScreenKind, string> = {
  table: 'כל שורה: ערך לכל עמודה, לפי הסדר',
  board: 'כל שורה: כותרת, שורת משנה, מספר השלב (0 = הראשון)',
  calendar: 'כל שורה: יום (0 = ראשון עד 4 = חמישי), שעה, כותרת, פירוט',
  messages: 'כל שורה: למי, נוסח ההודעה, מתי',
};

export function DemosView({ tab, initial, capabilities, links: initialLinks, role }: {
  tab: 'links' | 'templates';
  initial: SiteDoc<Demos>;
  capabilities: Capability[];
  links: DemoLink[];
  role: SiteRole;
}) {
  const { toast, show, hide } = useToast();
  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <h1 className="ph__title">הדמיות</h1>
          <p className="ph__sub">ההדמיה שהלקוח רואה אחרי השאלון: התבנית לפי התחום, המסכים, נתוני הדוגמה, והקישורים ששמרתם ושלחתם.</p>
        </div>
      </header>
      <nav className="filters" aria-label="אזור">
        <Link href="/site/demos" className={`fchip${tab === 'links' ? ' is-on' : ''}`}>קישורים שנשלחו</Link>
        {can.content(role) && <Link href="/site/demos?tab=templates" className={`fchip${tab === 'templates' ? ' is-on' : ''}`}>תבניות</Link>}
      </nav>
      {tab === 'links' ? (
        <LinksPanel initial={initialLinks} templates={(initial.published ?? initial.draft).templates} capabilities={capabilities} canCreate={can.demoLinks(role)} show={show} />
      ) : (
        <TemplatesEditor initial={initial} capabilities={capabilities} show={show} />
      )}
      <Toast toast={toast} onClose={hide} />
    </>
  );
}

type Show = (t: { text: string; tone?: 'ok' | 'error' }, ms?: number) => void;

function LinksPanel({ initial, templates, capabilities, canCreate, show }: { initial: DemoLink[]; templates: DemoTemplate[]; capabilities: Capability[]; canCreate: boolean; show: Show }) {
  const [links, setLinks] = useState(initial);
  const [pending, run] = useTransition();
  const [creating, setCreating] = useState(false);
  const url = (t: string) => `${window.location.origin}${BASE_PATH}/d/${t}`;
  const refresh = async () => {
    const r = await listDemoLinks();
    if (r.ok) setLinks(r.data);
  };
  const copy = async (t: string) => {
    try {
      await navigator.clipboard.writeText(url(t));
      show({ text: 'הקישור הועתק' }, 1800);
    } catch {
      show({ text: 'ההעתקה נכשלה', tone: 'error' });
    }
  };
  return (
    <>
      {canCreate && (
        <div className="row" style={{ marginBottom: 12 }}>
          <button type="button" className="btn btn--lime btn--sm" onClick={() => setCreating(true)}><Plus size={16} aria-hidden /> הדמיה חדשה לשליחה</button>
        </div>
      )}
      <section className="g">
        {links.length === 0 ? (
          <div className="empty"><b>עוד אין הדמיות</b><p>כל מי שמסיים את השאלון מקבל הדמיה, והיא תופיע כאן. אפשר גם ליצור הדמיה ידנית ולשלוח קישור.</p></div>
        ) : links.map((l) => (
          <div key={l.token} className={`dlink${l.revokedAt ? ' is-off' : ''}`}>
            <div className="dlink__body">
              <b>{l.businessName}</b>
              <span className="trow__meta">
                <span>{templates.find((t) => t.id === l.template)?.name ?? l.template}</span>
                <span>{l.createdBy === 'questionnaire' ? 'מהשאלון' : `נוצר ע״י ${l.createdBy?.split('@')[0] ?? ''}`} · {ago(l.createdAt)}</span>
                <span>{l.views} צפיות{l.lastViewedAt ? ` · אחרונה ${ago(l.lastViewedAt)}` : ''}</span>
                {l.revokedAt && <span className="tag-mini">הגישה בוטלה</span>}
                {l.leadId && <Link href={`/site/leads/${l.leadId}`}>פנייה: {l.leadName ?? 'פתיחה'}</Link>}
              </span>
            </div>
            <a className="btn btn--glass btn--sm" href={`${BASE_PATH}/d/${l.token}?internal=1`} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} aria-hidden /> צפייה</a>
            {!l.revokedAt && <button type="button" className="btn btn--ghost btn--sm" onClick={() => copy(l.token)}><Copy size={15} aria-hidden /> קישור</button>}
            {canCreate && (
              <button type="button" className="btn btn--ghost btn--sm" disabled={pending} onClick={() => run(async () => {
                const r = await revokeDemoLink(l.token, !l.revokedAt);
                if (!r.ok) return show({ text: r.error, tone: 'error' });
                await refresh();
                show({ text: l.revokedAt ? 'הגישה הוחזרה' : 'הגישה לקישור בוטלה' }, 2200);
              })}>{l.revokedAt ? <><RotateCcw size={15} aria-hidden /> החזרה</> : 'ביטול גישה'}</button>
            )}
          </div>
        ))}
      </section>
      <Sheet open={creating} onClose={() => setCreating(false)} title="הדמיה חדשה" labelId="demo-new">
        {creating && <NewLink templates={templates.filter((t) => t.enabled)} capabilities={capabilities} onCreated={async (token) => { setCreating(false); await refresh(); await copy(token); }} show={show} />}
      </Sheet>
    </>
  );
}

function NewLink({ templates, capabilities, onCreated, show }: { templates: DemoTemplate[]; capabilities: Capability[]; onCreated: (t: string) => void; show: Show }) {
  const [tpl, setTpl] = useState(templates[0]?.id ?? '');
  const [business, setBusiness] = useState('');
  const [caps, setCaps] = useState<string[]>([]);
  const [pending, run] = useTransition();
  const available = capabilities.filter((c) => templates.find((t) => t.id === tpl)?.screens[c.id]);
  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); run(async () => {
      const r = await createDemoLink(tpl, business, caps);
      if (!r.ok) return show({ text: r.error, tone: 'error' });
      onCreated(r.data.token);
    }); }}>
      <label className="field"><span className="field__label">שם העסק שיופיע בהדמיה</span><input className="input" value={business} onChange={(e) => setBusiness(e.target.value)} maxLength={120} required data-autofocus /></label>
      <label className="field"><span className="field__label">תבנית</span>
        <select className="input" value={tpl} onChange={(e) => { setTpl(e.target.value); setCaps([]); }}>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
      </label>
      <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="field__label" style={{ marginBottom: 6 }}>מסכים להציג</legend>
        <div className="capchips">
          {available.map((c) => {
            const on = caps.includes(c.id);
            return <button key={c.id} type="button" className={on ? 'is-on' : ''} aria-pressed={on} onClick={() => setCaps(on ? caps.filter((x) => x !== c.id) : [...caps, c.id])}>{c.label}</button>;
          })}
        </div>
        <span className="form__hint">בלי בחירה יוצגו ארבעת המסכים הראשונים של התבנית.</span>
      </fieldset>
      <button className="btn btn--primary btn--block" disabled={pending || !business.trim() || !tpl}>יצירה והעתקת הקישור</button>
    </form>
  );
}

function TemplatesEditor({ initial, capabilities, show }: { initial: SiteDoc<Demos>; capabilities: Capability[]; show: Show }) {
  const e = useDoc<Demos>(initial, show);
  const d = e.draft;
  const [sel, setSel] = useState(d.templates[0]?.id ?? '');
  const [screen, setScreen] = useState<string | null>(null);
  const [preview, setPreview] = useState(false);
  const t = d.templates.find((x) => x.id === sel) ?? d.templates[0]!;
  const setT = (patch: Partial<DemoTemplate>) => e.setDraft({ ...d, templates: d.templates.map((x) => (x.id === t.id ? { ...x, ...patch } : x)) });
  const setScreenDef = (id: string, s: DemoScreen) => setT({ screens: { ...t.screens, [id]: s } });
  const capLabel = (id: string) => capabilities.find((c) => c.id === id)?.label ?? id;
  const screenIds = [...new Set([...capabilities.map((c) => c.id), ...Object.keys(t.screens)])];

  return (
    <>
      <SaveBar changed={e.changed} dirty={e.doc.dirty} pending={e.pending} version={e.doc.version} publishedAt={e.doc.publishedAt}
        updatedBy={e.doc.updatedBy} onSave={e.save} onPublish={e.publish} onDiscard={e.discard} publishLabel="פרסום התבניות" />
      <nav className="filters" style={{ marginTop: 12 }} aria-label="תבנית">
        {d.templates.map((x) => (
          <button key={x.id} type="button" className={`fchip${x.id === t.id ? ' is-on' : ''}`} onClick={() => { setSel(x.id); setScreen(null); }}>
            {x.name}{!x.enabled && <b>כבוי</b>}
          </button>
        ))}
      </nav>
      <div className="editor">
        <div className="editor__main">
          <section className="g sect">
            <div className="sf__grid sf__grid--2">
              <label className="field"><span className="field__label">שם התבנית</span><input className="input" value={t.name} onChange={(ev) => setT({ name: ev.target.value })} maxLength={40} /></label>
              <label className="field"><span className="field__label">פתיח (לפני שם העסק)</span><input className="input" value={t.greeting} onChange={(ev) => setT({ greeting: ev.target.value })} maxLength={40} /></label>
            </div>
            <label className="switch"><input type="checkbox" checked={t.enabled} onChange={(ev) => setT({ enabled: ev.target.checked })} /><i aria-hidden />התבנית זמינה ללקוחות</label>
            <div className="field">
              <span className="field__label">צבע מוביל</span>
              <div className="row" role="radiogroup" aria-label="צבע">
                {ACCENTS.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={t.accent === c} aria-label={c} onClick={() => setT({ accent: c })}
                    style={{ width: 36, height: 36, borderRadius: 12, border: 0, background: c, cursor: 'pointer', boxShadow: t.accent === c ? '0 0 0 2px #fff, 0 0 0 4px #101010' : 'inset 0 0 0 1px rgba(0,0,0,.1)' }} />
                ))}
              </div>
            </div>
          </section>

          <section className="g sect">
            <p className="sect__title">מסך הבית של ההדמיה</p>
            {t.kpis.map((k, i) => (
              <div key={i} className="sf__grid sf__grid--2" style={{ gridTemplateColumns: '1.4fr .8fr 1.2fr' }}>
                <input className="input" value={k.label} onChange={(ev) => setT({ kpis: t.kpis.map((x, j) => (j === i ? { ...x, label: ev.target.value } : x)) })} aria-label={`כותרת מדד ${i + 1}`} maxLength={40} />
                <input className="input" value={k.value} onChange={(ev) => setT({ kpis: t.kpis.map((x, j) => (j === i ? { ...x, value: ev.target.value } : x)) })} aria-label={`ערך מדד ${i + 1}`} maxLength={12} />
                <input className="input" value={k.delta} onChange={(ev) => setT({ kpis: t.kpis.map((x, j) => (j === i ? { ...x, delta: ev.target.value } : x)) })} aria-label={`שינוי מדד ${i + 1}`} maxLength={40} />
              </div>
            ))}
            <div className="sf__grid sf__grid--2">
              <label className="field"><span className="field__label">כותרת הגרף</span><input className="input" value={t.chartLabel} onChange={(ev) => setT({ chartLabel: ev.target.value })} maxLength={40} /></label>
              <label className="field"><span className="field__label">ערכי הגרף לשבוע (7 מספרים, ראשון עד שבת)</span>
                <input className="input" dir="ltr" value={t.chart.join(', ')} onChange={(ev) => setT({ chart: ev.target.value.split(',').map((x) => Math.max(0, Number(x.trim()) || 0)).slice(0, 7) })} />
              </label>
            </div>
            <div className="sf__grid sf__grid--2">
              <label className="field"><span className="field__label">פעולה שהלקוח יכול לנסות</span><input className="input" value={t.tryAction.label} onChange={(ev) => setT({ tryAction: { ...t.tryAction, label: ev.target.value } })} maxLength={40} /></label>
              <label className="field"><span className="field__label">באיזה מסך</span>
                <select className="input" value={t.tryAction.capability} onChange={(ev) => setT({ tryAction: { ...t.tryAction, capability: ev.target.value } })}>
                  {Object.keys(t.screens).map((id) => <option key={id} value={id}>{capLabel(id)}</option>)}
                </select>
              </label>
            </div>
            <label className="field"><span className="field__label">השורה שתתווסף (ערכים מופרדים בפסיק)</span>
              <input className="input" value={t.tryAction.rowTemplate.join(', ')} onChange={(ev) => setT({ tryAction: { ...t.tryAction, rowTemplate: ev.target.value.split(',').map((x) => x.trim()) } })} />
            </label>
          </section>

          <section className="g sect">
            <p className="sect__title">מסכים ונתוני דוגמה <small>מסך מוצג רק אם השאלון המליץ על היכולת</small></p>
            {screenIds.map((id) => {
              const s = t.screens[id];
              const open = screen === id;
              return (
                <div key={id} className="qcard">
                  <div className="qcard__head">
                    <button type="button" className="qcard__open" onClick={() => setScreen(open ? null : id)} aria-expanded={open}>
                      <b>{capLabel(id)}</b>
                      <small>{s ? <><span className="tag-mini">{KIND_LABEL[s.kind]}</span><span>{s.title} · {s.rows.length} שורות</span></> : <span className="tag-mini">אין מסך</span>}</small>
                    </button>
                    {!s && <button type="button" className="btn btn--ghost btn--sm" onClick={() => { setScreenDef(id, { title: capLabel(id), kind: 'table', columns: ['שם', 'פרט'], rows: [] }); setScreen(id); }}><Plus size={14} aria-hidden /> מסך</button>}
                  </div>
                  {open && s && <ScreenEditor s={s} onChange={(ns) => setScreenDef(id, ns)} onRemove={() => { const { [id]: _drop, ...rest } = t.screens; void _drop; setT({ screens: rest }); setScreen(null); }} />}
                </div>
              );
            })}
          </section>

          <section className="g sect">
            <p className="sect__title">טקסטים בהדמיה <small>משותף לכל התבניות</small></p>
            {(Object.keys(d.copy) as (keyof Demos['copy'])[]).map((k) => (
              <label key={k} className="field">
                <span className="field__label">{{ badge: 'תווית "נתוני דוגמה"', callTitle: 'כותרת בקשת שיחה', callBody: 'טקסט בקשת שיחה', callButton: 'כפתור בקשת שיחה', doneTitle: 'כותרת אחרי שליחה', doneBody: 'טקסט אחרי שליחה' }[k]}</span>
                <input className="input" value={d.copy[k]} onChange={(ev) => e.setDraft({ ...d, copy: { ...d.copy, [k]: ev.target.value } })} maxLength={240} />
              </label>
            ))}
          </section>
        </div>

        <aside className="editor__aside">
          <section className="g pv">
            <div className="pv__bar"><b style={{ fontSize: 15 }}>תצוגה מקדימה</b><button type="button" className="btn btn--glass btn--sm" onClick={() => setPreview(true)}><Maximize2 size={14} aria-hidden /> מסך מלא</button></div>
            <div className="pv__stage" style={{ padding: 0, height: 420, overflow: 'hidden', borderRadius: 16 }}>
              <div style={{ width: 1200, transform: 'scale(.32)', transformOrigin: 'top right', pointerEvents: 'none' }} aria-hidden>
                <DemoView template={t} businessName="העסק לדוגמה" capabilities={Object.keys(t.screens).slice(0, 4)} capabilityInfo={capabilities} copy={d.copy} internal />
              </div>
            </div>
          </section>
          <Versions versions={e.doc.versions} current={e.doc.version} onRestore={e.restore} pending={e.pending} />
        </aside>
      </div>
      {preview && (
        <div className="adm-sheet" role="dialog" aria-modal="true" aria-label="תצוגה מקדימה של ההדמיה" style={{ alignItems: 'stretch' }}>
          <div style={{ position: 'relative', width: '100%', overflowY: 'auto' }}>
            <button type="button" className="btn btn--lime btn--sm" style={{ position: 'fixed', top: 14, insetInlineStart: 14, zIndex: 40 }} onClick={() => setPreview(false)}><X size={15} aria-hidden /> סגירה</button>
            <DemoView template={t} businessName="העסק לדוגמה" capabilities={Object.keys(t.screens).slice(0, 5)} capabilityInfo={capabilities} copy={d.copy} internal />
          </div>
        </div>
      )}
    </>
  );
}

function ScreenEditor({ s, onChange, onRemove }: { s: DemoScreen; onChange: (s: DemoScreen) => void; onRemove: () => void }) {
  const text = s.rows.map((r) => r.join(' | ')).join('\n');
  return (
    <div className="qcard__body">
      <div className="sf__grid sf__grid--2">
        <label className="field"><span className="field__label">כותרת המסך</span><input className="input" value={s.title} onChange={(ev) => onChange({ ...s, title: ev.target.value })} maxLength={40} /></label>
        <label className="field"><span className="field__label">סוג</span>
          <select className="input" value={s.kind} onChange={(ev) => onChange({ ...s, kind: ev.target.value as ScreenKind })}>
            {(Object.keys(KIND_LABEL) as ScreenKind[]).map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
          </select>
        </label>
      </div>
      {(s.kind === 'table' || s.kind === 'board') && (
        <label className="field"><span className="field__label">{s.kind === 'board' ? 'שלבים (מופרדים בפסיק)' : 'עמודות (מופרדות בפסיק)'}</span>
          <input className="input" value={s.columns.join(', ')} onChange={(ev) => onChange({ ...s, columns: ev.target.value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 8) })} />
        </label>
      )}
      <label className="field"><span className="field__label">נתוני דוגמה · {ROW_HINT[s.kind]}. מפרידים ערכים בקו |</span>
        <textarea className="input input--area" rows={Math.min(10, s.rows.length + 2)} value={text} dir="rtl" style={{ fontFamily: 'var(--f-he)' }}
          onChange={(ev) => onChange({ ...s, rows: ev.target.value.split('\n').filter((l) => l.trim()).map((l) => l.split('|').map((x) => x.trim())).slice(0, 40) })} />
      </label>
      <button type="button" className="btn btn--ghost btn--sm" style={{ justifySelf: 'start', color: 'var(--danger)' }} onClick={onRemove}><Trash2 size={14} aria-hidden /> הסרת המסך מהתבנית</button>
    </div>
  );
}
