'use client';

import { ChevronRight, FileJson } from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { parseInstagramExport, parseLinkList, type ExportParseResult } from '@/lib/instagram-export';
import { importLinks } from '../actions';

const STATUS_MSG: Record<Exclude<ExportParseResult['status'], 'ok'>, string> = {
  invalid_json: 'הקובץ אינו JSON. בייצוא מאינסטגרם בחר בפורמט JSON ולא HTML.',
  unrecognized: 'מבנה הקובץ לא מוכר. בחר liked_posts.json או saved_posts.json מתוך הייצוא, או הדבק רשימת קישורים.',
  no_links: 'בקובץ אין כתובות של פוסטים או Reels. אפשר להדביק רשימת קישורים במקום.',
};

/** The export file is parsed here in the browser. Only the links are sent to the server. */
export function ImportView() {
  const [parsed, setParsed] = useState<(ExportParseResult & { from: string }) | null>(null);
  const [text, setText] = useState('');
  const [result, setResult] = useState<{ added: number; existing: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const onFile = async (file: File | undefined) => {
    setResult(null);
    setError(null);
    if (!file) return;
    if (file.size > 25 * 1024 * 1024) return setError('הקובץ גדול מדי (מעל 25MB). בחר את קובץ הלייקים בלבד.');
    const content = await file.text();
    setParsed({ ...parseInstagramExport(content), from: file.name });
  };

  const run = () =>
    start(async () => {
      if (!parsed?.valid.length) return;
      setError(null);
      const r = await importLinks(parsed.valid);
      if (!r.ok) return setError(`${r.error}. שום דבר לא סומן כמיובא, אפשר לנסות שוב.`);
      setResult(r.data);
    });

  return (
    <div className="app app--narrow">
      <header className="app__head">
        <div className="app__bar">
          <Link href="/references" className="back"><ChevronRight size={20} strokeWidth={1.5} aria-hidden /> <span>רפרנסים</span></Link>
        </div>
        <h1 className="app__title">ייבוא מאינסטגרם</h1>
      </header>
      <main className="app__main stack">
        <section className="panel">
          <h2 className="panel__title">קובץ מייצוא המידע של אינסטגרם</h2>
          <ol className="steps">
            <li>באינסטגרם: הגדרות ← מרכז החשבונות ← המידע שלך ← הורדת המידע שלך.</li>
            <li>בחר ״חלק מהמידע״ ← ״לייקים״ (ואם תרצה ״שמורים״), פורמט <b>JSON</b>.</li>
            <li>כשהקובץ מוכן, פתח את ה־ZIP ובחר את <bdi dir="ltr">liked_posts.json</bdi>.</li>
          </ol>
          <label className="filepick">
            <FileJson size={20} strokeWidth={1.4} aria-hidden />
            <span>{parsed?.from ?? 'בחר קובץ JSON'}</span>
            <input type="file" accept="application/json,.json" onChange={(e) => void onFile(e.target.files?.[0])} />
          </label>
          <p className="form__hint">הקובץ נקרא במכשיר בלבד. רק הקישורים נשלחים ל־RIMOV.</p>
        </section>

        <section className="panel">
          <h2 className="panel__title">או הדבק רשימת קישורים</h2>
          <textarea className="input input--area" dir="ltr" rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder="קישור אחד בכל שורה" aria-label="רשימת קישורים" />
          <button type="button" className="btn btn--line" disabled={!text.trim()} onClick={() => { setResult(null); setParsed({ ...parseLinkList(text), from: 'רשימה מודבקת' }); }}>
            בדוק רשימה
          </button>
        </section>

        {parsed && (
          <section className="panel panel--result" aria-live="polite">
            {parsed.status !== 'ok' ? (
              <p className="form__error" role="alert">{STATUS_MSG[parsed.status]}</p>
            ) : (
              <>
                <p className="label">{parsed.sections.join(' · ')}</p>
                <dl className="tally">
                  <div><dt>קישורים תקפים</dt><dd>{parsed.valid.length}</dd></div>
                  <div><dt>שגויים או לא נתמכים</dt><dd>{parsed.invalidCount}</dd></div>
                  {parsed.duplicateCount > 0 && <div><dt>כפולים בקובץ</dt><dd>{parsed.duplicateCount}</dd></div>}
                </dl>
                {result ? (
                  <div className="result">
                    <p className="state__title">הייבוא הסתיים</p>
                    <p>נוספו <b>{result.added}</b> לממתינים · <b>{result.existing}</b> כבר היו קיימים ונשארו כמו שהם.</p>
                    <Link className="btn btn--primary" href="/references">לממתינים</Link>
                  </div>
                ) : (
                  <button type="button" className="btn btn--primary" onClick={run} disabled={pending}>
                    {pending ? 'מייבא…' : `ייבא ${parsed.valid.length} קישורים`}
                  </button>
                )}
              </>
            )}
            {error && <p className="form__error" role="alert">{error}</p>}
          </section>
        )}

        <p className="muted small">לייק חדש באינסטגרם לא מגיע לכאן אוטומטית. כדי לשמור בזמן אמת, שתף את הפוסט ל״שמור ל־RIMOV״ או הדבק את הקישור.</p>
      </main>
    </div>
  );
}
