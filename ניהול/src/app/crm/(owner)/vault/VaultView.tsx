'use client';

import { Copy, Eye, KeyRound, Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { relDay } from '@/lib/crm/format';
import {
  vaultArchiveAction, vaultLockAction, vaultPutAction, vaultRecoverAction, vaultResetAction, vaultRevealAction, vaultSetupAction, vaultUnlockAction,
} from '../../actions';
import { Alert, Button, Dialog, Field, Input, PasswordInput, Select, Textarea, useAction, useToast } from '../../_components/ui';

type Status = { enabled: boolean; unlocked: boolean; expiresAt: string | null; hasRecovery: boolean; recentFailures: number;
  availability: { ok: true } | { ok: false; reason: 'no_server_key' | 'no_argon2' } };
type Item = { id: string; title: string; username: string; url: string; clientId: string | null; siteId: string | null; updatedAt: string };
type Secret = { title: string; username: string; url: string; password: string; notes: string };

export function VaultView({ status, items, clients }: { status: Status; items: Item[]; clients: { id: string; name: string }[] }) {
  const router = useRouter();
  const { run, pending } = useAction();
  const toast = useToast();
  const [shown, setShown] = useState<Record<string, Secret>>({});
  const [edit, setEdit] = useState<Item | 'new' | null>(null);
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);

  // Plaintext lives only in memory; it is dropped and the vault locked when the app goes to the background.
  const lockNow = useCallback(() => { setShown({}); void vaultLockAction().then(() => router.refresh()); }, [router]);
  useEffect(() => {
    if (!status.unlocked) return;
    const onHide = () => { if (document.visibilityState === 'hidden') lockNow(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', lockNow);
    const idle = setTimeout(() => { setShown({}); router.refresh(); }, 3 * 60 * 1000 + 2000);
    return () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('pagehide', lockNow); clearTimeout(idle); };
  }, [status.unlocked, lockNow, router]);

  const head = (
    <div className="page-head"><div className="page-head__text"><h1>כספת</h1><p className="muted">גישות של לקוחות. מוצפן, רק לך, כל צפייה נרשמת.</p></div>
      {status.unlocked ? <div className="page-head__end"><Button variant="line" onClick={lockNow}><Lock aria-hidden />נעילה</Button><Button variant="primary" onClick={() => setEdit('new')}><Plus aria-hidden />גישה חדשה</Button></div> : null}</div>
  );

  if (recoveryKey) {
    return (<>{head}<div className="vault-lock card card--pad stack">
      <h2 className="h3"><ShieldCheck size={18} aria-hidden /> מפתח שחזור</h2>
      <p className="small">שמור את המפתח מחוץ למערכת (מנהל סיסמאות או דף מודפס במקום בטוח). הוא מוצג פעם אחת בלבד. בלי סיסמת הכספת ובלי המפתח אין דרך לשחזר את הגישות.</p>
      <p className="recovery">{recoveryKey}</p>
      <Button variant="line" onClick={() => { void navigator.clipboard?.writeText(recoveryKey); toast('המפתח הועתק'); }}><Copy aria-hidden />העתקה</Button>
      <Button variant="primary" onClick={() => { setRecoveryKey(null); router.refresh(); }}>שמרתי את המפתח</Button>
    </div></>);
  }

  if (!status.availability.ok) {
    return (<>{head}<div className="vault-lock"><Alert kind="warn">{status.availability.reason === 'no_argon2'
      ? 'הכספת דורשת Node.js 24.7 ומעלה (Argon2id). בפריסה ב־Vercel צריך לבחור Node 24.x בהגדרות הפרויקט.'
      : 'חסר מפתח שרת לכספת (CRM_VAULT_SERVER_KEY, 32 בתים ב־base64) בהגדרות הסביבה. עד שיוגדר, הכספת לא זמינה ואין שדה חלופי לסיסמאות בשום מקום אחר במערכת.'}</Alert></div></>);
  }

  if (!status.enabled) return <>{head}<Setup onDone={(k) => k ? setRecoveryKey(k) : router.refresh()} /></>;
  if (!status.unlocked) return <>{head}<Unlock failures={status.recentFailures} hasRecovery={status.hasRecovery} onRecovered={(k) => setRecoveryKey(k)} /></>;

  const reveal = async (id: string, action: 'reveal' | 'copy') => {
    const r = await run(() => vaultRevealAction(id, action), { refresh: false });
    if (!r.ok) { if (r.error.includes('ננעלה')) router.refresh(); return; }
    if (action === 'copy') {
      try { await navigator.clipboard.writeText(r.data.password); toast('הסיסמה הועתקה. נקה את הלוח כשסיימת'); } catch { toast('ההעתקה נחסמה בדפדפן', 'err'); }
    } else setShown((s) => ({ ...s, [id]: r.data }));
  };

  return (
    <>
      {head}
      <p className="small muted" style={{ marginBottom: 12 }}>ננעלת אחרי 3 דקות בלי פעילות, 15 דקות לכל היותר, וגם כשעוברים לאפליקציה אחרת. אין חיפוש, אין הצגה בפורטל.</p>
      <section className="card">
        {items.length ? <div className="list">{items.map((it) => (
          <div key={it.id} className="li" style={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <span className="tl__icon" aria-hidden><KeyRound /></span>
            <span className="li__main">
              <span className="li__title">{it.title}</span>
              <span className="li__sub">{it.username ? <bdi dir="ltr">{it.username}</bdi> : 'בלי שם משתמש'}{it.url ? <> · <bdi dir="ltr">{it.url}</bdi></> : null}
                {it.clientId ? ` · ${clients.find((c) => c.id === it.clientId)?.name ?? ''}` : ''} · עודכן {relDay(it.updatedAt)}</span>
              {shown[it.id] ? <span className="stack" style={{ gap: 6, marginTop: 8 }}><span className="secret">{shown[it.id]!.password || '(ריק)'}</span>
                {shown[it.id]!.notes ? <span className="small tl__note">{shown[it.id]!.notes}</span> : null}</span> : null}
            </span>
            <span className="row">
              <Button size="sm" variant="line" disabled={pending} onClick={() => (shown[it.id] ? setShown((s) => { const n = { ...s }; delete n[it.id]; return n; }) : reveal(it.id, 'reveal'))}>
                <Eye aria-hidden />{shown[it.id] ? 'הסתרה' : 'גילוי'}</Button>
              <Button size="sm" variant="line" disabled={pending} onClick={() => reveal(it.id, 'copy')}><Copy aria-hidden />העתקה</Button>
              <Button size="sm" variant="ghost" onClick={async () => { const r = await run(() => vaultRevealAction(it.id, 'reveal'), { refresh: false }); if (r.ok) setEdit({ ...it, ...{ _s: r.data } } as Item); }}>עריכה</Button>
              <Button size="sm" variant="ghost" icon disabled={pending} aria-label={`העברה לארכיון: ${it.title}`} onClick={() => { if (confirm(`להעביר את ״${it.title}״ לארכיון?`)) void run(() => vaultArchiveAction(it.id), { ok: 'הועבר לארכיון' }); }}><Trash2 aria-hidden /></Button>
            </span>
          </div>))}</div>
          : <div className="empty empty--center"><b>הכספת ריקה</b><p>הוסף גישה לאחסון, רשם דומיין, וורדפרס וכו׳.</p><Button variant="primary" onClick={() => setEdit('new')}><Plus aria-hidden />גישה חדשה</Button></div>}
      </section>
      {edit ? <ItemDialog item={edit === 'new' ? null : edit} clients={clients} onClose={() => setEdit(null)} /> : null}
    </>
  );
}

function Setup({ onDone }: { onDone: (recoveryKey: string | null) => void }) {
  const { run, pending, error } = useAction();
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [recovery, setRecovery] = useState(true);
  return (
    <form className="vault-lock auth__card stack" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => vaultSetupAction(pw, confirm, recovery), { ok: 'הכספת הופעלה', refresh: false }); if (r.ok) onDone(r.data.recoveryKey); }}>
      <h2 className="h3"><Lock size={18} aria-hidden /> הפעלת הכספת</h2>
      <p className="small muted">סיסמת כספת נפרדת מסיסמת הכניסה. לפני ההפעלה המערכת מריצה בדיקה עצמית של ההצפנה; אם היא נכשלת, הכספת לא נפתחת.</p>
      <Field label="סיסמת כספת" hint="לפחות 14 תווים. משפט שקל לך לזכור עובד טוב.">{(a) => <PasswordInput {...a} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" minLength={14} required />}</Field>
      <Field label="אימות סיסמה">{(a) => <PasswordInput {...a} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />}</Field>
      <label className="cc"><input type="checkbox" checked={recovery} onChange={(e) => setRecovery(e.target.checked)} />ליצור מפתח שחזור (מומלץ)</label>
      {error ? <p className="cf__err" role="alert">{error}</p> : null}
      <Button variant="primary" type="submit" busy={pending} disabled={pw.length < 14 || pw !== confirm} block>הפעלת הכספת</Button>
    </form>
  );
}

