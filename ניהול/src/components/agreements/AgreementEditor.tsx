'use client';

import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { BASE_PATH } from '@/config/base-path';
import type { AgreementContent } from '@/lib/agreements/content';
import { hasBlanks } from '@/lib/agreements/templates';
import type { AgreementTemplate, CrmPick } from '@/server/agreements/data';
import { CopyLink } from './CopyLink';

interface Props {
  mode: 'create' | 'edit';
  id?: string;
  initial: AgreementContent;
  inviteEmail: string;
  expiresInDays: number;
  hasSignatures?: boolean;
  version?: number;
  publicId?: string;
  templates?: AgreementTemplate[];
  picks?: CrmPick[];
  clientId?: string | null;
  projectId?: string | null;
  hasSavedSignature?: boolean;
}

export function AgreementEditor({ mode, id, initial, inviteEmail, expiresInDays, hasSignatures, version, publicId, templates = [], picks = [], clientId = null, projectId = null, hasSavedSignature = false }: Props) {
  const router = useRouter();
  const uid = useId();
  const [c, setC] = useState<AgreementContent>(() => structuredClone(initial));
  const [email, setEmail] = useState(inviteEmail);
  const [days, setDays] = useState(expiresInDays);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ id: string; link: string; publicId: string; version: number; providerSigned: boolean } | null>(null);
  const [tplId, setTplId] = useState(templates[0]?.id ?? '');
  const [client, setClient] = useState(clientId ?? '');
  const [project, setProject] = useState(projectId ?? '');
  const [note, setNote] = useState('');
  const projectsOf = picks.find((p) => p.id === client)?.projects ?? [];

  const pickTemplate = (tid: string) => {
    setTplId(tid);
    const t = templates.find((x) => x.id === tid);
    if (t) setC(withClient(structuredClone(t.content as AgreementContent), picks.find((p) => p.id === client)?.name));
  };
  const pickClient = (cid: string) => {
    setClient(cid);
    setProject('');
    const name = picks.find((p) => p.id === cid)?.name;
    if (name) setC((prev) => withClient(structuredClone(prev), name));
  };
  const saveAsTemplate = async () => {
    const name = window.prompt('שם התבנית', c.docTitle);
    if (!name?.trim()) return;
    setNote('');
    const res = await fetch(`${BASE_PATH}/api/admin/agreements/templates`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name.trim(), content: c }),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    setNote(res.ok && data?.ok ? 'התבנית נשמרה ותופיע ברשימת התבניות בהסכם חדש' : data?.error ?? 'שמירת התבנית נכשלה');
  };

  const edit = (fn: (d: AgreementContent) => void) => setC((prev) => { const d = structuredClone(prev); fn(d); return d; });

  // sections that arrived with something to fill in stay open from the start
  const [todo] = useState(() => { const b = (v: unknown) => mode === 'create' && JSON.stringify(v).includes('[להשלים'); return { parties: b(initial.parties), body: b(initial.body), services: b(initial.services) }; });
  const blanks = hasBlanks(c);
  const left = (JSON.stringify(c).match(/\[להשלים/g) ?? []).length;
  const save = async () => {
    if (blanks) { setError('נשארו מקומות שמסומנים [להשלים]. ממלאים אותם ואז יוצרים את ההסכם.'); return; }
    setBusy(true);
    setError('');
    try {
      const res = await fetch(mode === 'create' ? `${BASE_PATH}/api/admin/agreements` : `${BASE_PATH}/api/admin/agreements/${id}`, {
        method: mode === 'create' ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: c, inviteEmail: email, expiresInDays: days, clientId: client || null, projectId: project || null }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; id?: string; link?: string; versionCreated?: boolean; publicId?: string; version?: number; providerSigned?: boolean } | null;
      if (!res.ok || !data?.ok) {
        setError(data?.error ?? 'השמירה נכשלה');
        return;
      }
      if (data.link && data.id) setResult({ id: data.id, link: data.link, publicId: data.publicId ?? '', version: data.version ?? 1, providerSigned: !!data.providerSigned });
      else router.push(`/crm/agreements/${data.id ?? id}`);
      router.refresh();
    } catch {
      setError('אין חיבור לשרת');
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <section className="agcard agcard--done" aria-labelledby={`${uid}-r`}>
        <h1 id={`${uid}-r`} className="agcard__title">{mode === 'create' ? 'ההסכם נוצר' : `נוצרה גרסה ${result.version}`} · <span dir="ltr">{result.publicId}</span></h1>
        {result.providerSigned ? <p className="agalert agalert--ok">ההסכם כבר חתום בחתימה השמורה שלך. נשאר רק שהלקוח יחתום.</p> : null}
        <p className="agcard__lead">זה הקישור האישי ללקוח. הוא מוצג <b>פעם אחת בלבד</b>, כי במסד נשמר רק סיכום חד־כיווני שלו. אם יאבד, אפשר ליצור קישור חדש מעמוד ההסכם (הישן יבוטל).</p>
        {mode === 'edit' ? <p className="agalert agalert--warn">הנוסח השתנה אחרי חתימה, ולכן נפתחה גרסה חדשה. הקישור הקודם לא פעיל וכולם צריכים לחתום מחדש.</p> : null}
        <CopyLink link={result.link} />
        <div className="agcard__actions"><Link className="agb agb--solid" href={`/crm/agreements/${result.id}`}>לעמוד ההסכם</Link></div>
      </section>
    );
  }

  return (
    <div className="aged">
      <header className="aghead">
        <div className="aghead__top"><Link className="aglink" href={mode === 'edit' ? `/crm/agreements/${id}` : '/crm/agreements'}><ArrowRight size={16} aria-hidden /> חזרה</Link></div>
        <h1 className="agcard__title">{mode === 'create' ? 'הסכם חדש' : <>עריכת הסכם <span dir="ltr">{publicId}</span> · גרסה {version}</>}</h1>
      </header>

      {hasSignatures ? (
        <p className="agalert agalert--warn" role="note">כבר יש חתימה על הנוסח הנוכחי. שינוי בנוסח ייצור <b>גרסה חדשה</b>, יבטל את הקישור הקודם וידרוש חתימה מחדש מכולם. הגרסה הישנה נשמרת בהיסטוריה לקריאה בלבד.</p>
      ) : null}

      {mode === 'create' ? (
        <fieldset className="aged__group">
          <legend>סוג ההסכם והלקוח</legend>
          <div className="aged__grid">
            {templates.length ? (
              <F label="תבנית">
                <select className="agf__input" value={tplId} onChange={(e) => pickTemplate(e.target.value)} data-testid="template-select">
                  {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </F>
            ) : null}
            <F label="לקוח ב־CRM">
              <select className="agf__input" value={client} onChange={(e) => pickClient(e.target.value)} data-testid="crm-client">
                <option value="">ללא קישור</option>
                {picks.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </F>
            <F label="פרויקט">
              <select className="agf__input" value={project} onChange={(e) => setProject(e.target.value)} disabled={!client} data-testid="crm-project">
                <option value="">ללא פרויקט</option>
                {projectsOf.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </F>
          </div>
          <p className="agf__help">{hasSavedSignature ? 'ההסכם ייחתם אוטומטית בחתימה השמורה שלך.' : <>אין חתימה שמורה. <Link className="aglink" href="/crm/agreements/settings">שמור חתימה</Link> וכל הסכם חדש ייחתם בה אוטומטית.</>}</p>
        </fieldset>
      ) : null}

      <fieldset className="aged__group">
        <legend>שליחה</legend>
        <div className="aged__grid">
          <F label="אימייל של הלקוח (להזמנה)"><input className="agf__input agf__input--ltr" type="email" dir="ltr" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required data-testid="invite-email" /></F>
          <F label="תוקף הקישור (ימים)"><input className="agf__input" type="number" min={1} max={90} value={days} onChange={(e) => setDays(Number(e.target.value))} /></F>
        </div>
      </fieldset>

      <Group title="כותרת">
        <F label="כותרת ההסכם"><T v={c.docTitle} on={(v) => edit((d) => { d.docTitle = v; })} /></F>
        <F label="כותרת משנה"><T v={c.subtitle} on={(v) => edit((d) => { d.subtitle = v; })} /></F>
      </Group>

      <Group title="פרטי ההתקשרות" todo={todo.parties}>
        <F label="כותרת הקטע"><T v={c.parties.heading} on={(v) => edit((d) => { d.parties.heading = v; })} /></F>
        {c.parties.rows.map((r, i) => (
          <div className="aged__rowedit" key={i}>
            <F label="שדה"><T v={r.label} on={(v) => edit((d) => { d.parties.rows[i]!.label = v; })} /></F>
            <F label="ערך"><T v={r.value} on={(v) => edit((d) => { d.parties.rows[i]!.value = v; })} /></F>
            <Del onClick={() => edit((d) => { d.parties.rows.splice(i, 1); })} label="מחיקת שורה" />
          </div>
        ))}
        <Add onClick={() => edit((d) => { d.parties.rows.push({ label: '', value: '' }); })} label="הוספת שורה" />
      </Group>

      <Group title="סעיפים" todo={todo.body}>
        <F label="כותרת הקטע"><T v={c.body.heading} on={(v) => edit((d) => { d.body.heading = v; })} /></F>
        {c.body.items.map((t, i) => (
          <div className="aged__rowedit aged__rowedit--wide" key={i}>
            <F label={`סעיף ${i + 1}`}><A v={t} on={(v) => edit((d) => { d.body.items[i] = v; })} rows={4} /></F>
            <Del onClick={() => edit((d) => { d.body.items.splice(i, 1); })} label={`מחיקת סעיף ${i + 1}`} />
          </div>
        ))}
        <Add onClick={() => edit((d) => { d.body.items.push(''); })} label="הוספת סעיף" />
      </Group>

      <Group title="חתימות">
        <F label="כותרת"><T v={c.signatures.heading} on={(v) => edit((d) => { d.signatures.heading = v; })} /></F>
        <F label="שורת פתיחה"><T v={c.signatures.intro} on={(v) => edit((d) => { d.signatures.intro = v; })} /></F>
        <div className="aged__grid">
          <F label="תווית חתימת הלקוח"><T v={c.signatures.clientLabel} on={(v) => edit((d) => { d.signatures.clientLabel = v; })} /></F>
          <F label="תווית חתימת הספק"><T v={c.signatures.providerLabel} on={(v) => edit((d) => { d.signatures.providerLabel = v; })} /></F>
          <F label="תפקיד הלקוח"><T v={c.signers.client.roleLabel} on={(v) => edit((d) => { d.signers.client.roleLabel = v; })} /></F>
          <F label="תפקיד הספק"><T v={c.signers.provider.roleLabel} on={(v) => edit((d) => { d.signers.provider.roleLabel = v; })} /></F>
          <F label="שם החותם מטעם הספק"><T v={c.signers.provider.name} on={(v) => edit((d) => { d.signers.provider.name = v; })} /></F>
          <F label="חברת הספק"><T v={c.signers.provider.company} on={(v) => edit((d) => { d.signers.provider.company = v; })} /></F>
        </div>
      </Group>

      <Group title="שירותים ותמחור (הטבלה האחרונה במסמך)" todo={todo.services}>
        <F label="כותרת הקטע"><T v={c.services.heading} on={(v) => edit((d) => { d.services.heading = v; })} /></F>
        <div className="aged__grid aged__grid--3">
          {c.services.columns.map((col, i) => (
            <F key={i} label={`כותרת עמודה ${i + 1}`}><T v={col} on={(v) => edit((d) => { d.services.columns[i as 0 | 1 | 2] = v; })} /></F>
          ))}
        </div>
        {c.services.rows.map((r, i) => (
          <div className="aged__rowedit aged__rowedit--svc" key={i}>
            <F label="שירות"><T v={r.service} on={(v) => edit((d) => { d.services.rows[i]!.service = v; })} /></F>
            <F label="מה כלול"><A v={r.included} on={(v) => edit((d) => { d.services.rows[i]!.included = v; })} rows={3} /></F>
            <F label="מחיר"><T v={r.price} on={(v) => edit((d) => { d.services.rows[i]!.price = v; })} /></F>
            <Del onClick={() => edit((d) => { d.services.rows.splice(i, 1); })} label="מחיקת שירות" />
          </div>
        ))}
        <Add onClick={() => edit((d) => { d.services.rows.push({ service: '', included: '', price: '' }); })} label="הוספת שירות" />
        <div className="aged__grid">
          <F label="שורת סיכום"><T v={c.services.total.label} on={(v) => edit((d) => { d.services.total.label = v; })} /></F>
          <F label="סכום כולל"><T v={c.services.total.price} on={(v) => edit((d) => { d.services.total.price = v; })} /></F>
        </div>
      </Group>

      <Group title="כותרת תחתונה (בכל עמוד ב־PDF)">
        <div className="aged__grid">
          <F label="צד ימין"><T v={c.footer.left} on={(v) => edit((d) => { d.footer.left = v; })} /></F>
          <F label="צד שמאל"><T v={c.footer.right} on={(v) => edit((d) => { d.footer.right = v; })} /></F>
        </div>
      </Group>

      {error ? <p className="agalert" role="alert">{error}</p> : null}
      {note ? <p className="agalert agalert--ok" role="status">{note}</p> : null}
      <div className="aged__save">
        {blanks ? <p className="aged__left">{left === 1 ? 'נשאר מקום אחד להשלים' : `נשארו ${left} מקומות להשלים`}</p> : null}
        <button type="button" className="agb agb--ghost" onClick={saveAsTemplate} disabled={busy}>שמירת הנוסח כתבנית</button>
        <button type="button" className="agb agb--solid aged__go" onClick={save} disabled={busy} data-testid="save-agreement">
          {busy ? 'שומר…' : mode === 'create' ? 'יצירת הסכם וקישור ללקוח' : hasSignatures ? 'שמירה כגרסה חדשה' : 'שמירת שינויים'}
        </button>
      </div>
    </div>
  );
}

function Group({ title, todo, children }: { title: string; todo?: boolean; children: React.ReactNode }) {
  return (
    <details className="aged__group aged__group--fold" open={todo || undefined}>
      <summary>{title}{todo ? <span className="aged__todo">להשלים</span> : null}</summary>
      <div className="aged__body">{children}</div>
    </details>
  );
}
function F({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="agf__field"><span className="agf__label">{label}</span>{children}</label>;
}
function T({ v, on }: { v: string; on: (v: string) => void }) {
  return <input className="agf__input" value={v} onChange={(e) => on(e.target.value)} />;
}
function A({ v, on, rows }: { v: string; on: (v: string) => void; rows: number }) {
  return <textarea className="agf__input agf__area" rows={rows} value={v} onChange={(e) => on(e.target.value)} />;
}
function Del({ onClick, label }: { onClick: () => void; label: string }) {
  return <button type="button" className="agb agb--ghost agb--icon" onClick={onClick} aria-label={label} title={label}><Trash2 size={16} aria-hidden /></button>;
}
function Add({ onClick, label }: { onClick: () => void; label: string }) {
  return <button type="button" className="agb agb--ghost agb--sm" onClick={onClick}><Plus size={16} aria-hidden /> {label}</button>;
}

/** Puts the chosen CRM client's name into the "client" row of the parties block (matched by its label). */
function withClient(c: AgreementContent, name?: string): AgreementContent {
  if (!name) return c;
  const row = c.parties.rows.find((r) => r.label.trim() === 'הלקוח');
  if (row) row.value = name;
  return c;
}
