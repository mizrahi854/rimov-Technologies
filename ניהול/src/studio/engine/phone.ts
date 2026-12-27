/**
 * How a site screenshot sits on an iPhone screen (in 390 × 844 points). A site capture has no status bar,
 * so laid edge to edge its header disappears under the island and the rounded corners cut its bottom bar.
 * It gets the room a real phone gives it; a screenshot the user uploaded already has that and is left alone.
 * Used by the server still and by the video preview, so both place it the same way.
 */
export const PHONE = { w: 390, h: 844, top: 50, bottom: 18 };
const SCREEN = PHONE.w / PHONE.h;

export function phoneLayout(iw: number, ih: number, zoom: number) {
  const height = PHONE.h - PHONE.top - PHONE.bottom;
  // one full screen is shown whole (a little narrower); a long capture fills the width and is cut below
  const whole = Math.abs(iw / ih / SCREEN - 1) < 0.05 && zoom <= 1;
  const width = whole ? Math.round(height * SCREEN) : PHONE.w;
  return { left: Math.floor((PHONE.w - width) / 2), top: PHONE.top, width, height, aspect: whole ? SCREEN : width / height };
}

// "9:41" drawn as strokes: the server has no fonts to rely on
const TIME = 'M41 21.5a4 4 0 1 0 0 8a4 4 0 0 0 0-8M45 25.5c0 6-2 9-7 9M50 25v.1M50 32v.1M61 34V21l-7 9.5h9.5M68 24l4-3v13';

/** Time, signal, battery and the home bar, in black or white by what is behind each. */
export function phoneChrome(topIsDark: boolean, bottomIsDark: boolean) {
  const t = topIsDark ? '#fff' : '#0b0b0c';
  const b = bottomIsDark ? '#fff' : '#0b0b0c';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" width="1170" height="2532">`
    + `<path d="${TIME}" fill="none" stroke="${t}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<g fill="${t}"><rect x="291" y="30" width="3.2" height="4" rx="1"/><rect x="296" y="28" width="3.2" height="6" rx="1"/><rect x="301" y="25.5" width="3.2" height="8.5" rx="1"/><rect x="306" y="23" width="3.2" height="11" rx="1"/>`
    + `<rect x="325" y="23" width="23" height="11.5" rx="3.5"/><rect x="349.5" y="26.5" width="1.8" height="4.5" rx=".9"/></g>`
    + `<rect x="128" y="832" width="134" height="5" rx="2.5" fill="${b}"/></svg>`;
}
