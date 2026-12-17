'use client';

import { ArrowRight, Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { BASE_PATH } from '@/config/base-path';
import { AgreementDocument } from '@/components/agreements/AgreementDocument';
import { PdfActions } from '@/components/agreements/PdfActions';
import { SignaturePad } from '@/components/agreements/SignaturePad';
import { TopBar } from '@/components/agreements/TopBar';
import type { AgreementContent } from '@/lib/agreements/content';
import { fmtDate } from '@/lib/agreements/format';
import type { AgreementStatus, BadgeKind, SignatureMap } from '@/lib/agreements/types';

type Step = 'details' | 'preview' | 'sign' | 'done';
interface Props {
  token: string;
  agreement: { publicId: string; version: number; contentHash: string; status: AgreementStatus; content: AgreementContent };
  signatures: SignatureMap;
  kind: BadgeKind;
  pdfName: string;
  expiresAt: string;
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STEPS: { key: Step; label: string }[] = [
  { key: 'details', label: 'פרטים' },
  { key: 'preview', label: 'קריאה' },
  { key: 'sign', label: 'חתימה' },
];

export function SignFlow({ token, agreement, signatures, kind, pdfName, expiresAt }: Props) {
  const router = useRouter();
  const alreadySigned = !!signatures.client;
  const [step, setStep] = useState<Step>(alreadySigned ? 'done' : 'details');
  const [form, setForm] = useState({ fullName: '', company: '', contactEmail: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [agreed, setAgreed] = useState(false);
  const [signature, setSignature] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{ text: string; code?: string } | null>(null);
  const inflight = useRef(false);
  const top = useRef<HTMLDivElement>(null);
  const uid = useId();
  const complete = agreement.status === 'completed';
  const base = `${BASE_PATH}/agreement/sign/${token}`;

  const go = (s: Step) => {
    setStep(s);
    setProblem(null);
    requestAnimationFrame(() => {
      top.current?.scrollIntoView({ block: 'start' });
      top.current?.focus({ preventScroll: true });
    });
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (form.fullName.trim().length < 2) e.fullName = 'צריך למלא שם מלא';
    if (!form.company.trim()) e.company = 'צריך למלא שם עסק או חברה';
    if (!EMAIL.test(form.contactEmail.trim())) e.contactEmail = 'כתובת המייל לא תקינה';
    setErrors(e);
    if (Object.keys(e).length) {
      const first = Object.keys(e)[0]!;
      document.getElementById(`${uid}-${first}`)?.focus();
    }
    return Object.keys(e).length === 0;
  };

  const submit = async () => {
    if (inflight.current || !signature) return;
    inflight.current = true;
    setBusy(true);
    setProblem(null);
    try {
      const res = await fetch(`${base}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, signature, contentHash: agreement.contentHash }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; code?: string } | null;
      if (res.ok && data?.ok) {
        router.refresh();
        go('done');
        return;
      }
      setProblem({ text: data?.error ?? 'השליחה נכשלה. נסה שוב', code: data?.code });
    } catch {
      setProblem({ text: 'אין חיבור לשרת. בדוק את הרשת ונסה שוב' });
    } finally {
      inflight.current = false;
      setBusy(false);
    }
  };

  const draft = { fullName: form.fullName.trim(), company: form.company.trim() };
  const stepIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <>
      <TopBar kind={kind} pdf={<PdfActions variant="bar" url={`${base}/pdf`} fileName={pdfName} enabled={complete} />} />
      <div className="agmain" ref={top} tabIndex={-1}>
        {step !== 'done' ? (
          <ol className="agsteps" aria-label="שלבי החתימה">
            {STEPS.map((s, i) => (
              <li key={s.key} aria-current={i === stepIndex ? 'step' : undefined} data-state={i < stepIndex ? 'done' : i === stepIndex ? 'now' : 'next'}>
                <span className="agsteps__n">{i < stepIndex ? <Check size={14} aria-hidden /> : i + 1}</span>{s.label}
              </li>
            ))}
          </ol>
        ) : null}

        {step === 'details' ? (
          <section className="agcard" aria-labelledby={`${uid}-h`}>
            <p className="agcard__eyebrow">{agreement.content.docTitle} · {agreement.publicId}</p>
            <h1 id={`${uid}-h`} className="agcard__title">הפרטים שלכם לחתימה</h1>
            <p className="agcard__lead">הפרטים יופיעו בהסכם החתום. בשלב הבא תוכלו לקרוא את ההסכם המלא לפני שחותמים.</p>
            <form noValidate onSubmit={(e) => { e.preventDefault(); if (validate()) go('preview'); }} className="agf">
              <Field id={`${uid}-fullName`} label="שם מלא" error={errors.fullName}>
                <input id={`${uid}-fullName`} name="fullName" className="agf__input" value={form.fullName} autoComplete="name" required maxLength={120}
                  aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? `${uid}-fullName-e` : undefined}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
              </Field>
              <Field id={`${uid}-company`} label="שם העסק או החברה" error={errors.company}>
                <input id={`${uid}-company`} name="company" className="agf__input" value={form.company} autoComplete="organization" required maxLength={120}
                  aria-invalid={!!errors.company} aria-describedby={errors.company ? `${uid}-company-e` : undefined}
                  onChange={(e) => setForm({ ...form, company: e.target.value })} />
              </Field>
              <Field id={`${uid}-contactEmail`} label="אימייל ליצירת קשר" error={errors.contactEmail} help="לשימוש בהקשר ההסכם בלבד">
                <input id={`${uid}-contactEmail`} name="contactEmail" type="email" inputMode="email" dir="ltr" className="agf__input agf__input--ltr" value={form.contactEmail} autoComplete="email" required maxLength={200}
                  aria-invalid={!!errors.contactEmail} aria-describedby={[errors.contactEmail ? `${uid}-contactEmail-e` : '', `${uid}-contactEmail-h`].filter(Boolean).join(' ')}
                  onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
              </Field>
              <button type="submit" className="agb agb--solid agb--block">המשך לתצוגה מקדימה</button>
            </form>
            <p className="agf__help agcard__exp">הקישור בתוקף עד {fmtDate(expiresAt)}</p>
          </section>
        ) : null}

        {step === 'preview' ? (
          <>
            <AgreementDocument {...agreement} signatures={signatures} draftClient={draft} />
            <section className="agcard agcard--sticky" aria-label="אישור קריאה">
              <label className="agcheck">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} data-testid="agree" />
                <span>קראתי את ההסכם במלואו ואני מסכים/ה לתנאיו</span>
              </label>
              <div className="agcard__actions">
                <button type="button" className="agb agb--solid" disabled={!agreed} onClick={() => go('sign')}>המשך לחתימה</button>
                <button type="button" className="aglink" onClick={() => go('details')}><ArrowRight size={16} aria-hidden /> עריכת פרטים</button>
              </div>
            </section>
          </>
        ) : null}

        {step === 'sign' ? (
          <section className="agcard" aria-labelledby={`${uid}-sh`}>
            <p className="agcard__eyebrow">{draft.fullName} · {draft.company}</p>
            <h1 id={`${uid}-sh`} className="agcard__title">החתימה שלכם</h1>
            <p className="agcard__lead">חתמו בתוך המסגרת. החתימה תישמר יחד עם הפרטים, התאריך והשעה.</p>
            <SignaturePad typedName={draft.fullName} onChange={setSignature} disabled={busy} />
            {problem ? (
              <div className="agalert" role="alert">
                <p>{problem.text}</p>
                {problem.code === 'content_changed' ? <button type="button" className="agb agb--ghost agb--sm" onClick={() => window.location.reload()}>רענון הדף</button> : null}
              </div>
            ) : null}
            <div className="agcard__actions">
              <button type="button" className="agb agb--solid agb--block" disabled={!signature || busy} aria-busy={busy} onClick={submit} data-testid="submit-sign">
                {busy ? 'שולח…' : 'חתימה ושליחה'}
              </button>
              <button type="button" className="aglink" onClick={() => go('preview')} disabled={busy}><ArrowRight size={16} aria-hidden /> חזרה להסכם</button>
            </div>
          </section>
        ) : null}

        {step === 'done' ? (
          <>
            <section className="agcard agcard--done" aria-labelledby={`${uid}-dh`}>
              <span className="agdone__mark" aria-hidden><Check size={22} /></span>
              <h1 id={`${uid}-dh`} className="agcard__title" data-testid="done-title">החתימה נקלטה</h1>
              {complete ? (
                <>
                  <p className="agcard__lead">שני הצדדים חתמו. זה ההעתק הסופי, אותו קובץ אצל שני הצדדים.</p>
                  <PdfActions variant="panel" url={`${base}/pdf`} fileName={pdfName} enabled />
                </>
              ) : (
                <p className="agcard__lead" data-testid="waiting-provider">ממתין לחתימת ספק השירות. ההעתק הסופי יהיה זמין כאן בקישור הזה אחרי שינאי יחתום.</p>
              )}
              <p className="agf__help">הקישור בתוקף עד {fmtDate(expiresAt)}</p>
            </section>
            <AgreementDocument {...agreement} signatures={signatures} />
          </>
        ) : null}
      </div>
    </>
  );
}

function Field({ id, label, error, help, children }: { id: string; label: string; error?: string; help?: string; children: React.ReactNode }) {
  return (
    <div className="agf__field">
      <label htmlFor={id} className="agf__label">{label}</label>
      {children}
      {help ? <p id={`${id}-h`} className="agf__help">{help}</p> : null}
      {error ? <p id={`${id}-e`} className="agf__error" role="alert">{error}</p> : null}
    </div>
  );
}
