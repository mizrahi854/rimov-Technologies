import { Link } from "react-router-dom";
import { Wordmark } from "./Wordmark";
import { services } from "../data/content";
import "./Footer.css";

export function Footer() {
  return (
    <footer className="foot on-dark" data-nav-dark>
      <div className="foot__inner wrap">
        <div className="foot__cols">
          <div>
            <p className="foot__h">ניווט</p>
            <Link to={{ pathname: "/", hash: "#work" }}>עבודות</Link>
            <Link to={{ pathname: "/", hash: "#services" }}>שירותים</Link>
            <Link to={{ pathname: "/", hash: "#process" }}>תהליך</Link>
            <Link to={{ pathname: "/", hash: "#about" }}>אודות</Link>
          </div>
          <div>
            <p className="foot__h">שירותים</p>
            {services.map((s) => (
              <Link key={s.slug} to={`/services/${s.slug}`}>
                {s.label}
              </Link>
            ))}
          </div>
          <div className="foot__cta">
            <p className="foot__h">מתחילים?</p>
            <Link className="foot__big" to={{ pathname: "/", hash: "#contact" }}>
              בואו נדבר
            </Link>
          </div>
        </div>
        <div className="foot__mark">
          <Wordmark withTech />
        </div>
        <div className="foot__base">
          <span>
            © {new Date().getFullYear()} <span className="ltr">RIMOV Technologies</span>
          </span>
          <a href="#main" className="foot__top">
            חזרה למעלה
          </a>
        </div>
      </div>
    </footer>
  );
}
