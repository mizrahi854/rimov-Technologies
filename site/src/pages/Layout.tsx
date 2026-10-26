import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Nav } from "../components/Nav";
import { Footer } from "../components/Footer";
import { ScrollTrigger } from "../lib/motion";

export function Layout() {
  const { pathname, hash } = useLocation();

  // route changes: jump to the hash target, or to the top of the new page
  useEffect(() => {
    const go = () => {
      if (hash) {
        const el = document.getElementById(hash.slice(1));
        if (el) {
          el.scrollIntoView({ block: "start" });
          return;
        }
      }
      window.scrollTo(0, 0);
    };
    // wait one frame so pinned sections have measured their spacers
    const id = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
      go();
    });
    return () => cancelAnimationFrame(id);
  }, [pathname, hash]);

  return (
    <>
      <a className="skip-link" href="#main">
        דילוג לתוכן
      </a>
      <Nav />
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
