import { useEffect, useRef, useState } from "react";
import { FoldScene, webglAvailable } from "../three/FoldScene";
import { prefersReducedMotion } from "../lib/motion";
import "./FoldObject.css";

type Props = { className?: string; calm?: boolean; label?: string };

/** The RIMOV folded liquid form. Falls back to a static CSS form without WebGL. */
export function FoldObject({ className = "", calm = false, label }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<FoldScene | null>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!webglAvailable()) {
      setFallback(true);
      return;
    }
    const small = window.matchMedia("(max-width: 899px)").matches;
    const weak = (navigator.hardwareConcurrency ?? 8) <= 4;
    let s: FoldScene;
    try {
      s = new FoldScene(el, {
        detail: small || weak ? 56 : 110,
        dpr: Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75),
        reducedMotion: prefersReducedMotion(),
      });
    } catch {
      setFallback(true);
      return;
    }
    scene.current = s;
    const onMove = (e: PointerEvent) => {
      s.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      s.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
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
