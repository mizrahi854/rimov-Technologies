'use client';

import { useEffect, type RefObject } from 'react';

/**
 * Liquid glass: bends what is behind the element near its edges, the way a thick piece of glass does.
 * Chromium can run an SVG displacement as a backdrop filter; every other browser keeps the frosted CSS version.
 */
export function useLens(ref: RefObject<HTMLElement | null>, id: string) {
  useEffect(() => {
    const el = ref.current;
    if (!el || !('chrome' in window) || matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('style', 'position:absolute;width:0;height:0');
    svg.setAttribute('aria-hidden', 'true');
    document.body.appendChild(svg);
    const draw = () => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
      if (!w || !h) return;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      if (!g) return;
      const img = g.createImageData(w, h);
      const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, h / 2), rim = Math.min(20, h / 2.4);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        // distance to the rounded edge, and the direction pointing out of it
        const qx = Math.abs(x + 0.5 - w / 2) - (w / 2 - r), qy = Math.abs(y + 0.5 - h / 2) - (h / 2 - r);
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
        const depth = r - len - Math.min(Math.max(qx, qy), 0);
        const k = Math.max(0, 1 - depth / rim) ** 2;
        const nx = len ? ox / len : qx > qy ? 1 : 0, ny = len ? oy / len : qx > qy ? 0 : 1;
        const i = (y * w + x) * 4;
        img.data[i] = 128 - Math.sign(x - w / 2) * nx * k * 127;
        img.data[i + 1] = 128 - Math.sign(y - h / 2) * ny * k * 127;
        img.data[i + 2] = 128; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      svg.innerHTML = `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${c.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m"/><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feDisplacementMap in="b" in2="m" scale="44" xChannelSelector="R" yChannelSelector="G"/></filter>`;
      el.style.setProperty('--lens', `url(#${id}) saturate(1.7)`);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(el);
    return () => { ro.disconnect(); svg.remove(); el.style.removeProperty('--lens'); };
  }, [ref, id]);
}
