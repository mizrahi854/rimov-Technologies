import { useState, type FormEvent } from "react";
import { FoldObject } from "../components/FoldObject";
import { ArrowUpRight, Check } from "../components/Icons";
import { projectTypes } from "../data/content";
import "./Contact.css";

type Status = "idle" | "sending" | "sent" | "error" | "unconfigured";
type Errors = Partial<Record<"name" | "contact" | "type", string>>;

// Set VITE_CONTACT_ENDPOINT (e.g. in site/.env.local) to a URL that accepts a JSON POST.
const ENDPOINT = import.meta.env.VITE_CONTACT_ENDPOINT as string | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^[+\d][\d\s-]{7,}$/;

export function Contact() {
  const [status, setStatus] = useState<Status>("idle");
  const [errors, setErrors] = useState<Errors>({});
  const [focused, setFocused] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const next: Errors = {};
    if (!data.name?.trim()) next.name = "נשמח לדעת איך לפנות אליכם.";
    const c = data.contact?.trim() ?? "";
    if (!c) next.contact = "השאירו טלפון או אימייל כדי שנוכל לחזור אליכם.";
    else if (!EMAIL.test(c) && !PHONE.test(c)) next.contact = "זה לא נראה כמו טלפון או אימייל תקינים.";
    if (!data.type) next.type = "בחרו את סוג הפרויקט.";
    setErrors(next);
    if (Object.keys(next).length) {
      form.querySelector<HTMLElement>(`[name="${Object.keys(next)[0]}"]`)?.focus();
      return;
    }
    if (!ENDPOINT) {
      // no destination supplied yet: say so honestly instead of faking success
      setStatus("unconfigured");
      return;
    }
    setStatus("sending");
    try {
      const res = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...data, source: "rimov-site" }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("sent");
      form.reset();
    } catch {
      setStatus("error");
    }
  }

  const field = (name: keyof Errors) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `err-${name}` : undefined,
  });

  return (
    <section className="contact on-dark" id="contact" data-nav-dark aria-labelledby="contact-title">
      <div className="contact__glow" aria-hidden="true" />
      <div className="contact__grid wrap">
        <div className="contact__form-col glass-panel">
          <p className="eyebrow">
            <span className="num">08</span> יצירת קשר
          </p>
          <h2 id="contact-title" className="contact__h2">
            מה נבנה <em>בשבילכם?</em>
          </h2>
          <p className="contact__lede">ספרו לנו בכמה מילים על העסק ומה אתם צריכים. נחזור אליכם כדי להבין את הפרטים.</p>

          {status === "sent" ? (
            <div className="contact__done" role="status">
              <span className="contact__done-icon">
                <Check />
              </span>
              <div>
                <b>הפנייה התקבלה.</b>
                <p>תודה! נחזור אליכם בהקדם.</p>
              </div>
              <button type="button" className="link-u" onClick={() => setStatus("idle")}>
                שליחת פנייה נוספת
              </button>
            </div>
          ) : (
            <form
              className="contact__form"
              noValidate
              onSubmit={onSubmit}
              onFocus={() => setFocused(true)}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocused(false);
              }}
            >
              <div className="contact__row">
                <label className="fld">
                  <span className="fld__l">שם</span>
                  <input name="name" autoComplete="name" {...field("name")} />
                  {errors.name && (
                    <span className="fld__err" id="err-name">
                      {errors.name}
                    </span>
                  )}
                </label>
                <label className="fld">
                  <span className="fld__l">טלפון או אימייל</span>
                  <input name="contact" autoComplete="email" inputMode="email" dir="auto" {...field("contact")} />
                  {errors.contact && (
                    <span className="fld__err" id="err-contact">
                      {errors.contact}
                    </span>
                  )}
                </label>
              </div>

              <fieldset className="fld fld--chips" {...field("type")}>
                <legend className="fld__l">סוג הפרויקט</legend>
                <div className="chips">
                  {projectTypes.map((t) => (
                    <label className="chip" key={t}>
                      <input type="radio" name="type" value={t} />
                      <span>{t}</span>
                    </label>
                  ))}
                </div>
                {errors.type && (
                  <span className="fld__err" id="err-type">
                    {errors.type}
                  </span>
                )}
              </fieldset>

              <label className="fld">
                <span className="fld__l">
                  כמה מילים על העסק <i>(לא חובה)</i>
                </span>
                <textarea name="message" rows={3} />
              </label>

              <div className="contact__submit">
                <button className="btn" type="submit" disabled={status === "sending"} aria-busy={status === "sending"}>
                  <span className="btn__label">{status === "sending" ? "שולחים…" : "שליחה"}</span>
                  <span className={`btn__icon ${status === "sending" ? "is-spinning" : ""}`}>
                    <ArrowUpRight />
                  </span>
                </button>
                <div className="contact__msg" role="alert" aria-live="assertive">
                  {status === "error" && <p className="is-error">משהו השתבש בשליחה. נסו שוב בעוד רגע.</p>}
                  {status === "unconfigured" && (
                    <p className="is-error">
                      הטופס עדיין לא מחובר ליעד שליחה, ולכן הפנייה <strong>לא נשלחה</strong>.
                    </p>
                  )}
                </div>
              </div>
            </form>
          )}
        </div>

        <div className="contact__object">
          <FoldObject calm={focused} />
        </div>
      </div>
    </section>
  );
}
