'use client';

import { Check, ChevronRight, Copy, KeyRound } from 'lucide-react';
import Link from 'next/link';
import { useState, useSyncExternalStore, useTransition } from 'react';
import type { TokenInfo } from '@/lib/types';
import { PinPanel } from '@/components/PinPanel';
import { createToken, listTokens, revokeToken } from '../actions';

/** "rimov1:" + base64url(JSON {u, t}) — pasted once into the iPhone app. */
function connectionCode(origin: string, token: string) {
  const json = JSON.stringify({ u: origin, t: token });
  return `rimov1:${btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

function CopyField({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="copyfield">
      <code dir="ltr" className="copyfield__value">{value}</code>
      <button
        type="button"
        className="iconbtn"
        aria-label={`העתק ${label}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            /* clipboard blocked: the value stays selectable */
          }
        }}
      >
        {copied ? <Check size={16} strokeWidth={2} aria-hidden /> : <Copy size={16} strokeWidth={1.6} aria-hidden />}
      </button>
    </div>
  );
}

export function SettingsView({
  origin,
  email,
  initialTokens,
  initialError,
  signOutAction,
  pin,
}: {
  origin: string;
  email: string;
  initialTokens: TokenInfo[];
  initialError: string | null;
  signOutAction: () => Promise<void>;
  pin: { enabled: boolean; createdAt: string | null; available: boolean };
}) {
  const [tokens, setTokens] = useState(initialTokens);
  const [fresh, setFresh] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [pending, start] = useTransition();
  const ingestUrl = `${origin}/api/ingest`;
  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(origin);
  // Only inside the iPhone app (its user agent ends with RIMOVApp/x). Server render: false.
  const inApp = useSyncExternalStore(() => () => {}, () => navigator.userAgent.includes('RIMOVApp'), () => false);
  const secure = origin.startsWith('https://');

  const refresh = async () => {
    const r = await listTokens();
    if (r.ok) setTokens(r.data);
  };

  return (
    <div className="app app--narrow">
      <header className="app__head">
        <div className="app__bar">
          <Link href="/references" className="back"><ChevronRight size={20} strokeWidth={1.5} aria-hidden /> <span>רפרנסים</span></Link>
        </div>
        <h1 className="app__title">הגדרות</h1>
      </header>

      <main className="app__main stack">
        <PinPanel initial={pin} />

        <section className="panel">
          <h2 className="panel__title">טוקן לשמירה מהאייפון</h2>
          <p className="muted">משמש את אפליקציית RIMOV לאייפון ואת הקיצור ״שמור ל־RIMOV״. הטוקן מאפשר רק להוסיף קישור לממתינים: הוא לא יכול לקרוא, לשייך או למחוק.</p>

          {fresh && (
            <div className="fresh" role="status">
              <p><b>העתק עכשיו.</b> הקוד מוצג פעם אחת בלבד ולא נשמר אצלנו בגלוי.</p>
              <p className="label">קוד חיבור לאפליקציית האייפון</p>
              <CopyField value={connectionCode(origin, fresh)} label="קוד חיבור" />
              {isLocalhost && (
                <p className="form__error">הכתובת כאן היא localhost, והאייפון לא יגיע אליה. פתח את ההגדרות מכתובת הרשת של המחשב או מכתובת הפריסה, וצור טוקן משם.</p>
              )}
              <p className="label">לקיצור ״שמור ל־RIMOV״ (ערך Authorization)</p>
              <CopyField value={`Bearer ${fresh}`} label="ערך Authorization" />
            </div>
          )}

          <button
            type="button"
            className="btn btn--primary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                setError(null);
                const r = await createToken('Apple Shortcuts');
                if (!r.ok) return setError(r.error);
                setFresh(r.data.token);
                await refresh();
              })
            }
          >
            <KeyRound size={17} strokeWidth={1.6} aria-hidden /> {pending ? 'יוצר…' : tokens.some((t) => !t.revokedAt) ? 'צור טוקן חדש' : 'צור טוקן'}
          </button>
          {error && <p className="form__error" role="alert">{error}</p>}

          {tokens.length > 0 && (
            <ul className="tokens">
              {tokens.map((t) => (
                <li key={t.id} className={`token${t.revokedAt ? ' is-revoked' : ''}`}>
                  <div>
                    <p className="token__name">{t.label} <bdi dir="ltr" className="url">…{t.hint}</bdi></p>
                    <p className="muted small">
                      נוצר {new Date(t.createdAt).toLocaleDateString('he-IL')}
                      {t.lastUsedAt ? ` · שימוש אחרון ${new Date(t.lastUsedAt).toLocaleString('he-IL')}` : ' · עוד לא נעשה שימוש'}
                      {t.revokedAt ? ' · בוטל' : ''}
                    </p>
                  </div>
                  {!t.revokedAt && (
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm btn--danger-text"
                      onClick={() =>
                        start(async () => {
                          const r = await revokeToken(t.id);
                          if (!r.ok) return setError(r.error);
                          await refresh();
                        })
                      }
                    >
                      בטל טוקן
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2 className="panel__title">אפליקציית RIMOV לאייפון</h2>
          <p className="muted">עם האפליקציה, RIMOV מופיע בשורת האפליקציות בתפריט השיתוף של אינסטגרם. בוחרים בו, והקישור נשמר לממתינים בלי לפתוח שום דבר.</p>
          <ol className="steps">
            <li>התקן את האפליקציה מ־Xcode (ההוראות ב־<bdi dir="ltr">ios/README.md</bdi>).</li>
            <li>צור טוקן למעלה והעתק את <b>קוד החיבור</b>.</li>
            <li>פתח את RIMOV באייפון והדבק את הקוד. בפעם הראשונה ששומרים מאינסטגרם, התוסף יבקש את הקוד פעם אחת נוספת.</li>
            <li>באינסטגרם: שיתוף ← גלול את שורת האפליקציות ← <b>עוד</b> ← הפעל את <b>RIMOV</b> והזז אותו לראש הרשימה.</li>
          </ol>
          {inApp && <a className="btn btn--line btn--sm" href="rimov-app://setup">חיבור האפליקציה</a>}
        </section>

        <section className="panel">
          <h2 className="panel__title">בניית הקיצור באייפון</h2>
          {!secure && <p className="form__error">הכתובת הנוכחית אינה HTTPS. הקיצור יעבוד רק מול כתובת הפריסה המאובטחת.</p>}
          <p className="label">כתובת הקליטה</p>
          <CopyField value={ingestUrl} label="כתובת הקליטה" />
          <ol className="steps">
            <li>פתח את אפליקציית <b>קיצורים</b> (Shortcuts) ← <b>+</b> ← תן שם: <b>שמור ל־RIMOV</b>.</li>
            <li>לחץ על ⓘ (פרטים) ← הפעל <b>הצג בגיליון השיתוף</b> (Show in Share Sheet). בקלט בחר רק <b>כתובות URL</b> ו<b>טקסט</b>. ב״אם אין קלט״ בחר <b>קבל לוח</b> (Get Clipboard).</li>
            <li>הוסף פעולה <b>קבל תוכן של כתובת URL</b> (Get Contents of URL). בכתובת הדבק את כתובת הקליטה למעלה.</li>
            <li>פתח ״הצג עוד״: שיטה <b>POST</b>. בכותרות הוסף: מפתח <bdi dir="ltr">Authorization</bdi>, ערך <bdi dir="ltr">Bearer</bdi> ואחריו הטוקן.</li>
            <li>בגוף הבקשה בחר <b>JSON</b> ← הוסף שדה טקסט בשם <bdi dir="ltr">input</bdi> ובערך בחר את המשתנה <b>קלט הקיצור</b> (Shortcut Input).</li>
            <li>הוסף פעולה <b>קבל ערך מילון</b> (Get Dictionary Value): מפתח <bdi dir="ltr">message</bdi>.</li>
            <li>הוסף פעולה <b>הצג התראה</b> (Show Notification) עם ״ערך מילון״. זהו, אין צורך לפתוח את RIMOV אחרי כל שמירה.</li>
          </ol>
          <p className="muted small">התשובות האפשריות: נשמר לממתינים · כבר קיים ב־RIMOV · הקישור לא נתמך · השמירה נכשלה.</p>
        </section>

        <section className="panel">
          <h2 className="panel__title">שמירה מאינסטגרם</h2>
          <ol className="steps">
            <li>ב־Reel או בפוסט לחץ על <b>שיתוף</b> (סמל המטוס).</li>
            <li>אם מופיעה רק רשימת השיתוף של אינסטגרם, גלול את שורת האפשרויות התחתונה ובחר <b>שיתוף ל…</b> / <b>עוד</b> כדי לפתוח את גיליון השיתוף של iOS.</li>
            <li>בחר <b>שמור ל־RIMOV</b>. תופיע התראה ״נשמר לממתינים״.</li>
          </ol>
          <p className="muted small">גיבוי: <b>העתק קישור</b> באינסטגרם ← פתח את RIMOV ← <b>הוסף קישור</b>. אפשר גם להריץ את הקיצור מהווידג׳ט אחרי העתקה, הוא יקרא את הלוח.</p>
        </section>

        <section className="panel">
          <h2 className="panel__title">הוספה למסך הבית</h2>
          <ul className="steps steps--plain">
            <li><b>אייפון (Safari):</b> פתח את <bdi dir="ltr" className="url">{origin.replace(/^https?:\/\//, '')}</bdi> ← שיתוף ← <b>הוסף למסך הבית</b>. הקיצור נפתח בדף הכניסה של RIMOV.</li>
            <li><b>קיצור ישיר לרפרנסים:</b> אותה פעולה מתוך <bdi dir="ltr" className="url">/references</bdi>.</li>
            <li><b>מחשב (Chrome / Edge):</b> סמל ההתקנה בשורת הכתובת, או תפריט ← <b>התקן את RIMOV</b>. ב־Safari ל־Mac: קובץ ← <b>הוסף ל־Dock</b>.</li>
          </ul>
        </section>

        <section className="panel panel--row">
          <p className="muted small">מחובר כ־<bdi dir="ltr">{email}</bdi></p>
          <form action={signOutAction}><button className="btn btn--ghost btn--sm">התנתק</button></form>
        </section>
      </main>
    </div>
  );
}

