'use client';

import { ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useState, useTransition } from 'react';
import { Toast, useToast } from '@/app/references/_components/ui';
import { AUDIT_LABEL, ROLE_LABEL, type SiteRole, type TeamData } from '@/lib/site/types';
import { removeMember, setMember } from '../actions';
import { dateTime } from './format';

const ROLE_HELP: Record<SiteRole, string> = {
  admin: 'הכול: הגדרות, פרסום, משתמשים וחיבורים',
  editor: 'עמודים, פרויקטים, שירותים, מדיה, שאלון ותבניות הדמיה',
  sales: 'פניות, הדמיות ומעקב',
};

export function TeamView({ initial, meId }: { initial: TeamData; meId: string }) {
  const [team, setTeam] = useState(initial);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<SiteRole>('sales');
  const [pending, run] = useTransition();
  const { toast, show, hide } = useToast();
  const act = (p: Promise<{ ok: true; data: TeamData } | { ok: false; error: string; code?: string }>, msg: string) =>
    run(async () => {
      const r = await p;
      if (!r.ok) return show({ text: r.code === 'not_found' ? 'אין משתמש RIMOV עם המייל הזה. קודם צריך לפתוח לו התחברות' : r.code === 'invalid' ? 'אי אפשר: חייב להישאר מנהל אחד לפחות' : r.error, tone: 'error' }, 5000);
      setTeam(r.data);
      show({ text: msg }, 2200);
    });

  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <h1 className="ph__title">צוות והרשאות</h1>
          <p className="ph__sub">מי נכנס לניהול האתר ומה כל אחד יכול לעשות. כל פעולה חשובה נרשמת ביומן למטה.</p>
        </div>
      </header>
      <div className="editor">
        <div className="editor__main">
          <section className="g tbl">
            {team.members.map((m) => (
              <div key={m.id} className="trow">
                <span className="adm__avatar" aria-hidden>{(m.name || m.email).charAt(0).toUpperCase()}</span>
                <div className="trow__body">
                  <span className="trow__title">{m.name || m.email}{m.id === meId ? ' (את/ה)' : ''}</span>
                  <span className="trow__meta">{m.name ? m.email : ROLE_HELP[m.role]}</span>
                </div>
                <select className="input" style={{ width: 'auto' }} value={m.role} aria-label={`הרשאה של ${m.email}`} disabled={pending}
                  onChange={(e) => act(setMember(m.email, e.target.value), 'ההרשאה עודכנה')}>
                  {(Object.keys(ROLE_LABEL) as SiteRole[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                </select>
                {m.id !== meId && (
                  <button type="button" className="iconbtn iconbtn--sm" aria-label={`הסרת ${m.email}`} disabled={pending} onClick={() => act(removeMember(m.id), 'הוסר מהצוות')}><Trash2 size={16} /></button>
                )}
              </div>
            ))}
          </section>
          <section className="g sect">
            <p className="sect__title"><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><UserPlus size={17} aria-hidden /> הוספה לצוות</span></p>
            <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); act(setMember(email, role), 'נוסף לצוות'); setEmail(''); }}>
              <label className="field" style={{ flex: '1 1 220px' }}><span className="field__label">מייל</span><input className="input" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
              <label className="field"><span className="field__label">הרשאה</span>
                <select className="input" value={role} onChange={(e) => setRole(e.target.value as SiteRole)}>{(Object.keys(ROLE_LABEL) as SiteRole[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select>
              </label>
              <button className="btn btn--primary" disabled={pending || !email}>הוספה</button>
            </form>
            <p className="note">אפשר להוסיף רק מי שכבר יש לו התחברות ל־RIMOV. {ROLE_LABEL[role]}: {ROLE_HELP[role]}.</p>
          </section>
        </div>
        <aside className="editor__aside">
          <section className="g sect">
            <p className="sect__title"><span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><ShieldCheck size={17} aria-hidden /> יומן פעולות</span><small>200 אחרונות</small></p>
            {team.audit.length === 0 ? <p className="note">עוד אין פעולות.</p> : (
              <ul className="audit">
                {team.audit.map((a) => (
                  <li key={a.id}>
                    <time>{dateTime(a.at)}</time>
                    <span><b>{a.by ? a.by.split('@')[0] : 'מערכת'}</b> {AUDIT_LABEL[a.action] ?? a.action}{a.target ? ` · ${a.target.replace(/^(project|service|testimonial|post):[0-9a-f-]+$/, (m) => m.split(':')[0]!)}` : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
      <Toast toast={toast} onClose={hide} />
    </>
  );
}
