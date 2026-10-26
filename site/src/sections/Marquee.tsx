import { useLayoutEffect, useRef } from "react";
import { gsap, MQ } from "../lib/motion";
import "./Marquee.css";

const ROW_A = ["אתרים בהתאמה אישית", "חוויות גלילה", "חנויות אונליין"];
const ROW_B = ["מערכות CRM", "תורים וניהול לקוחות", "אפליקציות לעסקים"];

/** Two rows of huge type running in opposite directions with the scroll — the six things RIMOV builds. */
export function Marquee() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.matchMedia().add(MQ.motion, () => {
        const st = { trigger: root.current, start: "top bottom", end: "bottom top", scrub: 0.4 };
        gsap.fromTo(".mq__row--a", { xPercent: 0 }, { xPercent: 30, ease: "none", scrollTrigger: st });
        gsap.fromTo(".mq__row--b", { xPercent: 22 }, { xPercent: -10, ease: "none", scrollTrigger: st });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  const row = (items: string[], cls: string) => (
    <div className={`mq__row ${cls}`}>
      {[...items, ...items, ...items].map((w, i) => (
        <span key={i} className={i % 2 ? "is-outline" : ""}>
          {w}
          <i aria-hidden="true" />
        </span>
      ))}
    </div>
  );

  return (
    <section className="mq" ref={root} aria-label="מה אנחנו בונים">
      <p className="sr-only">{[...ROW_A, ...ROW_B].join(", ")}</p>
      <div aria-hidden="true">
        {row(ROW_A, "mq__row--a")}
        {row(ROW_B, "mq__row--b")}
      </div>
    </section>
  );
}
