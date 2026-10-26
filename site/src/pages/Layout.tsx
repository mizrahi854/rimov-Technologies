import { useEffect, useLayoutEffect } from "react";
import { Outlet, ScrollRestoration, useLocation } from "react-router-dom";
import { Nav } from "../components/Nav";
import { Footer } from "../components/Footer";
import { ScrollTrigger } from "../lib/motion";

export function Layout() {
  const { pathname } = useLocation();

  // pinned sections add spacer height; measure them before the router restores scroll
  useLayoutEffect(() => {
    ScrollTrigger.refresh();
  }, [pathname]);

  // a direct load of /#section: the browser tried before the page existed, so try again
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    const t = window.setTimeout(() => {
      ScrollTrigger.refresh();
      document.getElementById(decodeURIComponent(id))?.scrollIntoView({ block: "start" });
    }, 120);
    return () => window.clearTimeout(t);
  }, []);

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
      {/* back from a project lands where you left the page; new pages and #anchors start in the right place */}
      <ScrollRestoration />
    </>
  );
}