function Unlock({ failures, hasRecovery, onRecovered }: { failures: number; hasRecovery: boolean; onRecovered: (k: string) => void }) {
  const { run, pending, error } = useAction();
  const [pw, setPw] = useState('');
  const [mode, setMode] = useState<'unlock' | 'recover' | 'reset'>('unlock');
  const [rk, setRk] = useState('');
  const [npw, setNpw] = useState('');
  const [confirmText, setConfirmText] = useState('');
  return (
    <div className="vault-lock auth__card stack auth__swap" key={mode}>
      {mode === 'unlock' ? (
        <form className="stack" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => vaultUnlockAction(pw), { ok: 'הכספת נפתחה' }); if (r.ok) setPw(''); }}>
          <h2 className="h3"><Lock size={18} aria-hidden /> הכספת נעולה</h2>
          {failures >= 3 ? <Alert kind="warn">{failures} ניסיונות שגויים ברבע השעה האחרונה. אחרי 5 הפתיחה ננעלת ל־15 דקות.</Alert> : null}
          <Field label="סיסמת כספת">{(a) => <PasswordInput {...a} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required autoFocus />}</Field>
          {error ? <p className="cf__err" role="alert">{error}</p> : null}
          <Button variant="primary" type="submit" busy={pending} disabled={!pw} block>פתיחת כספת</Button>
          <div className="auth__links">{hasRecovery ? <button type="button" className="link small" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={() => setMode('recover')}>שכחתי · שחזור עם מפתח</button> : null}
            <button type="button" className="link small" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={() => setMode('reset')}>אין סיסמה ואין מפתח</button></div>
        </form>
      ) : mode === 'recover' ? (
        <form className="stack" onSubmit={async (e) => { e.preventDefault(); const r = await run(() => vaultRecoverAction(rk, npw), { refresh: false }); if (r.ok) onRecovered(r.data.recoveryKey); }}>
          <h2 className="h3">שחזור עם מפתח</h2>
          <Field label="מפתח שחזור">{(a) => <Input {...a} value={rk} onChange={(e) => setRk(e.target.value)} dir="ltr" autoComplete="off" spellCheck={false} />}</Field>
          <Field label="סיסמת כספת חדשה" hint="לפחות 14 תווים. יונפק גם מפתח שחזור חדש.">{(a) => <PasswordInput {...a} value={npw} onChange={(e) => setNpw(e.target.value)} autoComplete="new-password" />}</Field>
          {error ? <p className="cf__err" role="alert">{error}</p> : null}
          <Button variant="primary" type="submit" busy={pending} disabled={!rk || npw.length < 14} block>שחזור</Button>
          <button type="button" className="link small" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={() => setMode('unlock')}>חזרה</button>
        </form>
      ) : (
        <form className="stack" onSubmit={async (e) => { e.preventDefault(); await run(() => vaultResetAction(confirmText), { ok: 'הכספת אופסה' }); }}>
          <h2 className="h3">איפוס כספת</h2>
          <Alert kind="err">בלי סיסמה ובלי מפתח שחזור אין דרך לפענח את הגישות הקיימות — כך ההצפנה בנויה. איפוס יוצר כספת ריקה, ואחריו צריך להחליף את הסיסמאות מול הספקים.</Alert>
          <Field label="הקלד ״איפוס כספת״">{(a) => <Input {...a} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />}</Field>
          {error ? <p className="cf__err" role="alert">{error}</p> : null}
          <Button variant="danger" type="submit" busy={pending} disabled={confirmText !== 'איפוס כספת'} block>איפוס</Button>
          <button type="button" className="link small" style={{ background: 'none', border: 0, cursor: 'pointer' }} onClick={() => setMode('unlock')}>חזרה</button>
        </form>
      )}
    </div>
  );
}

