'use client';

import { ArrowDown, ArrowUp, ChevronDown, ExternalLink, FlaskConical, GitBranch, Plus, Trash2, X } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Toast, useToast } from '@/app/references/_components/ui';
import { DemoView } from '@/components/site/DemoView';
import { QuizRunner } from '@/components/site/QuizRunner';
import { findTemplate, type Demos } from '@/lib/site/demos';
import { newId, validateQuiz, type Capability, type Quiz, type QuizOption, type QuizQuestion, type QuizResult, type QuizStep } from '@/lib/site/quiz';
import type { SiteDoc } from '@/lib/site/types';
import { SaveBar, useDoc, Versions } from './useDoc';

const TYPE_LABEL: Record<QuizQuestion['type'], string> = { single: 'בחירה אחת', multi: 'כמה תשובות', text: 'טקסט חופשי', business: 'שם העסק' };

function move<T>(list: T[], i: number, d: number) {
  const n = [...list];
  const [x] = n.splice(i, 1);
  n.splice(i + d, 0, x!);
  return n;
}

export function QuizEditor({ initial, demos }: { initial: SiteDoc<Quiz>; demos: Demos | null }) {
  const { toast, show, hide } = useToast();
  const e = useDoc<Quiz>(initial, show, validateQuiz);
  const q = e.draft;
  const set = (patch: Partial<Quiz>) => e.setDraft({ ...q, ...patch });
  const [open, setOpen] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const problems = useMemo(() => validateQuiz(q), [q]);
  const templates = demos?.templates ?? [];
  const allQuestions = q.steps.flatMap((s) => s.questions);

  const setStep = (si: number, step: QuizStep) => set({ steps: q.steps.map((s, i) => (i === si ? step : s)) });
  const setQuestion = (si: number, qi: number, question: QuizQuestion) =>
    setStep(si, { ...q.steps[si]!, questions: q.steps[si]!.questions.map((x, i) => (i === qi ? question : x)) });

  return (
    <>
      <header className="ph">
        <div className="ph__text">
          <h1 className="ph__title">שאלון ההתאמה</h1>
          <p className="ph__sub">השאלות, שאלות ההמשך לפי התחום, ואיזו תשובה ממליצה על איזו יכולת. כל לקוח שומר את גרסת השאלון שהוא מילא.</p>
        </div>
        <div className="ph__actions">
          <button type="button" className="btn btn--lime btn--sm" onClick={() => setTesting(true)}><FlaskConical size={16} aria-hidden /> הרצת בדיקה</button>
          <Link href="/match" target="_blank" className="btn btn--glass btn--sm"><ExternalLink size={15} aria-hidden /> השאלון באתר</Link>
        </div>
      </header>

      <SaveBar changed={e.changed} dirty={e.doc.dirty} pending={e.pending} version={e.doc.version} publishedAt={e.doc.publishedAt}
        updatedBy={e.doc.updatedBy} onSave={e.save} onPublish={e.publish} onDiscard={e.discard} publishLabel="פרסום השאלון" />

      <div className="editor" style={{ marginTop: 12 }}>
        <div className="editor__main qz">
          {problems.length > 0 && (
            <div className="issues" role="alert"><b>לפני פרסום צריך לתקן:</b><ul>{problems.map((p) => <li key={p}>{p}</li>)}</ul></div>
          )}

          <section className="g sect">
            <label className="field"><span className="field__label">כותרת הפתיחה</span><input className="input" value={q.title} onChange={(ev) => set({ title: ev.target.value })} maxLength={120} /></label>
            <label className="field"><span className="field__label">טקסט הפתיחה</span><textarea className="input input--area" rows={2} value={q.intro} onChange={(ev) => set({ intro: ev.target.value })} maxLength={400} /></label>
          </section>

          {q.steps.map((step, si) => (
            <section key={step.id} className="g qstep">
              <div className="qstep__head">
                <span className="qstep__n">{si + 1}</span>
                <input className="input" style={{ fontWeight: 700 }} value={step.title} onChange={(ev) => setStep(si, { ...step, title: ev.target.value })} aria-label={`שם שלב ${si + 1}`} maxLength={60} />
                <button type="button" className="iconbtn iconbtn--sm" onClick={() => set({ steps: move(q.steps, si, -1) })} disabled={si === 0} aria-label="שלב למעלה"><ArrowUp size={16} /></button>
                <button type="button" className="iconbtn iconbtn--sm" onClick={() => set({ steps: move(q.steps, si, 1) })} disabled={si === q.steps.length - 1} aria-label="שלב למטה"><ArrowDown size={16} /></button>
                <button type="button" className="iconbtn iconbtn--sm" onClick={() => set({ steps: q.steps.filter((_, i) => i !== si) })} disabled={q.steps.length === 1} aria-label="מחיקת השלב"><Trash2 size={16} /></button>
              </div>
              {step.questions.map((question, qi) => (
                <QuestionCard key={question.id} question={question} open={open === question.id} onToggle={() => setOpen(open === question.id ? null : question.id)}
                  earlier={allQuestions.slice(0, allQuestions.indexOf(question)).filter((x) => x.type === 'single' || x.type === 'multi')}
                  capabilities={q.capabilities} templates={templates.map((t) => ({ id: t.id, name: t.name }))}
                  onChange={(nq) => setQuestion(si, qi, nq)}
                  onMove={(d) => setStep(si, { ...step, questions: move(step.questions, qi, d) })}
                  canUp={qi > 0} canDown={qi < step.questions.length - 1}
                  onDelete={() => setStep(si, { ...step, questions: step.questions.filter((_, i) => i !== qi) })} />
              ))}
              <button type="button" className="btn btn--glass btn--sm" style={{ justifySelf: 'start' }}
                onClick={() => {
                  const nq: QuizQuestion = { id: newId('q_'), label: '', type: 'single', required: true, options: [{ id: newId('o_'), label: '', adds: [] }, { id: newId('o_'), label: '', adds: [] }], showIf: null };
                  setStep(si, { ...step, questions: [...step.questions, nq] });
                  setOpen(nq.id);
                }}>
                <Plus size={15} aria-hidden /> שאלה בשלב הזה
              </button>
            </section>
          ))}
          <button type="button" className="btn btn--glass" style={{ justifySelf: 'start' }} onClick={() => set({ steps: [...q.steps, { id: newId('s_'), title: 'שלב חדש', questions: [] }] })}>
            <Plus size={16} aria-hidden /> שלב חדש
          </button>

          <Capabilities caps={q.capabilities} onChange={(capabilities) => set({ capabilities })} />

          <section className="g sect">
            <p className="sect__title">מסך התוצאה</p>
            <label className="field"><span className="field__label">כותרת</span><input className="input" value={q.result.title} onChange={(ev) => set({ result: { ...q.result, title: ev.target.value } })} maxLength={120} /></label>
            <label className="field"><span className="field__label">טקסט</span><textarea className="input input--area" rows={2} value={q.result.intro} onChange={(ev) => set({ result: { ...q.result, intro: ev.target.value } })} maxLength={400} /></label>
            <label className="field"><span className="field__label">כותרת ״מה נברר בשיחה״</span><input className="input" value={q.result.discoveryTitle} onChange={(ev) => set({ result: { ...q.result, discoveryTitle: ev.target.value } })} maxLength={80} /></label>
            <label className="field"><span className="field__label">נושאים שתמיד דורשים בירור בשיחה (שורה לכל נושא)</span>
              <textarea className="input input--area" rows={3} value={q.result.alwaysDiscovery.join('\n')} onChange={(ev) => set({ result: { ...q.result, alwaysDiscovery: ev.target.value.split('\n').map((x) => x.trimStart()).slice(0, 10) } })} />
            </label>
            <label className="field"><span className="field__label">טקסט הכפתור להדמיה</span><input className="input" value={q.result.cta} onChange={(ev) => set({ result: { ...q.result, cta: ev.target.value } })} maxLength={40} /></label>
            <label className="field"><span className="field__label">תבנית הדמיה כשאין התאמה לתחום</span>
              <select className="input" value={q.defaultTemplate} onChange={(ev) => set({ defaultTemplate: ev.target.value })}>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </label>
          </section>
        </div>

        <aside className="editor__aside">
          <section className="g sect">
            <p className="sect__title">איך זה עובד</p>
            <ul className="note" style={{ paddingInlineStart: 18, display: 'grid', gap: 6 }}>
              <li>כל תשובה מוסיפה יכולות. היכולות שנבחרו הכי הרבה מופיעות בתוצאה ובהדמיה.</li>
              <li>תשובה לשאלת התחום בוחרת את תבנית ההדמיה.</li>
              <li>שאלת המשך מופיעה רק אם עונים תשובה מסוימת קודם. למשל קליניקה תקבל שאלה על תורים.</li>
              <li>״לברר בשיחה״ עובר לכרטיס הפנייה, כדי שתדע מה לשאול.</li>
            </ul>
          </section>
          <Versions versions={e.doc.versions} current={e.doc.version} onRestore={e.restore} pending={e.pending} />
        </aside>
      </div>

      {testing && <TestRun quiz={q} demos={demos} onClose={() => setTesting(false)} />}
      <Toast toast={toast} onClose={hide} />
    </>
  );
}

