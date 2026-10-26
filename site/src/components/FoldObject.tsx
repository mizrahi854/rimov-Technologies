import { useEffect, useRef, useState } from "react";
import type { FoldScene } from "../three/FoldScene";
import { prefersReducedMotion } from "../lib/motion";
import "./FoldObject.css";

type Props = { className?: string; calm?: boolean; label?: string };

/** The RIMOV folded liquid form. Falls back to a static CSS form without WebGL. */
export function FoldObject({ className = "", calm = false, label }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<FoldScene | null>(null);
  const [fallback, setFallback] = useState(false);
  const calmRef = useRef(calm);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let disposed = false;
    let s: FoldScene | null = null;
    const onMove = (e: PointerEvent) => {
      s?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    // three.js is loaded on demand, in its own chunk, so text and layout never wait for it
    import("../three/FoldScene")
      .then(({ FoldScene, webglAvailable }) => {
        if (disposed) return;
        if (!webglAvailable()) {
          setFallback(true);
          return;
        }
        const small = window.matchMedia("(max-width: 899px)").matches;
        const weak = (navigator.hardwareConcurrency ?? 8) <= 4;
        s = new FoldScene(el, {
          detail: small || weak ? 56 : 110,
          dpr: Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75),
          reducedMotion: prefersReducedMotion(),
        });
        s.setCalm(calmRef.current);
        scene.current = s;
        window.addEventListener("pointermove", onMove, { passive: true });
      })
      .catch(() => !disposed && setFallback(true));
    return () => {
      disposed = true;
      window.removeEventListener("pointermove", onMove);
      s?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    calmRef.current = calm;
    scene.current?.setCalm(calm);
  }, [calm]);

  return (
    <div
      ref={host}
      className={`fold ${fallback ? "fold--fallback" : ""} ${className}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
