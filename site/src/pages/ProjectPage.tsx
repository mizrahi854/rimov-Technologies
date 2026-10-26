import { useLayoutEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { projects } from "../data/content";
import { DeviceCluster } from "../components/Mockups";
import { ArrowRight, ArrowUpLeft } from "../components/Icons";
import { gsap, MQ } from "../lib/motion";
import { NotFound } from "./NotFound";
import "./Inner.css";

export function ProjectPage() {
  const { slug } = useParams();
  const root = useRef<HTMLElement>(null);
  const index = projects.findIndex((p) => p.slug === slug);
  const p = projects[index];

  useLayoutEffect(() => {
    if (!p) return;
    document.title = `${p.title} · קונספט | RIMOV Technologies`;
    const ctx = gsap.context(() => {
      gsap.matchMedia().add(MQ.motion, () => {
        gsap.from(".inner__title .cut > span", { yPercent: 105, duration: 1, ease: "expo.out", delay: 0.2 });
        gsap.from(".inner__fade", { opacity: 0, y: 20, stagger: 0.08, duration: 0.8, delay: 0.35 });
      });
    }, root);
    return () => {
      ctx.revert();
      document.title = "RIMOV Technologies — אתרים, חנויות ומערכות בהתאמה אישית";
    };
  }, [p]);

  if (!p) return <NotFound />;
  const next = projects[(index + 1) % projects.length];

  return (
    <article className="inner" ref={root}>
      <div className="wrap">
        <Link className="inner__back link-u" to={{ pathname: "/", hash: "#work" }}>
          <ArrowRight />
          חזרה לעבודות
        </Link>
        <header className="inner__head">
          <div className="inner__tags inner__fade">
            <span className="tag tag--concept">קונספט</span>
            <span className="tag">{p.field}</span>
            <span className="tag">{p.solution}</span>
          </div>
          <h1 className="inner__title">
            <span className="cut">
              <span>{p.title}</span>
            </span>
          </h1>
        </header>
        <div className={`inner__visual tone-${p.tone}`}>
          <DeviceCluster project={p} vtName="project-visual" />
        </div>
        <div className="inner__body">
          <div className="inner__fade">
            <h2 className="inner__h2">מה בנינו</h2>
            <p className="inner__lede">{p.summary}</p>
          </div>
          <ul className="inner__list inner__fade">
            {p.built.map((b, i) => (
              <li key={b}>
                <span className="latin">{String(i + 1).padStart(2, "0")}</span>
                {b}
              </li>
            ))}
          </ul>
        </div>
        <p className="inner__note">
          זהו פרויקט קונספט של RIMOV, שנבנה כדי להדגים סוג פתרון. הוא אינו עבודה עבור לקוח קיים.
        </p>
        <Link className="inner__next" to={`/work/${next.slug}`} viewTransition>
          <span className="inner__next-l">לפרויקט הבא</span>
          <span className="inner__next-t">{next.title}</span>
          <ArrowUpLeft />
        </Link>
      </div>
    </article>
  );
}
