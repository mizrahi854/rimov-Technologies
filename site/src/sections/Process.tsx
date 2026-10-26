import { useLayoutEffect, useRef } from "react";
import { processSteps } from "../data/content";
import { gsap, MQ } from "../lib/motion";
import "./Process.css";

export function Process() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add(MQ.motion, () => {
        // light → dark: the dark panel opens out of a rounded window
        gsap.fromTo(
          ".proc__panel",
          { clipPath: "inset(6% 7% 0% 7% round 48px)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            ease: "none",
            scrollTrigger: { trigger: root.current, start: "top bottom", end: "top top", scrub: 0.5 },
          },
        );
        gsap.from(".proc__h2 .cut > span", {
          yPercent: 105,
          stagger: 0.08,
          duration: 1.1,
          ease: "expo.out",
          scrollTrigger: { trigger: ".proc__head", start: "top 75%" },
        });

        // the spine fills with scroll and runs back the same way
        gsap.fromTo(
          ".proc__fill",
          { scaleY: 0 },
          {
            scaleY: 1,
            ease: "none",
            scrollTrigger: { trigger: ".proc__track", start: "top 55%", end: "bottom 55%", scrub: true },
          },
        );

        gsap.utils.toArray<HTMLElement>(".proc__step").forEach((step) => {
          ScrollTriggerToggle(step);
          const art = step.querySelector(".proc__art");
          gsap.fromTo(
            art,
            { y: 70, rotateX: 16, rotateY: step.matches(":nth-child(even)") ? 10 : -10, z: -120, autoAlpha: 0 },
            {
              y: 0,
              rotateX: 0,
              rotateY: 0,
              z: 0,
              autoAlpha: 1,
              duration: 1.1,
              ease: "expo.out",
              scrollTrigger: { trigger: step, start: "top 72%", toggleActions: "play none none reverse" },
            },
          );
          gsap.from(step.querySelector(".proc__branch"), {
            scaleX: 0,
            duration: 0.8,
            ease: "power3.inOut",
            scrollTrigger: { trigger: step, start: "top 60%", toggleActions: "play none none reverse" },
          });
        });
      });
      mm.add(MQ.reduced, () => {
        gsap.utils.toArray<HTMLElement>(".proc__step").forEach((s) => s.classList.add("is-on"));
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="proc on-dark" id="process" ref={root} data-nav-dark aria-labelledby="proc-title">
      <div className="proc__panel">
        <div className="proc__glow" aria-hidden="true" />
        <div className="proc__head wrap">
          <p className="eyebrow">
            <span className="num">05</span> תהליך עבודה
          </p>
          <h2 id="proc-title" className="proc__h2">
            <span className="cut">
              <span>ארבעה שלבים,</span>
            </span>
            <span className="cut">
              <span>
                <em>מהשיחה הראשונה ועד שזה באוויר.</em>
              </span>
            </span>
          </h2>
        </div>

        <div className="proc__track wrap">
          <span className="proc__spine" aria-hidden="true">
            <span className="proc__fill" />
          </span>
          <ol className="proc__steps">
          {processSteps.map((s) => (
            <li className="proc__step" key={s.num}>
              <div className="proc__text">
                <span className="proc__branch" aria-hidden="true">
                  <span className="proc__node" />
                </span>
                <p className="proc__num latin">{s.num}</p>
                <h3 className="proc__title">{s.title}</h3>
                <span className="proc__tag ltr">{s.tag}</span>
                <p className="proc__body">{s.body}</p>
              </div>
              <figure className="proc__art">
                <img src={s.img} alt={s.alt} width={s.w} height={s.h} loading="lazy" decoding="async" />
              </figure>
            </li>
          ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

function ScrollTriggerToggle(step: HTMLElement) {
  gsap.timeline({
    scrollTrigger: {
      trigger: step,
      start: "top 55%",
      end: "bottom 55%",
      toggleClass: { targets: step, className: "is-on" },
    },
  });
}