function ItemDialog({ item, clients, onClose }: { item: (Item & { _s?: Secret }) | null; clients: { id: string; name: string }[]; onClose: () => void }) {
  const { run, pending, error } = useAction();
  const [s, setS] = useState<Secret>(item?._s ?? { title: '', username: '', url: '', password: '', notes: '' });
  const [client, setClient] = useState(item?.clientId ?? '');
  const up = (k: keyof Secret) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setS((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Dialog open onClose={() => { setS({ title: '', username: '', url: '', password: '', notes: '' }); onClose(); }} title={item ? 'עריכת גישה' : 'גישה חדשה'}
      footer={<><Button variant="primary" busy={pending} disabled={!s.title.trim()} onClick={async () => { const r = await run(() => vaultPutAction(item?.id ?? null, s, client || null, null), { ok: 'נשמר מוצפן' }); if (r.ok) onClose(); }}>שמירה</Button>
        <Button variant="ghost" onClick={onClose}>ביטול</Button></>}>
      <div className="cform">
        <Field label="שם">{(a) => <Input {...a} value={s.title} onChange={up('title')} maxLength={120} placeholder="אחסון · Vercel" autoComplete="off" />}</Field>
        <div className="cgrid">
          <Field label="שם משתמש" optional>{(a) => <Input {...a} value={s.username} onChange={up('username')} dir="ltr" autoComplete="off" />}</Field>
          <Field label="כתובת כניסה" optional>{(a) => <Input {...a} value={s.url} onChange={up('url')} dir="ltr" autoComplete="off" />}</Field>
        </div>
        <Field label="סיסמה">{(a) => <PasswordInput {...a} value={s.password} onChange={up('password')} autoComplete="new-password" />}</Field>
        <Field label="לקוח" optional>{(a) => <Select {...a} value={client} onChange={(e) => setClient(e.target.value)}><option value="">ללא</option>{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>}</Field>
        <Field label="הערות" optional>{(a) => <Textarea {...a} value={s.notes} onChange={up('notes')} rows={2} maxLength={2000} />}</Field>
        <p className="small faint">שם, משתמש, כתובת, סיסמה והערות נשמרים כולם מוצפנים.</p>
        {error ? <p className="cf__err" role="alert">{error}</p> : null}
      </div>
    </Dialog>
  );
}
