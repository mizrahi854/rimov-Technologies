# RIMOV Technologies — website

React 19 + TypeScript + Vite, React Router, GSAP/ScrollTrigger. Hebrew-first, RTL.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build → dist/
npm run preview    # serve dist/
npm test           # catalog rules (node --test)
```

SPA fallback for hosting is included (`public/_redirects` for Netlify, `vercel.json` for Vercel).

## Routes

| Route | Content |
|---|---|
| `/` | Hero → cinematic transition → Selected work → Services → CRM demo → Connected channels → Capabilities → Process → About → Reasons → FAQ → Contact → Footer |
| `/systems` | Built on enigma.jetdomains.co.il's home-page composition: hero with layered UI cards → four pain points → before/after slider → dark systems map with 5 tabbed demo systems → catalog of built systems → pinned process ring → usage scenarios → FAQ → CTA → footer contact |
| `/websites` | Website & landing-page service page with the two real projects |
| `/ecommerce` | Online-store service page (illustrative previews, marked as such) |
| `/work` | Both real projects: home view, alternate view, mobile view |

## Things to configure (nothing here is invented)

- **Contact form backend** — `src/config/site.ts` → `contactEndpoint`, or env `VITE_CONTACT_ENDPOINT`.
  The form POSTs JSON `{ name, phone, email, message }` and only shows success on a 2xx response.
  While empty, submitting shows an honest "not connected" notice.
- **Phone / email / WhatsApp / social URLs** — `src/config/site.ts`. Empty values are hidden from the UI.
- **Open Graph** — `index.html` has empty `og:image` and `og:url` placeholders.
- **Portfolio slots** — `src/data/projects.ts`. Slots 3–4 are alternate views of projects 1–2;
  repoint a slot to a new project/screenshot without touching components.

- **Systems catalog (/systems, "מערכות שכבר בנינו")** — `src/data/systems-catalog.ts`. There is no CMS, so this file is the
  single source: add an object to `SYSTEMS_CATALOG` (copy `EXAMPLE_ENTRY`), put the cover in `public/media/systems/`,
  set `status: 'published'`. `draft` items, unapproved links (`linkApproved`) and non-public URLs never render.
  An empty category shows a labelled sample illustration. `npm test` checks the catalog rules.

## Assets

- `public/media/brand/sculpture.*` — silver sculpture extracted from the approved hero mockup (696×716, the full resolution available in that mockup). A higher-resolution master would sharpen it on retina screens.
- `src/assets/wordmark.ts` — vector trace of the supplied RIMOV logo PNG. Replace with the original vector file when available.
- `public/media/work/*` — screenshots captured from the live sites (1440×900 desktop, 390×844 mobile) on 2026-10-27, AVIF + WebP.
- Process illustrations are rebuilt in HTML/CSS from the supplied flat process screenshot (no separate source files were provided).
- Service visuals (browser, phone, score card) are original HTML/CSS substitutes; the reference video's source images were not available.

## Motion

- Desktop (≥1024px, motion allowed): pinned hero→work scene, pinned services deck, pinned horizontal process.
- Tablet/mobile: no pinning, short scroll-linked tilts and entrance reveals; swipe carousel for work.
- `prefers-reduced-motion`: fully static layout, everything visible, no pins.
- All triggers are scoped with `gsap.context` and reverted on route change (`src/lib/useGsap.ts`).
