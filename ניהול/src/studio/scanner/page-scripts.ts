/**
 * Functions that run INSIDE the scanned page (serialised by Playwright). They must not
 * reference anything from this module's scope.
 */

/** Hides consent/cookie overlays, makes lazy media load, then scrolls the whole page once. */
export async function prepareInPage(): Promise<{ height: number }> {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  // Cookie / consent / chat overlays cover the design in a screenshot.
  const overlay = /cookie|consent|gdpr|onetrust|cookiebot|usercentrics|cmp-|cc-window|truste|didomi|intercom|drift|crisp|tawk|hubspot-messages|zendesk|livechat/i;
  const hideOverlays = () => {
    for (const el of Array.from(document.querySelectorAll<HTMLElement>('body *'))) {
      const id = `${el.id} ${typeof el.className === 'string' ? el.className : ''}`;
      const pos = getComputedStyle(el).position;
      if (pos !== 'fixed' && pos !== 'sticky') continue;
      if (overlay.test(id)) { el.style.setProperty('display', 'none', 'important'); continue; }
      // Consent boxes with custom class names: a fixed block that talks about cookies.
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.height < window.innerHeight * 0.7 && r.width < window.innerWidth * 0.98 && /עוגיות|קוקיז|cookies?\b|consent|gdpr/i.test((el.textContent || '').slice(0, 400))) {
        el.style.setProperty('display', 'none', 'important');
      }
    }
  };

  document.documentElement.style.scrollBehavior = 'auto';
  document.body.style.scrollBehavior = 'auto';
  for (const img of Array.from(document.images)) {
    if (img.loading === 'lazy') img.loading = 'eager';
    if (img.dataset && img.dataset.src && !img.src) img.src = img.dataset.src;
  }

  const total = () => Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
  const step = Math.max(200, Math.round(window.innerHeight * 0.7));
  let y = 0;
  let guard = 0;
  while (y < total() && guard < 60 && y < 40000) {
    window.scrollTo(0, y);
    await sleep(190);
    y += step;
    guard++;
  }
  window.scrollTo(0, total());
  await sleep(350);

  // Wait (bounded) for images that are still loading.
  const pending = Array.from(document.images).filter((i) => !i.complete);
  await Promise.race([
    Promise.all(pending.map((i) => new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))),
    sleep(4500),
  ]);
  try {
    await Promise.race([document.fonts.ready, sleep(3000)]);
  } catch { /* ignore */ }

  hideOverlays();
  window.scrollTo(0, 0);
  await sleep(500);
  hideOverlays();
  return { height: total() };
}

export interface RawSection {
  y: number;
  h: number;
  label: string;
  tag: string;
  imgArea: number;
  textLen: number;
  heading: boolean;
  footer: boolean;
  nav: boolean;
}

/** Finds the page's main blocks: each is a full-width block of the page that reads as one section. */
export function detectSectionsInPage(): { pageHeight: number; sections: RawSection[] } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const sy = window.scrollY;
  const pageHeight = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'LINK', 'META', 'TEMPLATE', 'BR', 'HR']);

  const visible = (el: HTMLElement) => {
    const cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && parseFloat(cs.opacity) > 0.05;
  };
  const box = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top + sy, w: r.width, h: r.height };
  };
  const bigKids = (el: HTMLElement) => {
    let n = 0;
    let sum = 0;
    for (const c of Array.from(el.children) as HTMLElement[]) {
      if (SKIP.has(c.tagName) || !visible(c)) continue;
      const b = box(c);
      if (b.w >= vw * 0.6 && b.h >= 120) {
        n++;
        sum += b.h;
      }
    }
    return { n, sum };
  };

  const found: { el: HTMLElement; y: number; h: number }[] = [];
  const walk = (parent: HTMLElement, depth: number) => {
    for (const c of Array.from(parent.children) as HTMLElement[]) {
      if (SKIP.has(c.tagName) || !visible(c)) continue;
      const cs = getComputedStyle(c);
      if (cs.position === 'fixed') continue;
      const b = box(c);
      if (b.w < vw * 0.6 || b.h < 110) continue;
      const kids = bigKids(c);
      const single = c.children.length === 1 && box(c.children[0] as HTMLElement).h >= b.h * 0.9;
      const tooBig = b.h > vh * 2.4;
      const container = b.h > vh * 1.15 && kids.n >= 2 && kids.sum >= b.h * 0.7;
      if (depth < 7 && (single || ((tooBig || container) && kids.n >= 1))) {
        walk(c, depth + 1);
        continue;
      }
      found.push({ el: c, y: b.y, h: b.h });
    }
  };
  walk(document.body, 0);

  const text = (el: HTMLElement) => (el.innerText || '').replace(/\s+/g, ' ').trim();
  const sections: RawSection[] = found
    .sort((a, b) => a.y - b.y)
    .map(({ el, y, h }) => {
      const b = box(el);
      let media = 0;
      const add = (n: HTMLElement) => {
        const r = n.getBoundingClientRect();
        if (r.width < 60 || r.height < 60) return;
        const ix = Math.max(0, Math.min(r.right, b.x + b.w) - Math.max(r.left, b.x));
        const iy = Math.max(0, Math.min(r.bottom + sy, b.y + b.h) - Math.max(r.top + sy, b.y));
        media += ix * iy;
      };
      for (const n of Array.from(el.querySelectorAll<HTMLElement>('img,video,canvas,picture,svg'))) if (visible(n)) add(n);
      for (const n of Array.from(el.querySelectorAll<HTMLElement>('*')).slice(0, 600)) {
        const bg = getComputedStyle(n).backgroundImage;
        if (bg && bg !== 'none' && /url\(/.test(bg)) add(n);
      }
      const head = el.querySelector('h1,h2,h3');
      const label = (head ? text(head as HTMLElement) : '') || el.getAttribute('aria-label') || el.id || (typeof el.className === 'string' ? el.className.split(/\s+/)[0] : '') || el.tagName.toLowerCase();
      const tag = el.tagName.toLowerCase();
      const links = el.querySelectorAll('a').length;
      const textLen = text(el).length;
      return {
        y: Math.round(y),
        h: Math.round(h),
        label: label.slice(0, 48),
        tag,
        imgArea: Math.min(1, media / Math.max(1, b.w * b.h)),
        textLen,
        heading: !!head,
        footer: tag === 'footer' || el.getAttribute('role') === 'contentinfo' || (y > pageHeight - vh * 1.2 && links > 12),
        nav: (tag === 'header' || tag === 'nav') && h < 260,
      };
    });
  return { pageHeight, sections };
}

