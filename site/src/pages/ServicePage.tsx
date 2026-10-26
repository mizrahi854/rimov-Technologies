import { useLayoutEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { services } from "../data/content";
import { CrmDemo, SiteDemo, StoreDemo } from "../components/ServiceDemos";
import { ArrowRight, ArrowUpLeft, ArrowUpRight } from "../components/Icons";
import { gsap, MQ } from "../lib/motion";
import { NotFound } from "./NotFound";
import "./Inner.css";

const DEMOS = { site: SiteDemo, store: StoreDemo, crm: CrmDemo };

export function ServicePage() {
  const { slug } = useParams();
  const root = useRef<HTMLElement>(null);
  const s = services.find((x) => x.slug === slug);

  useLayoutEffect(() => {
    if (!s) return;
    document.title = `${s.label} | RIMOV Technologies`;
    const ctx = gsap.context(() => {
      gsap.matchMedia().add(MQ.motion, () => {
        gsap.from(".inner__title .cut > span", { yPercent: 105, duration: 1, ease: "expo.out", delay: 0.1 });
        gsap.from(".inner__demo", { rotateX: 18, y: 50, opacity: 0, duration: 1.1, ease: "expo.out", delay: 0.25 });
        gsap.utils.toArray<HTMLElement>(".inner__point").forEach((el) =>
          gsap.from(el, { opacity: 0, y: 30, duration: 0.8, scrollTrigger: { trigger: el, start: "top 88%" } }),
        );
      });
    }, root);
    return () => {
      ctx.revert();
      document.title = "RIMOV Technologies — אתרים, חנויות ומערכות בהתאמה אישית";
    };
  }, [s]);

  if (!s) return <NotFound />;
  const Demo = DEMOS[s.demo];
  const others = services.filter((x) => x.slug !== s.slug);

  return (
    <article className="inner" ref={root}>
      <div className="wrap">
        <Link className="inner__back link-u" to={{ pathname: "/", hash: "#services" }}>
          <ArrowRight />
          כל השירותים
        </Link>
        <header className="inner__head">
          <p className="eyebrow">
            <span className="num">{s.num}</span> {s.label}
          </p>
          <h1 className="inner__title inner__title--svc">
            <span className="cut">
              <span>{s.title}</span>
            </span>
          </h1>
          <p className="inner__lede">{s.page.intro}</p>
        </header>
        <div className="inner__demo is-active">
          <Demo />
        </div>
        <ol className="inner__points">
          {s.page.points.map((pt, i) => (
            <li className="inner__point" key={pt.h}>
              <span className="latin">{String(i + 1).padStart(2, "0")}</span>
              <h2>{pt.h}</h2>
              <p>{pt.p}</p>
            </li>
          ))}
        </ol>
        <div className="inner__cta">
          <p>
            אפשר להתחיל רק עם {s.label}, או לחבר {s.slug === "systems" ? "אתר" : "מערכת"} כבר מההתחלה.
          </p>
          <Link className="btn" to={{ pathname: "/", hash: "#contact" }}>
            <span className="btn__label">בואו נדבר</span>
            <span className="btn__icon">
              <ArrowUpRight />
            </span>
          </Link>
        </div>
        <nav className="inner__others" aria-label="שירותים נוספים">
          {others.map((o) => (
            <Link key={o.slug} to={`/services/${o.slug}`}>
              <span className="latin">{o.num}</span>
              {o.label}
              <ArrowUpLeft />
            </Link>
          ))}
        </nav>
      </div>
    </article>
  );
}
