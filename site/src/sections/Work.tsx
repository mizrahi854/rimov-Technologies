import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { projects } from "../data/content";
import { DeviceCluster } from "../components/Mockups";
import { ArrowUpRight } from "../components/Icons";
import { gsap, MQ, snapToLabelsDirectional, type ScrollTrigger } from "../lib/motion";
import "./Work.css";

const TONES: Record<string, string> = {
  paper: "#f2f2ee",
  lime: "#eef6cf",
  white: "#ffffff",
  graphite: "#e4e4e1",
};

export function Work() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const n = projects.length;

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add(MQ.desktop, () => {
        const slides = gsap.utils.toArray<HTMLElement>(".work__slide");
        const titles = gsap.utils.toArray<HTMLElement>(".work__title .cut > span");
        const nums = gsap.utils.toArray<HTMLElement>(".work__num .cut > span");
        const metas = gsap.utils.toArray<HTMLElement>(".work__meta-set");
        const stage = root.current!.querySelector<HTMLElement>(".work__stage")!;

        gsap.set(slides.slice(1), { autoAlpha: 0, z: 420, rotateY: 14, xPercent: -14 });
        gsap.set([...titles.slice(1), ...nums.slice(1)], { yPercent: 105 });
        gsap.set(metas.slice(1), { autoAlpha: 0, y: 10 });

        let snapFn: (v: number, self?: ScrollTrigger) => number = (v) => v;
        const tl = gsap.timeline({
          defaults: { ease: "power2.inOut", duration: 1 },
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: () => `+=${window.innerHeight * (n + 0.6)}`,
            pin: true,
            scrub: 0.7,
            snap: { snapTo: (v: number, self?: ScrollTrigger) => snapFn(v, self), inertia: false, duration: { min: 0.25, max: 0.7 }, ease: "power2.inOut", delay: 0.08 },
            onUpdate: (self) => {
              const idx = Math.min(n - 1, Math.round(self.progress * (n - 1 + 0.75) - 0.05));
              setActive((a) => (a === Math.max(0, idx) ? a : Math.max(0, idx)));
            },
          },
        });

        tl.addLabel("p0");
        for (let i = 0; i < n - 1; i++) {
          const at = i * 1.6 + 0.6;
          // the current piece sinks into depth while the next arrives from in front
          tl.to(slides[i], { z: -520, rotateY: -16, rotateX: 6, xPercent: 12, ease: "power2.in", duration: 0.7 }, at)
            .to(slides[i], { autoAlpha: 0, duration: 0.35, ease: "none" }, at + 0.3)
            .fromTo(
              slides[i + 1],
              { z: 420, rotateY: 14, xPercent: -14, autoAlpha: 0 },
              { z: 0, rotateY: 0, xPercent: 0, autoAlpha: 1, duration: 0.8, ease: "power3.out" },
              at + 0.4,
            )
            .to(titles[i], { yPercent: -105 }, at)
            .to(titles[i + 1], { yPercent: 0 }, at + 0.12)
            .to(nums[i], { yPercent: -105 }, at)
            .to(nums[i + 1], { yPercent: 0 }, at + 0.06)
            .to(metas[i], { autoAlpha: 0, y: -10, duration: 0.5 }, at)
            .fromTo(metas[i + 1], { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5 }, at + 0.4)
            .to(stage, { backgroundColor: TONES[projects[i + 1].tone] }, at)
            .addLabel(`p${i + 1}`, at + 1);
        }

        // the pieces gather into one stack — the deck the services section opens with
        const endAt = (n - 1) * 1.6 + 0.6;
        tl.to(slides, { autoAlpha: 1, duration: 0.01 }, endAt)
          .fromTo(
            slides,
            { z: (i: number) => (i === n - 1 ? 0 : -300), rotateY: 0, rotateX: 0, xPercent: 0 },
            {
              z: 0,
              scale: 0.46,
              yPercent: (i: number) => 8 + (n - 1 - i) * -5,
              rotateZ: (i: number) => (n - 1 - i) * -3.5,
              rotateX: 18,
              ease: "power3.inOut",
              stagger: { each: 0.05, from: "end" },
            },
            endAt,
          )
          .to(".work__copy", { autoAlpha: 0, y: -24, duration: 0.6 }, endAt)
          .fromTo(".work__handoff", { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: 0.6 }, endAt + 0.4)
          .addLabel("stack");
        snapFn = snapToLabelsDirectional(tl);

        // the floating cluster leans toward the pointer
        const scene = root.current!.querySelector<HTMLElement>(".work__scene")!;
        const rx = gsap.quickTo(scene, "rotationX", { duration: 0.9, ease: "power3.out" });
        const ry = gsap.quickTo(scene, "rotationY", { duration: 0.9, ease: "power3.out" });
        const onMove = (e: PointerEvent) => {
          ry(((e.clientX / window.innerWidth) * 2 - 1) * 5);
          rx(-((e.clientY / window.innerHeight) * 2 - 1) * 4);
        };
        window.addEventListener("pointermove", onMove, { passive: true });
        return () => window.removeEventListener("pointermove", onMove);
      });

      mm.add(MQ.mobile, () => {
        gsap.utils.toArray<HTMLElement>(".work__card").forEach((card) => {
          gsap.from(card.querySelector(".work__card-visual"), {
            rotateX: 22,
            y: 60,
            scale: 0.92,
            autoAlpha: 0,
            duration: 0.9,
            ease: "expo.out",
            scrollTrigger: { trigger: card, start: "top 85%" },
          });
          gsap.from(card.querySelectorAll(".cut > span"), {
            yPercent: 105,
            duration: 0.8,
            ease: "expo.out",
            scrollTrigger: { trigger: card, start: "top 70%" },
          });
        });
      });
    }, root);
    return () => ctx.revert();
  }, [n]);

  const current = projects[active];

  return (
    <section className="work" id="work" ref={root} aria-labelledby="work-title">
      <div className="work__head wrap">
        <p className="eyebrow">
          <span className="num">02</span> עבודות
        </p>
        <h2 id="work-title" className="work__h2">
          איך זה נראה <em>כשזה נבנה</em> בשבילכם.
        </h2>
        <p className="work__note">
          פרויקטי קונספט שעיצבנו ובנינו כדי להראות את סוגי הפתרונות. עבודות לקוח ייכנסו לכאן עם אישור הלקוחות.
        </p>
      </div>

      {/* desktop: pinned stage with depth transitions */}
      <div className="work__stage" style={{ backgroundColor: TONES[projects[0].tone] }}>
        <div className="work__scene">
          {projects.map((p, i) => (
            <div className="work__slide" key={p.slug} style={{ zIndex: n - i }}>
              <div className="work__float" style={{ animationDelay: `${i * -1.3}s` }}>
                <DeviceCluster project={p} vtName={active === i ? "project-visual" : undefined} />
              </div>
            </div>
          ))}
        </div>

        <div className="work__copy wrap">
          <div className="work__num latin" aria-hidden="true">
            <span className="work__num-stack">
              {projects.map((p, i) => (
                <span className="cut" key={p.slug}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                </span>
              ))}
            </span>
            <span className="work__num-total">/ {String(n).padStart(2, "0")}</span>
          </div>
          <div className="work__metas">
            {projects.map((p) => (
              <div className="work__meta-set" key={p.slug}>
                <span className="tag tag--concept">קונספט</span>
                <span className="tag">{p.field}</span>
                <span className="tag">{p.solution}</span>
              </div>
            ))}
          </div>
          <h3 className="work__title" aria-live="polite">
            {projects.map((p, i) => (
              <span className="cut" key={p.slug} aria-hidden={i !== active}>
                <span>{p.title}</span>
              </span>
            ))}
          </h3>
          <Link className="btn work__go" to={`/work/${current.slug}`} viewTransition>
            <span className="btn__label">לפרויקט: {current.title}</span>
            <span className="btn__icon">
              <ArrowUpRight />
            </span>
          </Link>
        </div>

        <p className="work__handoff">
          ומכאן — <strong>מה נבנה לעסק שלכם?</strong>
        </p>
      </div>

      {/* mobile & reduced motion: a list of cards */}
      <ol className="work__list wrap">
        {projects.map((p, i) => (
          <li className="work__card" key={p.slug}>
            <Link to={`/work/${p.slug}`} viewTransition className="work__card-link">
              <div className="work__card-visual">
                <DeviceCluster project={p} />
              </div>
              <div className="work__card-meta">
                <span className="latin">{String(i + 1).padStart(2, "0")}</span>
                <span className="tag tag--concept">קונספט</span>
                <span className="tag">{p.solution}</span>
              </div>
              <h3 className="work__card-title">
                <span className="cut">
                  <span>{p.title}</span>
                </span>
              </h3>
              <p className="work__card-field">{p.field}</p>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
