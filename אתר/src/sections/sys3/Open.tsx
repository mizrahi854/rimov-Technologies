import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { TLink } from '../../components/Transition'
import { site } from '../../config/site'
import { gsap, prefersReducedMotion } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { isTouch } from '../../lib/film'
import { App, I, useScroll, type AppName } from './kit'

const NevoStage = lazy(() => import('../home/nevo/NevoStage'))

/** The tools that drop into the tray: which app, how it lies once it has settled, and how it falls (when, from which side, spin). */
const TILES: { app: AppName; r: number; at: number; dx: number; spin: number }[] = [
  { app: 'whatsapp', r: -9, at: 0.1, dx: -50, spin: -220 },
  { app: 'calendar', r: 6, at: 0, dx: 26, spin: 160 },
  { app: 'gmail', r: -5, at: 0.24, dx: -20, spin: 250 },
  { app: 'sheets', r: 11, at: 0.15, dx: 64, spin: -170 },
]

/** One tile's fall: gravity, a squash on landing, two smaller hops, and the tray gives a little under every hit. */
function drop(tile: Element, tray: Element, t: (typeof TILES)[number], height: number) {
  const body = gsap.timeline()
    .set(tile, { transformOrigin: '50% 100%' })
    .fromTo(tile, { y: -height, x: t.dx, rotation: t.spin, opacity: 1 }, { y: 0, x: t.dx * 0.25, rotation: t.r > 0 ? 14 : -14, duration: 0.55, ease: 'power2.in' })
    .to(tile, { scaleY: 0.74, scaleX: 1.18, duration: 0.07, ease: 'power2.out' })
    .to(tile, { y: -height * 0.085, x: t.dx * 0.08, scaleY: 1.08, scaleX: 0.95, rotation: t.r > 0 ? -8 : 8, duration: 0.2, ease: 'power2.out' })
    .to(tile, { y: 0, x: 0, scaleY: 1, scaleX: 1, rotation: 0, duration: 0.19, ease: 'power2.in' })
    .to(tile, { scaleY: 0.9, scaleX: 1.07, duration: 0.05 })
    .to(tile, { y: -height * 0.018, scaleY: 1, scaleX: 1, duration: 0.1, ease: 'power2.out' })
    .to(tile, { y: 0, duration: 0.1, ease: 'power2.in' })
  return gsap.timeline().add(body, 0)
    .to(tray, { y: 7, rotation: t.dx > 0 ? 3 : -3, duration: 0.07, ease: 'power2.out', overwrite: 'auto' }, 0.55)
    .to(tray, { y: 0, rotation: 0, duration: 0.7, ease: 'elastic.out(1.1,.35)' }, 0.62)
}

