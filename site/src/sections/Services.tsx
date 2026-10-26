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
        const digits = gsap.utils.toArray<HTMLElement>(".svc__count .cut > span");
        // a pile of pages: the top one is page 01, the rest wait underneath
        cards.forEach((c, i) => gsap.set(c, { zIndex: n - i, scale: 1 - i * 0.035, y: i * 14, "--shade": i ? 0.35 : 0 }));
        gsap.set(digits.slice(1), { yPercent: 105 });

        let snapFn: (v: number, self?: ScrollTrigger) => number = (v) => v;
        const tl = gsap.timeline({
          defaults: { ease: "power2.inOut", duration: 1 },
          scrollTrigger: {
            trigger: ".svc__stage",
            start: "top top",
            end: () => `+=${window.innerHeight * (n - 0.2)}`,
            pin: true,
            scrub: 0.8,
            snap: { snapTo: (v: number, self?: ScrollTrigger) => snapFn(v, self), inertia: false, duration: { min: 0.3, max: 0.8 }, delay: 0.08, ease: "power2.inOut" },
            onUpdate: (self) => {
              const idx = Math.min(n - 1, Math.round(self.progress * (n - 1)));
              setActive((a) => (a === idx ? a : idx));
            },
          },
        });
        tl.addLabel("c0");
        for (let i = 0; i < n - 1; i++) {
          const at = i * 1.4 + 0.3;
          // the page turns over its spine (the right edge, as in a Hebrew book) and lifts toward you
          tl.to(cards[i], { rotateY: -92, skewY: -3, z: 160, "--shade": 0.55, duration: 0.55, ease: "power2.in" }, at)
            .to(cards[i], { rotateY: -178, skewY: 0, z: 0, x: 40, "--shade": 0.9, autoAlpha: 0, duration: 0.55, ease: "power2.out" }, at + 0.55)
            .to(cards[i + 1], { scale: 1, y: 0, "--shade": 0, duration: 0.9, ease: "power3.out" }, at + 0.25)
            .to(digits[i], { yPercent: -105, duration: 0.6 }, at + 0.2)
            .to(digits[i + 1], { yPercent: 0, duration: 0.6 }, at + 0.35);
          for (let k = i + 2; k < n; k++) tl.to(cards[k], { scale: 1 - (k - i - 1) * 0.035, y: (k - i - 1) * 14, duration: 0.9 }, at + 0.25);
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

        {pinned && (
          <div className="svc__count latin" aria-hidden="true">
            {services.map((s) => (
              <span className="cut" key={s.slug}>
                <span>{s.num}</span>
              </span>
            ))}
          </div>
        )}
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
