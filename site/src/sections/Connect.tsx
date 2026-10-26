import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Calendar, Check } from "../components/Icons";
import { gsap, MQ, prefersReducedMotion } from "../lib/motion";
import "./Connect.css";

// Demo data only. Nothing here is sent anywhere.
const LEAD = {
  name: "מיכל לוי",
  contact: "050-0000000",
  type: "אתר + מערכת",
  msg: "רוצה אתר שהפניות ממנו נכנסות ישר ליומן.",
};

const STEPS = [
  "אתר עסקי עם טופס",
  "פנייה בדויה נשלחת",
  "המסך מתהפך",
  "הפנייה ברשימת הלידים",
  "כרטיס הפנייה נפתח",
  "סטטוס ופגישה ביומן",
];

const FIELDS: { key: keyof typeof LEAD; label: string }[] = [
  { key: "name", label: "שם" },
  { key: "contact", label: "טלפון" },
  { key: "type", label: "סוג הפרויקט" },
  { key: "msg", label: "כמה מילים" },
];

const TOTAL_CHARS = FIELDS.reduce((n, f) => n + LEAD[f.key].length, 0);

export function Connect() {
  const root = useRef<HTMLElement>(null);
  const [step, setStep] = useState(0);
  const [typed, setTyped] = useState(0);
  const [auto, setAuto] = useState(true);
  const started = useRef(false);

  const go = useCallback((s: number, byUser = true) => {
    if (byUser) setAuto(false);
    const next = Math.max(0, Math.min(STEPS.length - 1, s));
    setStep(next);
    if (next >= 1) setTyped(TOTAL_CHARS);
    if (next === 0) setTyped(0);
  }, []);

  // autoplay steps 1–4 once the stage is in view; any click hands control to the visitor
  useEffect(() => {
    const el = root.current?.querySelector(".cx__stage");
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !started.current && !prefersReducedMotion()) {
          started.current = true;
          setStep(1);
        }
      },
      { threshold: 0.45 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // typing the demo enquiry, then advancing
  useEffect(() => {
    if (step !== 1 || typed >= TOTAL_CHARS) return;
    const id = window.setTimeout(() => setTyped((t) => t + 1), 38);
    return () => window.clearTimeout(id);
  }, [step, typed]);

  useEffect(() => {
    if (!auto) return;
    let delay = 0;
    if (step === 1 && typed >= TOTAL_CHARS) delay = 1100;
    if (step === 2) delay = 1500;
    if (!delay) return;
    const id = window.setTimeout(() => setStep((s) => s + 1), delay);
    return () => window.clearTimeout(id);
  }, [auto, step, typed]);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        gsap.from(".cx__h2 .cut > span", {
          yPercent: 105,
          stagger: 0.08,
          duration: 1,
          ease: "expo.out",
          scrollTrigger: { trigger: ".cx__head", start: "top 80%" },
        });
        // the stage tilts up from the page as it arrives
        gsap.fromTo(
          ".cx__tilt",
          // the laptop flies up out of the page, turning from lying flat to facing you
          { rotateX: 62, rotateZ: -12, rotateY: 10, yPercent: 40, scale: 0.72 },
          {
            rotateX: 0,
            rotateZ: 0,
            rotateY: 0,
            yPercent: 0,
            scale: 1,
            ease: "power2.out",
            scrollTrigger: { trigger: ".cx__stage", start: "top bottom", end: "top 25%", scrub: 0.8 },
          },
        );
      });
    }, root);
    return () => ctx.revert();
  }, []);

  // visible characters per field
  const shown = FIELDS.map((f, i) => {
    const before = FIELDS.slice(0, i).reduce((n, g) => n + LEAD[g.key].length, 0);
    const v = LEAD[f.key];
    return v.slice(0, Math.max(0, Math.min(v.length, typed - before)));
  });
  const filled = typed >= TOTAL_CHARS;
  const flipped = step >= 2;

  return (
    <section className="cx" id="connect" ref={root} aria-labelledby="cx-title">
      <div className="cx__head wrap">
        <p className="eyebrow">
          <span className="num">04</span> אתר + מערכת
        </p>
        <h2 id="cx-title" className="cx__h2">
          <span className="cut">
            <span>מהפנייה הראשונה,</span>
          </span>
          <span className="cut">
            <span>
              <em>הכול מתחבר.</em>
            </span>
          </span>
        </h2>
        <p className="cx__lede">
          אפשר לבנות אתר ומערכת יחד, או להתחיל במה שהעסק צריך עכשיו. כל שירות זמין גם בפני עצמו.
        </p>
      </div>

      <div className="cx__stage wrap">
        <ol className="cx__steps" aria-label="שלבי ההדגמה">
          {STEPS.map((label, i) => (
            <li key={label}>
              <button
                type="button"
                className={`cx__step ${i === step ? "is-on" : ""} ${i < step ? "is-done" : ""}`}
                aria-current={i === step ? "step" : undefined}
                onClick={() => go(i)}
              >
                <span className="latin">{String(i + 1).padStart(2, "0")}</span>
                {label}
              </button>
            </li>
          ))}
        </ol>

        <div className="cx__viewer">
          <p className="cx__badge">
            <span className="dot" /> הדגמה · כל הנתונים בדויים ולא נשלחים לשום מקום
          </p>

          <div className="cx__tilt">
          <div className="cx__laptop">
          <div className="cx__card-wrap" data-flip={flipped}>
            <div className={`cx__card ${flipped ? "is-flipped" : ""}`}>
              {/* front: a business website with a contact form */}
              <div className="cx__face cx__front" aria-hidden={flipped}>
                <div className="cx__chrome">
                  <i />
                  <i />
                  <i />
                  <span className="ltr">yourbusiness.co.il/contact</span>
                </div>
                <div className="cx-site">
                  <div className="cx-site__intro">
                    <b>נשמח לשמוע על העסק.</b>
                    <span>השאירו פרטים ונחזור אליכם.</span>
                  </div>
                  <div className="cx-site__form">
                    {FIELDS.map((f, i) => (
                      <div className={`cx-site__field ${f.key === "msg" ? "is-wide" : ""}`} key={f.key}>
                        <span className="lbl">{f.label}</span>
                        <span className={`val ${shown[i].length && shown[i].length < LEAD[f.key].length ? "is-typing" : ""}`}>
                          {shown[i]}
                        </span>
                      </div>
                    ))}
                    <span className={`cx-site__send ${filled ? "is-ready" : ""} ${step >= 2 ? "is-sent" : ""}`}>
                      {step >= 2 ? (
                        <>
                          <Check /> נשלח
                        </>
                      ) : (
                        "שליחת פנייה"
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* back: the CRM receiving the same enquiry */}
              <div className="cx__face cx__back" aria-hidden={!flipped}>
                <div className="cx-crm">
                  <nav className="cx-crm__side" aria-hidden="true">
                    <b>CRM</b>
                    <span className="is-on">לידים</span>
                    <span>לקוחות</span>
                    <span>יומן</span>
                    <span>משימות</span>
                  </nav>
                  <div className="cx-crm__main">
                    <div className="cx-crm__bar">
                      <b>לידים</b>
                      <span>השבוע</span>
                    </div>
                    <ul className="cx-crm__list">
                      <li className={`cx-crm__row is-new ${step >= 3 ? "is-in" : ""} ${step >= 4 ? "is-open" : ""}`}>
                        <button
                          type="button"
                          tabIndex={flipped ? 0 : -1}
                          onClick={() => go(4)}
                          aria-label={`פתיחת הפנייה של ${LEAD.name} (הדגמה)`}
                        >
                          <span className="av">מ</span>
                          <span className="nm">{LEAD.name}</span>
                          <span className="src">טופס באתר</span>
                          <span className={`pill ${step >= 5 ? "is-meet" : ""}`}>{step >= 5 ? "פגישה נקבעה" : "חדש"}</span>
                        </button>
                      </li>
                      <li className="cx-crm__row">
                        <span className="av">ד</span>
                        <span className="nm">דנה (דוגמה)</span>
                        <span className="src">וואטסאפ</span>
                        <span className="pill is-muted">בטיפול</span>
                      </li>
                      <li className="cx-crm__row">
                        <span className="av">א</span>
                        <span className="nm">אורי (דוגמה)</span>
                        <span className="src">טלפון</span>
                        <span className="pill is-muted">הצעת מחיר</span>
                      </li>
                    </ul>
                    {step === 3 && (
                      <p className="cx-crm__hint">
                        לחצו על הפנייה החדשה כדי לפתוח אותה
                      </p>
                    )}
                  </div>

                  <aside className={`cx-crm__detail ${step >= 4 ? "is-open" : ""}`} aria-hidden={step < 4}>
                    <div className="cx-crm__detail-head">
                      <span className="av">מ</span>
                      <div>
                        <b>{LEAD.name}</b>
                        <span className="ltr">{LEAD.contact}</span>
                      </div>
                    </div>
                    <dl className="cx-crm__facts">
                      <div>
                        <dt>מקור</dt>
                        <dd>טופס באתר</dd>
                      </div>
                      <div>
                        <dt>מתעניינת ב־</dt>
                        <dd>{LEAD.type}</dd>
                      </div>
                      <div>
                        <dt>סטטוס</dt>
                        <dd>
                          <span className={`pill ${step >= 5 ? "is-meet" : ""}`}>{step >= 5 ? "פגישה נקבעה" : "חדש"}</span>
                        </dd>
                      </div>
                    </dl>
                    <p className="cx-crm__msg">“{LEAD.msg}”</p>
                    <div className="cx-crm__task">
                      <span className={`box ${step >= 5 ? "is-done" : ""}`}>
                        <Check />
                      </span>
                      משימה: לתאם פגישת היכרות
                    </div>
                    <div className={`cx-crm__cal ${step >= 5 ? "is-on" : ""}`}>
                      <div className="cx-crm__cal-head">
                        <Calendar /> יומן השבוע
                      </div>
                      <div className="cx-crm__week">
                        {["א׳", "ב׳", "ג׳", "ד׳", "ה׳"].map((d, i) => (
                          <div key={d} className="day">
                            <span>{d}</span>
                            {i === 2 && <span className="meet">פגישה · 11:00</span>}
                            {i === 0 && <span className="busy" />}
                            {i === 3 && <span className="busy" />}
                          </div>
                        ))}
                      </div>
                    </div>
                    {step === 4 && (
                      <button type="button" className="cx-crm__advance" tabIndex={step === 4 ? 0 : -1} onClick={() => go(5)}>
                        העברה לשלב הבא: פגישה
                        <ArrowLeft />
                      </button>
                    )}
                  </aside>
                </div>
              </div>
            </div>
          </div>

          </div>
          <div className="cx__deck" aria-hidden="true" />
          </div>

          <div className="cx__nav">
            <button type="button" className="cx__arrow" onClick={() => go(step - 1)} disabled={step === 0}>
              <ArrowRight />
              <span className="sr-only">לשלב הקודם</span>
            </button>
            <span className="cx__status" aria-live="polite">
              <span className="latin">{String(step + 1).padStart(2, "0")}</span> {STEPS[step]}
            </span>
            <button
              type="button"
              className="cx__arrow cx__arrow--next"
              onClick={() => (step === STEPS.length - 1 ? go(0) : go(step + 1))}
            >
              {step === STEPS.length - 1 ? <span className="cx__again">מההתחלה</span> : <ArrowLeft />}
              <span className="sr-only">{step === STEPS.length - 1 ? "" : "לשלב הבא"}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
