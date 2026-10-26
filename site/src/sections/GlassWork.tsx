import { useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { projects } from "../data/content";
import { FoldObject } from "../components/FoldObject";
import { MockScreen } from "../components/Mockups";
import { ArrowUpLeft } from "../components/Icons";
import { gsap, MQ } from "../lib/motion";
import "./GlassWork.css";

const WORD = "עבודות";
const TILES = Array.from({ length: 18 }, (_, i) => i);

/**
 * Portfolio as one continuous camera move:
 * a page with a huge word and the liquid form standing inside it →
 * the page tips back and comes apart into glass slabs →
 * we fly past them into a field of light and glass tiles →
 * a liquid-glass window rises holding the selected work.
 */
export function GlassWork() {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const mm = gsap.matchMedia();

      mm.add(MQ.desktop, () => {
        const slabs = gsap.utils.toArray<HTMLElement>(".gl__slab");
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: ".gl__stage",
            start: "top top",
            end: () => `+=${window.innerHeight * 3.4}`,
            pin: true,
            scrub: 1,
          },
        });

        // 1 — the page tips back and its layers separate into slabs
        tl.to(".gl__page", { rotateX: 58, rotateZ: -9, scale: 0.6, yPercent: 6, duration: 1, ease: "power2.inOut" }, 0)
          .to(slabs, { z: (i: number) => i * 110, duration: 1, ease: "power2.inOut" }, 0.1)
          .to(".gl__slab--bg", { backgroundColor: "rgba(255,255,255,0.14)", duration: 0.7 }, 0.3)
          .to(".gl__slab", { "--edge": 1, duration: 0.5 }, 0.35)
          .to(".gl__field", { opacity: 1, duration: 0.6 }, 0.35)
          .to(".gl__intro", { autoAlpha: 0, y: -30, duration: 0.3 }, 0)
          // 2 — we fly through: the slabs lift past the camera
          .to(".gl__page", { yPercent: -150, z: 500, duration: 1, ease: "power2.in" }, 1.05)
          .fromTo(
            ".gl__tile",
            { z: -900, autoAlpha: 0 },
            { z: 0, autoAlpha: 1, duration: 1, stagger: { each: 0.025, from: "center" }, ease: "power3.out" },
            1.0,
          )
          // 3 — the liquid-glass window rises with the work inside
          .fromTo(
            ".gl__window",
            { yPercent: 70, rotateX: -24, scale: 0.82, autoAlpha: 0 },
            { yPercent: 0, rotateX: 0, scale: 1, autoAlpha: 1, duration: 1, ease: "power3.out" },
            1.75,
          )
          .to(".gl__tiles", { rotateX: 70, z: -200, autoAlpha: 0.55, duration: 1, ease: "power2.inOut" }, 1.75)
          .from(".gl__card", { y: 60, autoAlpha: 0, stagger: 0.08, duration: 0.6, ease: "power3.out" }, 2.2)
          .to({}, { duration: 0.6 });

        // the window leans toward the pointer and its specular light follows
        const win = root.current!.querySelector<HTMLElement>(".gl__window")!;
        const rx = gsap.quickTo(win, "rotationX", { duration: 0.8, ease: "power3.out" });
        const ry = gsap.quickTo(win, "rotationY", { duration: 0.8, ease: "power3.out" });
        const onMove = (e: PointerEvent) => {
          const r = win.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width;
          const y = (e.clientY - r.top) / r.height;
          win.style.setProperty("--mx", `${x * 100}%`);
          win.style.setProperty("--my", `${y * 100}%`);
          if (Number(gsap.getProperty(win, "autoAlpha")) > 0.9) {
            ry((x - 0.5) * 8);
            rx(-(y - 0.5) * 6);
          }
        };
        window.addEventListener("pointermove", onMove, { passive: true });
        return () => window.removeEventListener("pointermove", onMove);
      });

      mm.add(MQ.mobile, () => {
        gsap.from(".gl__card", {
          y: 50,
          rotateX: -18,
          autoAlpha: 0,
          stagger: 0.1,
          duration: 0.9,
          ease: "expo.out",
          scrollTrigger: { trigger: ".gl__window", start: "top 80%" },
        });
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <section className="gl" id="work" ref={root} data-nav-dark aria-labelledby="gl-title">
      <div className="gl__stage">
        {/* field of light behind everything */}
        <div className="gl__field" aria-hidden="true">
          <span className="gl__blob gl__blob--a" />
          <span className="gl__blob gl__blob--b" />
          <span className="gl__blob gl__blob--c" />
          <div className="gl__tiles">
            {TILES.map((i) => (
              <span className="gl__tile" key={i} style={{ ["--i" as string]: i }} />
            ))}
          </div>
        </div>

        {/* the page that comes apart */}
        <div className="gl__page" aria-hidden="true">
          <div className="gl__slab gl__slab--bg" />
          <div className="gl__slab gl__slab--word">
            <span className="gl__word">{WORD}</span>
          </div>
          <div className="gl__slab gl__slab--figure">
            <FoldObject className="gl__fold" />
          </div>
          <div className="gl__slab gl__slab--outline">
            <span className="gl__word gl__word--outline">{WORD}</span>
          </div>
          <div className="gl__slab gl__slab--meta">
            <span className="gl__meta-l">
              RIMOV <i>/</i> Selected Work
            </span>
            <span className="gl__meta-r">
              אתרים, חנויות
              <br />
              ומערכות לעסקים
            </span>
          </div>
        </div>

        <div className="gl__intro wrap">
          <p className="eyebrow">
            <span className="num">02</span> עבודות נבחרות
          </p>
        </div>

        {/* the liquid-glass window */}
        <div className="gl__window">
          <div className="gl__window-head">
            <h2 id="gl-title" className="gl__h2">
              עבודות <em>נבחרות</em>
            </h2>
            <p className="gl__note">פרויקטי קונספט שעיצבנו ובנינו כדי להראות את סוגי הפתרונות. עבודות לקוח ייכנסו לכאן באישור.</p>
          </div>
          <ul className="gl__cards">
            {projects.map((p, i) => (
              <li className="gl__card" key={p.slug}>
                <Link to={`/work/${p.slug}`} viewTransition className="gl__card-link">
                  <div className="gl__thumb">
                    <div className="gl__thumb-screen">
                      <MockScreen visual={p.visual} />
                    </div>
                  </div>
                  <div className="gl__card-meta">
                    <span className="latin">{String(i + 1).padStart(2, "0")}</span>
                    <span className="gl__tag">קונספט</span>
                  </div>
                  <h3 className="gl__card-title">{p.title}</h3>
                  <p className="gl__card-sub">{p.solution}</p>
                  <span className="gl__card-go" aria-hidden="true">
                    <ArrowUpLeft />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