export function collectLinksInPage(): { href: string; label: string }[] {
  const out = new Map<string, string>();
  const here = location.origin;
  for (const a of Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href]'))) {
    try {
      const u = new URL(a.href, location.href);
      if (u.origin !== here) continue;
      if (!/^https?:$/.test(u.protocol)) continue;
      if (/\.(pdf|zip|jpg|jpeg|png|webp|svg|mp4|docx?|xlsx?)$/i.test(u.pathname)) continue;
      const path = u.pathname.replace(/\/+$/, '') || '/';
      if (path === (location.pathname.replace(/\/+$/, '') || '/')) continue;
      const label = (a.innerText || a.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      const key = u.origin + path;
      if (!out.has(key)) out.set(key, label || path);
    } catch { /* ignore */ }
  }
  return Array.from(out, ([href, label]) => ({ href, label })).slice(0, 14);
}

/**
 * Accepts a cookie / consent banner the way a visitor would, so the page is shown in its real state
 * (leftovers are hidden afterwards by prepareInPage). Only buttons inside a fixed/sticky box that talks about cookies are clicked.
 * Returns how many were clicked.
 */
export async function acceptConsentInPage(): Promise<number> {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const about = /עוגיות|קוקיז|cookies?\b|consent|gdpr|privacy|פרטיות/i;
  const accept = /^(אישור הכל|אישור הכול|אשר הכל|אשר הכול|אשרו הכל|אשרו הכול|אישור|אשר|אישור וסגירה|מאשר|מאשרים|אני מאשר|אני מסכים|מסכים|הסכמה|קבל הכל|קבל הכול|קבלת הכל|קבלת הכול|קבל|הבנתי|הבנו|סבבה|בסדר|accept all|accept all cookies|accept cookies|accept|allow all|allow all cookies|allow|agree|i agree|agree and close|got it|ok|okay|understood)[.!\s]*$/i;
  const reject = /דחה|דחייה|סרב|בלי|הגדרות|התאמה|התאם|העדפות|ניהול|manage|settings|preferences|customi[sz]e|reject|decline|necessary only|only necessary/i;
  const fixedBoxes = () =>
    Array.from(document.querySelectorAll<HTMLElement>('div,section,aside,dialog,form,[role=dialog],[role=alertdialog]')).filter((el) => {
      const pos = getComputedStyle(el).position;
      if (pos !== 'fixed' && pos !== 'sticky' && pos !== 'absolute') return false;
      const r = el.getBoundingClientRect();
      if (r.width < 160 || r.height < 40 || r.height > window.innerHeight * 0.95) return false;
      return about.test((el.textContent || '').slice(0, 600)) || /cookie|consent|gdpr|cmp|onetrust|cookiebot/i.test(`${el.id} ${typeof el.className === 'string' ? el.className : ''}`);
    });
  let clicked = 0;
  for (let attempt = 0; attempt < 10 && !clicked; attempt++) {
    for (const box of fixedBoxes()) {
      const buttons = Array.from(box.querySelectorAll<HTMLElement>('button,[role=button],a[href="#"],input[type=button],input[type=submit]'));
      const label = (b: HTMLElement) => ((b as HTMLInputElement).value || b.textContent || b.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
      const hit = buttons.find((b) => { const t = label(b); return t.length <= 28 && accept.test(t) && !reject.test(t); });
      if (hit) { hit.click(); clicked++; break; }
    }
    if (!clicked) await sleep(500);
  }
  if (clicked) await sleep(700);
  return clicked;
}
