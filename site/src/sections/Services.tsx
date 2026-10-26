import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { services } from "../data/content";
import { CrmDemo, SiteDemo, StoreDemo } from "../components/ServiceDemos";
import { ArrowUpLeft } from "../components/Icons";
import { gsap, MQ, snapToLabelsDirectional, type ScrollTrigger } from "../lib/motion";
import "./Services.css";

const DEMOS = { site: SiteDemo, store: StoreDemo, crm: CrmDemo };

export function Services() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);
  const [pinned, setPinned] = useState(() => window.matchMedia(MQ.desktop).matches);
  const n = services.length;

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();
      mm.add(MQ.desktop, () => {
        setPinned(true);
        const cards = gsap.utils.toArray<HTMLElement>(".svc__card");
        // resting deck: each card behind the previous, a little higher and smaller
        const rest = (depth: number) => ({
          y: depth * -26,
          scale: 1 - depth * 0.05,
          rotateX: 0,
          rotateZ: depth * -1.2,
          xPercent: 0,
          zIndex: n - depth,
          filter: `brightness(${1 - depth * 0.06})`,
        });
        cards.forEach((c, i) => gsap.set(c, rest(i)));

        let snapFn: (v: number, self?: ScrollTrigger) => number = (v) => v;
        const tl = gsap.timeline({
          defaults: { ease: "power2.inOut", duration: 1 },
          scrollTrigger: {
            trigger: ".svc__stage",
            start: "top top",
            end: () => `+=${window.innerHeight * (n - 0.2)}`,
            pin: true,
            scrub: 0.7,
            snap: { snapTo: (v: number, self?: ScrollTrigger) => snapFn(v, self), inertia: false, duration: { min: 0.25, max: 0.7 }, delay: 0.08, ease: "power2.inOut" },
            onUpdate: (self) => {
              const idx = Math.min(n - 1, Math.round(self.progress * (n - 1)));
              setActive((a) => (a === idx ? a : idx));
            },
          },
        });
        tl.addLabel("c0");
        for (let i = 0; i < n - 1; i++) {
          const at = i * 1.4 + 0.3;
          const front = cards[i];
          // the front card is pulled down and flipped back, then tucked under the deck
          tl.to(front, { yPercent: 62, rotateX: -48, rotateZ: 7, scale: 0.9, duration: 0.55, ease: "power2.in" }, at)
            .set(front, { zIndex: 0 }, at + 0.55)
            .to(front, { yPercent: 0, y: (n - 1) * -26, rotateX: 0, rotateZ: (n - 1) * -1.2, scale: 1 - (n - 1) * 0.05, filter: `brightness(${1 - (n - 1) * 0.06})`, duration: 0.6, ease: "power3.out" }, at + 0.55);
          // the rest of the deck steps forward one place
          for (let k = i + 1; k < n; k++) {
            const depth = k - i - 1;
            tl.to(cards[k], { y: depth * -26, scale: 1 - depth * 0.05, rotateZ: depth * -1.2, filter: `brightness(${1 - depth * 0.06})`, duration: 0.8, ease: "power3.inOut" }, at + 0.2)
              .set(cards[k], { zIndex: n - depth }, at + 0.3);
          }
          tl.addLabel(`c${i + 1}`, at + 1.15);
        }
        tl.to({}, { duration: 0.3 });
        snapFn = snapToLabelsDirectional(tl);
        return () => setPinned(false);
      });

      mm.add(MQ.mobile, () => {
        gsap.utils.toArray<HTMLElement>(".svc__card").forEach((card) => {
          gsap.from(card, {
            rotateX: -28,
            y: 80,
            autoAlpha: 0,
            duration: 0.9,
            ease: "expo.out",
            scrollTrigger: { trigger: card, start: "top 88%" },
          });
        });
      });
    }, root);
    return () => ctx.revert();
  }, [n]);

  return (
    <section className="svc" id="services" ref={root} aria-labelledby="svc-title">
      <div className="svc__stage">
        <header className="svc__head wrap">
          <p className="eyebrow">
            <span className="num">03</span> שירותים
          </p>
          <h2 id="svc-title" className="svc__h2">
            מה נבנה <em>לעסק שלכם?</em>
          </h2>
          {pinned && (
            <ol className="svc__dots" aria-hidden="true">
              {services.map((s, i) => (
                <li key={s.slug} className={i === active ? "is-on" : ""}>
                  <span className="latin">{s.num}</span>
                  <span>{s.label}</span>
                </li>
              ))}
            </ol>
          )}
        </header>

        <div className="svc__deck wrap">
          {services.map((s, i) => {
            const Demo = DEMOS[s.demo];
            return (
              <article
                className={`svc__card ${!pinned || i === active ? "is-active" : ""}`}
                key={s.slug}
                aria-labelledby={`svc-${s.slug}`}
              >
                <div className="svc__copy">
                  <p className="svc__label">
                    <span className="latin">{s.num}</span>
                    {s.label}
                  </p>
                  <h3 id={`svc-${s.slug}`} className="svc__title">
                    {s.title}
                  </h3>
                  <p className="svc__body">{s.body}</p>
                  <ul className="svc__includes">
                    {s.includes.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                  <Link className="link-u svc__more" to={`/services/${s.slug}`}>
                    הסבר מלא על {s.label}
                    <ArrowUpLeft className="svc__more-icon" />
                  </Link>
                </div>
                <div className="svc__demo">
                  <Demo />
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
