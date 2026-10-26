import { useEffect, useRef, useState } from "react";
import type { LiquidScene } from "../three/LiquidScene";
import { prefersReducedMotion } from "../lib/motion";
import "./FoldObject.css";

type Props = { className?: string; calm?: boolean; label?: string; src?: string };

/**
 * The approved RIMOV liquid form. The image is drawn through a WebGL fluid field so it
 * breathes and smears under the pointer; without WebGL (or with reduced motion) it is
 * the same image, still.
 */
export function FoldObject({ className = "", calm = false, label, src = "/hero/fold.png" }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<LiquidScene | null>(null);
  const calmRef = useRef(calm);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = host.current;
    if (!el || prefersReducedMotion()) return;
    let disposed = false;
    let s: LiquidScene | null = null;
    const onMove = (e: PointerEvent) => s?.setPointer(e.clientX, e.clientY);
    import("../three/LiquidScene")
      .then(({ LiquidScene, webglAvailable }) => {
        if (disposed || !webglAvailable()) return;
        const small = window.matchMedia("(max-width: 899px)").matches;
        s = new LiquidScene(
          el,
          { src, dpr: Math.min(window.devicePixelRatio || 1, small ? 1.5 : 2), reducedMotion: false, simSize: small ? 96 : 160 },
          () => !disposed && setLive(true),
        );
        s.setCalm(calmRef.current);
        scene.current = s;
        window.addEventListener("pointermove", onMove, { passive: true });
      })
      .catch(() => {});
    return () => {
      disposed = true;
      window.removeEventListener("pointermove", onMove);
      s?.dispose();
      scene.current = null;
    };
  }, [src]);

  useEffect(() => {
    calmRef.current = calm;
    scene.current?.setCalm(calm);
  }, [calm]);

  return (
    <div
      ref={host}
      className={`fold ${live ? "is-live" : ""} ${className}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <img className="fold__still" src={src} alt="" draggable={false} />
    </div>
  );
}
