import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Wordmark } from "./Wordmark";
import { Close, Menu } from "./Icons";
import "./Nav.css";

const LINKS = [
  { id: "work", label: "עבודות" },
  { id: "services", label: "שירותים" },
  { id: "process", label: "תהליך" },
  { id: "about", label: "אודות" },
];

export function Nav() {
  const { pathname } = useLocation();
  const [active, setActive] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [onDark, setOnDark] = useState(false);
  const [open, setOpen] = useState(false);
  const menuBtn = useRef<HTMLButtonElement>(null);

  // active section + hide on scroll down / show on scroll up
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setHidden(y > 160 && y > last + 4);
      if (y < last - 4 || y < 160) setHidden(false);
      last = y;
      const probe = window.innerHeight * 0.4;
      let current: string | null = null;
      for (const l of LINKS) {
        const el = document.getElementById(l.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        if (r.top <= probe && r.bottom > probe) current = l.id;
      }
      setActive(current);
      const dark = document.querySelectorAll<HTMLElement>("[data-nav-dark]");
      let isDark = false;
      dark.forEach((d) => {
        const r = d.getBoundingClientRect();
        if (r.top <= 48 && r.bottom > 48) isDark = true;
      });
      setOnDark(isDark);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        menuBtn.current?.focus();
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <header className={`nav ${hidden && !open ? "is-hidden" : ""} ${onDark ? "is-dark" : ""} ${open ? "is-open" : ""}`}>
      <div className="nav__bar">
        <Link to={{ pathname: "/", hash: "#contact" }} className="nav__cta">
          מתחילים פרויקט
        </Link>
        <nav className="nav__links" aria-label="ניווט ראשי">
          {LINKS.map((l) => (
            <Link
              key={l.id}
              to={{ pathname: "/", hash: `#${l.id}` }}
              className={`nav__link ${active === l.id ? "is-active" : ""}`}
              aria-current={active === l.id ? "true" : undefined}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <Link to="/" className="nav__logo" aria-label="RIMOV Technologies — לעמוד הבית">
          <Wordmark title="RIMOV" />
        </Link>
        <button
          ref={menuBtn}
          type="button"
          className="nav__menu"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <Close /> : <Menu />}
          <span className="sr-only">{open ? "סגירת תפריט" : "פתיחת תפריט"}</span>
        </button>
      </div>
      <div id="mobile-menu" className="nav__sheet" hidden={!open}>
        <nav aria-label="ניווט נייד">
          {LINKS.map((l, i) => (
            <Link
              key={l.id}
              to={{ pathname: "/", hash: `#${l.id}` }}
              style={{ ["--i" as string]: i }}
              onClick={() => setOpen(false)}
            >
              <span className="latin">0{i + 1}</span>
              {l.label}
            </Link>
          ))}
          <Link
            to={{ pathname: "/", hash: "#contact" }}
            style={{ ["--i" as string]: LINKS.length }}
            onClick={() => setOpen(false)}
          >
            <span className="latin">05</span>
            מתחילים פרויקט
          </Link>
        </nav>
      </div>
    </header>
  );
}