/*
  The opening, after the owner's own mockup (1344×756): same light, same places, same sizes. The background is that
  picture itself with the words and windows taken out. NEVO peeks from the bottom edge, the scroll brings it to full
  size, and there it plays by itself, exactly like on the home page.
*/
export function Open() {
  const root = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  // the words and the light come first; the demo follows as soon as the page is on screen
  const [demo, setDemo] = useState(false)
  useEffect(() => { const t = setTimeout(() => setDemo(true), 350); return () => clearTimeout(t) }, [])
  // arriving: the light turns into place, the words rise, and the tools fall from the top of the screen into the tray
  useGsap(root, () => {
    if (prefersReducedMotion()) return
    const q = gsap.utils.selector(root)
    const tiles = q('.op-t > span') as HTMLElement[], tray = q('.op-tray')[0]
    // hidden tiles would flash for a frame before their fall starts
    gsap.set(tiles, { opacity: 0 })
    const fall = gsap.timeline({ delay: 0.45 })
    TILES.forEach((t, i) => fall.add(drop(tiles[i], tray, t, Math.max(300, tray.getBoundingClientRect().top + scrollY + 60)), t.at))
    // the mouse, or a tap, makes a tile hop
    const hop = (e: Event) => {
      const k = tiles.findIndex((el) => el.parentElement === e.currentTarget)
      if (!fall.isActive() && !gsap.isTweening(tiles[k])) drop(tiles[k], tray, { ...TILES[k], dx: 0, spin: k % 2 ? 40 : -40 }, 46)
    }
    tiles.forEach((el) => el.parentElement!.addEventListener('pointerenter', hop))
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from(q('.op-sky b'), { scale: 1.22, rotate: -7, duration: 1.8 }, 0)
      .from(q('.op-h span i'), { yPercent: 112, duration: 1.1, stagger: 0.1 }, 0.08)
      .from(q('.op-pill'), { scaleX: 0.3, duration: 0.8 }, 0.2)
  })
  // leaving, with a mouse: the tools fall out of the tray and the words part. Under a finger the page simply scrolls.
  useScroll(root, (reel, $, film, el) => {
    if (isTouch()) return film(track.current!, (tl) => { tl.from($('.op-win'), { y: 60, scale: 0.95, duration: 1, ease: 'expo.out', clearProps: 'transform' }) }, { at: 0.05 })
    const out = reel(el, 'top top', () => `+=${innerHeight * 0.95}`, true)
    out.fromTo($('.op-sky i'), { scale: 1, rotate: 0 }, { scale: 1.5, rotate: 9, duration: 1, ease: 'none' }, 0)
      .to($('.op-t'), { x: (i) => [-150, -60, 80, 170][i], y: (i) => [260, 340, 300, 240][i], rotate: (i) => [-190, 120, -140, 170][i], duration: 0.9, stagger: 0.04, ease: 'power1.in' }, 0)
      .to($('.op-h span')[0], { xPercent: 26, duration: 0.8, ease: 'power1.in' }, 0.05)
      .to($('.op-h span')[1], { xPercent: -22, duration: 0.8, ease: 'power1.in' }, 0.05)
      .to($('.op-h'), { scale: 0.82, autoAlpha: 0, duration: 0.55, ease: 'none' }, 0.25)
      .to($('.op-chip, .op-p, .op-copy .y-btns, .op-more'), { y: -70, autoAlpha: 0, duration: 0.4, stagger: 0.04, ease: 'none' }, 0.1)
    reel(track.current!, 'top 96%', 'top top').fromTo($('.op-win'), { scale: 0.72, rotateX: 26 }, { scale: 1, rotateX: 0, duration: 1, ease: 'none' })
  })
  return (
    <section className="op" ref={root} aria-labelledby="op-t">
      <div className="op-sky" aria-hidden="true"><i><b /></i></div>
      <div className="op-copy">
        <p className="op-chip"><I n="spark" s={1.7} />פיתוח מערכות בהתאמה אישית</p>
        <h1 className="op-h" id="op-t">
          <span><i>המערכת שלכם.</i></span>{' '}
          <span><i>בדיוק כמו שדמיינתם.</i><em className="op-pill" aria-hidden="true"><s className="op-tray" />{TILES.map((t, i) => <b key={t.app} className="op-t" style={{ ['--i' as string]: i, ['--r' as string]: `${t.r}deg` }}><span><App n={t.app} /></span></b>)}</em></span>
        </h1>
        <p className="op-p">אנחנו מאפיינים, מעצבים ומפתחים מערכות חכמות שמותאמות לעסק שלכם, לתהליכי העבודה שלכם ולדרך שבה אתם רוצים לצמוח.</p>
        <div className="y-btns">
          <a className="y-btn" href={site.whatsapp} target="_blank" rel="noopener noreferrer">בואו נבנה את המערכת שלכם</a>
          <TLink to="/systems#builds" className="y-btn y-btn--soft">גלו את היכולות שלנו</TLink>
        </div>
        <p className="op-more" aria-hidden="true">גללו למטה לעוד<I n="arrow" s={1.8} /></p>
      </div>
      <div className="op-track" ref={track}>
        <div className="op-stick"><div className="op-win nv-fit">{demo && <Suspense fallback={null}><NevoStage /></Suspense>}</div></div>
      </div>
      <p className="y-note op-note">NEVO היא מערכת הדגמה של רימוב. השמות והמספרים בה לדוגמה בלבד. <TLink to="/demo">לנסות דמו בעצמכם</TLink></p>
    </section>
  )
}
