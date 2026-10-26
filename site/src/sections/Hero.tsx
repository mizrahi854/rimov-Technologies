import { useLayoutEffect, useRef } from "react";
import { FoldObject } from "../components/FoldObject";
import { Wordmark } from "../components/Wordmark";
import { ArrowDown, ArrowUpRight } from "../components/Icons";
import { gsap, MQ } from "../lib/motion";
import "./Hero.css";

export function Hero() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        // entrance: wordmark wipes up out of its baseline, lines rise out of a cut
        const tl = gsap.timeline({ defaults: { ease: "expo.out", duration: 1.1 } });
        tl.from(".hero__mark .wordmark__svg", { clipPath: "inset(100% 0 0 0)", yPercent: 18, duration: 1.2 })
          .from(".hero__mark .wordmark__tech", { xPercent: 12, opacity: 0, duration: 0.9 }, "-=0.75")
          .from(".hero__title .cut > span", { yPercent: 110, stagger: 0.09 }, "-=0.8")
          .from(".hero__lede", { opacity: 0, y: 12, duration: 0.8 }, "-=0.7")
          .from(".hero__actions > *", { opacity: 0, y: 16, stagger: 0.08, duration: 0.7 }, "-=0.6")
          .from(".hero__object", { opacity: 0, scale: 0.86, rotate: -8, duration: 1.6 }, 0.1)
          .from(".hero__rail span, .hero__down", { opacity: 0, stagger: 0.06, duration: 0.6 }, "-=0.8");
      });
      mm.add(MQ.desktop, () => {
        // scroll: the object drifts toward the centre and grows as the type lifts away
        const st = { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.6 };
        gsap.to(".hero__object", { xPercent: -38, yPercent: 22, scale: 1.18, rotate: 14, ease: "none", scrollTrigger: st });
        gsap.to(".hero__text", { xPercent: 8, yPercent: -18, opacity: 0.1, ease: "none", scrollTrigger: st });
        gsap.to(".hero__down", { opacity: 0, ease: "none", scrollTrigger: { ...st, end: "20% top" } });
      });
      mm.add(MQ.mobile, () => {
        const st = { trigger: root.current, start: "top top", end: "bottom top", scrub: 0.6 };
        gsap.to(".hero__object", { yPercent: -18, scale: 1.12, rotate: 10, ease: "none", scrollTrigger: st });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="hero" ref={root} id="top" aria-labelledby="hero-title">
      <div className="hero__grid wrap">
        <div className="hero__object">
          <FoldObject label="צורה נוזלית מקופלת בכסף, גרפיט וליים" />
        </div>
        <div className="hero__text">
          <div className="hero__mark">
            <Wordmark withTech />
          </div>
          <h1 className="hero__title" id="hero-title">
            <span className="cut">
              <span>אתרים שחושבים קדימה.</span>
            </span>
            <span className="cut">
              <span>מערכות שעובדות בשבילכם.</span>
            </span>
          </h1>
          <p className="hero__lede">עיצוב ופיתוח אתרים, חנויות ומערכות בהתאמה אישית.</p>
          <div className="hero__actions">
            <a className="btn" href="#contact">
              <span className="btn__label">בואו נדבר</span>
              <span className="btn__icon">
                <ArrowUpRight />
              </span>
            </a>
            <a className="link-u" href="#work">
              לעבודות שלנו
            </a>
          </div>
        </div>
      </div>
      <div className="hero__rail" aria-hidden="true">
        <span className="is-on" />
        <span />
        <span />
      </div>
      <a className="hero__down" href="#work">
        <ArrowDown />
        <span className="sr-only">גלילה לעבודות</span>
      </a>
    </section>
  );
}
