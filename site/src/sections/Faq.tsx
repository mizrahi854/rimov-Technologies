import { useId, useState } from "react";
import { faqs } from "../data/content";
import { Plus } from "../components/Icons";
import "./Faq.css";

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();

  return (
    <section className="faq" id="faq" aria-labelledby="faq-title">
      <div className="faq__grid wrap">
        <div className="faq__side">
          <p className="eyebrow">
            <span className="num">07</span> שאלות נפוצות
          </p>
          <h2 id="faq-title" className="faq__h2">
            מה <em>שואלים</em> לפני שמתחילים.
          </h2>
          <span className="faq__count" aria-hidden="true">
            {String(faqs.length).padStart(2, "0")}
          </span>
          <p className="faq__aside">
            לא מצאתם תשובה? <a href="#contact">כתבו לנו</a> ונחזור אליכם.
          </p>
        </div>
        <div className="faq__list">
          {faqs.map((f, i) => {
            const isOpen = open === i;
            const id = `${base}-${i}`;
            return (
              <div className={`faq__item ${isOpen ? "is-open" : ""}`} key={f.q}>
                <h3>
                  <button
                    type="button"
                    className="faq__q"
                    aria-expanded={isOpen}
                    aria-controls={id}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    <span className="faq__n latin">{String(i + 1).padStart(2, "0")}</span>
                    <span className="faq__qt">{f.q}</span>
                    <span className="faq__icon">
                      <Plus />
                    </span>
                  </button>
                </h3>
                <div className="faq__a" id={id} role="region" aria-hidden={!isOpen}>
                  <div>
                    <p>{f.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