function QuestionCard({ question, open, onToggle, earlier, capabilities, templates, onChange, onMove, canUp, canDown, onDelete }: {
  question: QuizQuestion;
  open: boolean;
  onToggle: () => void;
  earlier: QuizQuestion[];
  capabilities: Capability[];
  templates: { id: string; name: string }[];
  onChange: (q: QuizQuestion) => void;
  onMove: (d: number) => void;
  canUp: boolean;
  canDown: boolean;
  onDelete: () => void;
}) {
  const q = question;
  const setOpt = (oi: number, o: QuizOption) => onChange({ ...q, options: q.options.map((x, i) => (i === oi ? o : x)) });
  const parent = earlier.find((x) => x.id === q.showIf?.questionId);
  const hasTemplates = q.options.some((o) => o.template);
  return (
    <div className="qcard">
      <div className="qcard__head">
        <button type="button" className="qcard__open" onClick={onToggle} aria-expanded={open}>
          <b>{q.label || 'שאלה חדשה'}</b>
          <small>
            <span className="tag-mini">{TYPE_LABEL[q.type]}</span>
            {q.required && <span className="tag-mini">חובה</span>}
            {parent && <span className="tag-mini tag-mini--lime"><GitBranch size={10} style={{ marginInlineEnd: 3 }} aria-hidden />רק אם: {q.showIf!.optionIds.map((id) => parent.options.find((o) => o.id === id)?.label).filter(Boolean).join(' / ')}</span>}
          </small>
        </button>
        <button type="button" className="iconbtn iconbtn--sm" onClick={() => onMove(-1)} disabled={!canUp} aria-label="שאלה למעלה"><ArrowUp size={15} /></button>
        <button type="button" className="iconbtn iconbtn--sm" onClick={() => onMove(1)} disabled={!canDown} aria-label="שאלה למטה"><ArrowDown size={15} /></button>
        <button type="button" className="iconbtn iconbtn--sm" onClick={onDelete} aria-label="מחיקת השאלה"><Trash2 size={15} /></button>
        <ChevronDown size={18} aria-hidden style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 200ms' }} />
      </div>
      {open && (
        <div className="qcard__body">
          <label className="field"><span className="field__label">השאלה</span><input className="input" value={q.label} onChange={(ev) => onChange({ ...q, label: ev.target.value })} maxLength={160} data-autofocus /></label>
          <label className="field"><span className="field__label">הסבר קטן מתחת (לא חובה)</span><input className="input" value={q.help ?? ''} onChange={(ev) => onChange({ ...q, help: ev.target.value })} maxLength={160} /></label>
          <div className="sf__grid sf__grid--2">
            <label className="field"><span className="field__label">סוג</span>
              <select className="input" value={q.type} onChange={(ev) => onChange({ ...q, type: ev.target.value as QuizQuestion['type'] })}>
                {(Object.keys(TYPE_LABEL) as QuizQuestion['type'][]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
              </select>
            </label>
            <label className="switch"><input type="checkbox" checked={q.required} onChange={(ev) => onChange({ ...q, required: ev.target.checked })} /><i aria-hidden />שדה חובה</label>
          </div>

          <div className="field">
            <span className="field__label">להציג רק אם…</span>
            <select className="input" value={q.showIf?.questionId ?? ''} onChange={(ev) => onChange({ ...q, showIf: ev.target.value ? { questionId: ev.target.value, optionIds: [] } : null })}>
              <option value="">תמיד להציג</option>
              {earlier.map((x) => <option key={x.id} value={x.id}>{x.label || x.id}</option>)}
            </select>
            {parent && (
              <div className="checks" style={{ marginTop: 6 }}>
                {parent.options.map((o) => (
                  <label key={o.id}>
                    <input type="checkbox" checked={q.showIf!.optionIds.includes(o.id)}
                      onChange={(ev) => onChange({ ...q, showIf: { questionId: parent.id, optionIds: ev.target.checked ? [...q.showIf!.optionIds, o.id] : q.showIf!.optionIds.filter((x) => x !== o.id) } })} />
                    {o.label}
                  </label>
                ))}
              </div>
            )}
          </div>

          {(q.type === 'single' || q.type === 'multi') && (
            <div className="field">
              <span className="field__label">תשובות, ומה כל תשובה ממליצה</span>
              {q.options.map((o, oi) => (
                <div key={o.id} className="qopt">
                  <div className="qopt__row">
                    <input className="input" value={o.label} onChange={(ev) => setOpt(oi, { ...o, label: ev.target.value })} placeholder={`תשובה ${oi + 1}`} maxLength={120} aria-label={`תשובה ${oi + 1}`} />
                    <button type="button" className="iconbtn iconbtn--sm" onClick={() => onChange({ ...q, options: move(q.options, oi, -1) })} disabled={oi === 0} aria-label="תשובה למעלה"><ArrowUp size={15} /></button>
                    <button type="button" className="iconbtn iconbtn--sm" onClick={() => onChange({ ...q, options: q.options.filter((_, i) => i !== oi) })} aria-label="מחיקת התשובה"><X size={15} /></button>
                  </div>
                  <div className="capchips" role="group" aria-label="יכולות שהתשובה מוסיפה">
                    {capabilities.map((c) => {
                      const on = o.adds.includes(c.id);
                      return (
                        <button key={c.id} type="button" className={on ? 'is-on' : ''} aria-pressed={on}
                          onClick={() => setOpt(oi, { ...o, adds: on ? o.adds.filter((x) => x !== c.id) : [...o.adds, c.id] })}>{c.label}</button>
                      );
                    })}
                  </div>
                  <div className="sf__grid sf__grid--2">
                    <input className="input" value={o.discovery ?? ''} onChange={(ev) => setOpt(oi, { ...o, discovery: ev.target.value || undefined })} placeholder="לברר בשיחה (לא חובה)" maxLength={160} aria-label="לברר בשיחה" />
                    {(hasTemplates || q.id === 'industry') && (
                      <select className="input" value={o.template ?? ''} onChange={(ev) => setOpt(oi, { ...o, template: ev.target.value || undefined })} aria-label="תבנית הדמיה">
                        <option value="">בלי תבנית הדמיה</option>
                        {templates.map((t) => <option key={t.id} value={t.id}>הדמיה: {t.name}</option>)}
                      </select>
                    )}
                  </div>
                </div>
              ))}
              <button type="button" className="btn btn--ghost btn--sm" style={{ justifySelf: 'start' }} onClick={() => onChange({ ...q, options: [...q.options, { id: newId('o_'), label: '', adds: [] }] })}>
                <Plus size={15} aria-hidden /> תשובה
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function Capabilities({ caps, onChange }: { caps: Capability[]; onChange: (c: Capability[]) => void }) {
  return (
    <section className="g sect">
      <p className="sect__title">יכולות שהשאלון ממליץ עליהן <small>מופיעות בתוצאה, בהדמיה ובכרטיס הפנייה</small></p>
      <div className="sf-list">
        {caps.map((c, i) => (
          <div key={c.id} className="sf-list__item">
            <div className="qopt__row">
              <input className="input" style={{ fontWeight: 700 }} value={c.label} onChange={(ev) => onChange(caps.map((x, j) => (j === i ? { ...x, label: ev.target.value } : x)))} maxLength={60} aria-label="שם היכולת" />
              <span className="tag-mini" dir="ltr">{c.id}</span>
              <button type="button" className="iconbtn iconbtn--sm" onClick={() => onChange(caps.filter((_, j) => j !== i))} aria-label={`מחיקת ${c.label}`}><Trash2 size={15} /></button>
            </div>
            <input className="input" value={c.description} onChange={(ev) => onChange(caps.map((x, j) => (j === i ? { ...x, description: ev.target.value } : x)))} maxLength={200} aria-label="תיאור היכולת" />
          </div>
        ))}
      </div>
      <button type="button" className="btn btn--ghost btn--sm" style={{ justifySelf: 'start' }} onClick={() => onChange([...caps, { id: newId('cap_'), label: 'יכולת חדשה', description: '' }])}>
        <Plus size={15} aria-hidden /> יכולת
      </button>
      <p className="note">יכולת חדשה צריכה גם מסך בתבניות ההדמיה כדי להופיע בהדמיה.</p>
    </section>
  );
}

function TestRun({ quiz, demos, onClose }: { quiz: Quiz; demos: Demos | null; onClose: () => void }) {
  const [result, setResult] = useState<QuizResult | null>(null);
  const [demo, setDemo] = useState(false);
  const tpl = result && demos ? findTemplate(demos, result.template) : null;
  return (
    <div className="adm-sheet" role="dialog" aria-modal="true" aria-label="הרצת בדיקה של השאלון" style={{ alignItems: 'stretch' }}>
      <div style={{ position: 'relative', width: '100%', overflowY: 'auto', background: 'var(--mist)' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 30, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'rgba(16,16,16,.92)', color: '#fff' }}>
          <b>בדיקה של הטיוטה · לא נשמר כלום</b>
          <button type="button" className="btn btn--lime btn--sm" onClick={onClose}>סגירה</button>
        </div>
        {demo && tpl && result ? (
          <DemoView template={tpl} businessName={result.business || 'העסק לדוגמה'} capabilities={result.capabilities} capabilityInfo={quiz.capabilities} copy={demos!.copy} internal />
        ) : (
          <div className="pub" style={{ minHeight: 'auto' }}>
            <QuizRunner quiz={quiz} testMode onSubmit={async () => ({ ok: true })} onResultAction={(r) => { setResult(r); setDemo(true); }} />
          </div>
        )}
      </div>
    </div>
  );
}
