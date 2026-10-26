import { useLayoutEffect, useRef } from "react";
import { gsap, MQ } from "../lib/motion";
import { FoldObject } from "../components/FoldObject";
import { WORDMARK_PATH, WORDMARK_VIEWBOX } from "../brand/wordmark";
import "./About.css";

const STATEMENT =
  "אנחנו RIMOV Technologies. מעצבים ומפתחים אתרים, חנויות ומערכות לעסקים, ומתחילים תמיד מאותה שאלה: מה העסק צריך שיקרה כשמישהו נכנס?";

const PRINCIPLES = [
  { h: "בונים סביב העסק", p: "המבנה, התוכן והמערכת נגזרים מהדרך שבה אתם עובדים, לא מתבנית מוכנה." },
  { h: "עיצוב ופיתוח יחד", p: "מי שמתכנן את החוויה יושב עם מי שכותב את הקוד, כך שמה שעוצב הוא מה שעולה לאוויר." },
  { h: "רואים את העבודה בכל שלב", p: "מאפיון ועד השקה, תקבלו גרסאות לבדוק ולהעיר עליהן לפני שממשיכים." },
];

export function About() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        // giant outline wordmark drifts sideways against the scroll
        gsap.fromTo(
          ".about__ghost",
          { xPercent: 18 },
          { xPercent: -22, ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true } },
        );
        gsap.fromTo(
          ".about__liquid",
          { yPercent: 18, rotate: -14 },
          { yPercent: -12, rotate: 6, ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true } },
        );
        // the statement is "read" into place word by word as you scroll
        gsap.fromTo(
          ".about__statement .w",
          { opacity: 0.14 },
          {
            opacity: 1,
            stagger: 0.08,
            ease: "none",
            scrollTrigger: { trigger: ".about__statement", start: "top 78%", end: "bottom 45%", scrub: true },
          },
        );
        gsap.utils.toArray<HTMLElement>(".about__row").forEach((row) => {
          gsap.from(row.querySelector(".about__rule"), {
            scaleX: 0,
            duration: 1.2,
            ease: "expo.inOut",
            scrollTrigger: { trigger: row, start: "top 85%" },
          });
          gsap.from(row.querySelectorAll(".cut > span"), {
            yPercent: 105,
            duration: 1,
            ease: "expo.out",
            delay: 0.15,
            scrollTrigger: { trigger: row, start: "top 85%" },
          });
          gsap.from(row.querySelector(".about__p"), {
            opacity: 0,
            x: -24,
            duration: 0.9,
            delay: 0.25,
            scrollTrigger: { trigger: row, start: "top 85%" },
          });
        });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="about on-dark" id="about" ref={root} data-nav-dark aria-labelledby="about-title">
      <div className="about__liquid" aria-hidden="true">
        <FoldObject />
      </div>
      <svg className="about__ghost" viewBox={WORDMARK_VIEWBOX} aria-hidden="true">
        <path d={WORDMARK_PATH} fill="none" stroke="currentColor" strokeWidth="9" fillRule="evenodd" />
      </svg>
      <div className="about__inner wrap">
        <p className="eyebrow">
          <span className="num">06</span> היכרות
        </p>
        <h2 id="about-title" className="sr-only">
          מי אנחנו
        </h2>
        <p className="about__statement">
          {STATEMENT.replace("RIMOV Technologies.", "RIMOV_Technologies.")
            .split(" ")
            .map((w, i) =>
              w.startsWith("RIMOV_") ? (
                <span className="w" key={i}>
                  <span className="ltr latin-w">RIMOV Technologies</span>.{" "}
                </span>
              ) : (
                <span className="w" key={i}>
                  {w}{" "}
                </span>
              ),
            )}
        </p>
        <ol className="about__list">
          {PRINCIPLES.map((x, i) => (
            <li className="about__row" key={x.h}>
              <span className="about__rule" aria-hidden="true" />
              <span className="about__n latin">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="about__h">
                <span className="cut">
                  <span>{x.h}</span>
                </span>
              </h3>
              <p className="about__p">{x.p}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
