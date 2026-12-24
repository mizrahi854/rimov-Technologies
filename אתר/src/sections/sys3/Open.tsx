import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { TLink } from '../../components/Transition'
import { site } from '../../config/site'
import { gsap, prefersReducedMotion } from '../../lib/gsap'
import { useGsap } from '../../lib/useGsap'
import { I, useScroll } from './kit'

const NevoStage = lazy(() => import('../home/nevo/NevoStage'))

/** The three marks of the mockup: a folded leaf, a cut gem and a pair of waves. Drawn upright; the tile turns, they do not. */
const MARKS = [
  <svg viewBox="353 118 264 264"><defs><linearGradient id="op-g0" x1="400" y1="215" x2="540" y2="350" gradientUnits="userSpaceOnUse"><stop stopColor="#0f9150" /><stop offset=".55" stopColor="#1aa75b" /><stop offset="1" stopColor="#14b062" /></linearGradient></defs><path fill="url(#op-g0)" d="M405 219q4-4 11-4h146q24 0 18 22l-26 88q-10 28-39 22-46-12-89-40l16-33 45 25q10 4 16-6l40-62-98 21q-12 3-17 14l-15 36-34-22q8-34 26-61z" /></svg>,
  <svg viewBox="661 364 252 252"><defs><linearGradient id="op-g1" x1="770" y1="405" x2="800" y2="572" gradientUnits="userSpaceOnUse"><stop stopColor="#6a57de" /><stop offset="1" stopColor="#2c1c9e" /></linearGradient></defs><g fill="url(#op-g1)" stroke="url(#op-g1)" strokeWidth="4" strokeLinejoin="round"><path d="M767 408 792 423 735 523 717 487z" /><path d="M799 427 840 451q8 5 10 14l4 24-46 79-58-33 16-34 8 27q38-22 38-56-1-18-13-45z" /></g></svg>,
  <svg viewBox="382 591 216 216"><defs><linearGradient id="op-g2" x1="480" y1="630" x2="480" y2="768" gradientUnits="userSpaceOnUse"><stop stopColor="#5bb8ff" /><stop offset=".5" stopColor="#2394f7" /><stop offset="1" stopColor="#0d63e4" /></linearGradient></defs><path fill="none" stroke="url(#op-g2)" strokeWidth="25" strokeLinecap="round" d="M433 685c38 2 68-8 74-43M546 713c-38-4-66 8-72 43" /></svg>,
]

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
  // arriving: the light turns into place, the words rise, the three tools drop onto the pill
  useGsap(root, () => {
    if (prefersReducedMotion()) return
    const q = gsap.utils.selector(root)
    gsap.timeline({ defaults: { ease: 'expo.out' } })
      .from(q('.op-sky b'), { scale: 1.22, rotate: -7, duration: 1.8 }, 0)
      .from(q('.op-h span i'), { yPercent: 112, duration: 1.1, stagger: 0.1 }, 0.08)
      .from(q('.op-pill'), { scaleX: 0.3, duration: 1 }, 0.3)
      .from(q('.op-t > *'), { y: -150, rotate: (i) => [60, -80, 50][i], duration: 0.95, stagger: 0.09, ease: 'back.out(1.5)' }, 0.4)
  })
  useScroll(root, (reel, $, el) => {
    const out = reel(el, 'top top', () => `+=${innerHeight * 0.95}`, true)
    out.fromTo($('.op-sky i'), { scale: 1, rotate: 0 }, { scale: 1.5, rotate: 9, duration: 1, ease: 'none' }, 0)
      .to($('.op-t'), { x: (i) => [90, -70, -150][i], y: (i) => [230, 330, 280][i], rotate: (i) => [150, -190, 130][i], duration: 0.9, stagger: 0.04, ease: 'power1.in' }, 0)
      .to($('.op-h span')[0], { xPercent: 26, duration: 0.8, ease: 'power1.in' }, 0.05)
      .to($('.op-h span')[1], { xPercent: -22, duration: 0.8, ease: 'power1.in' }, 0.05)
      .to($('.op-h'), { scale: 0.82, autoAlpha: 0, duration: 0.55, ease: 'none' }, 0.25)
      .to($('.op-chip, .op-p, .op-copy .y-btns, .op-more'), { y: -70, autoAlpha: 0, duration: 0.4, stagger: 0.04, ease: 'none' }, 0.1)
    reel(track.current!, 'top 96%', 'top top').fromTo($('.op-win'), { scale: innerWidth < 680 ? 0.94 : 0.72, rotateX: 26 }, { scale: 1, rotateX: 0, duration: 1, ease: 'none' })
  })
  return (
    <section className="op" ref={root} aria-labelledby="op-t">
      <div className="op-sky" aria-hidden="true"><i><b /></i></div>
      <div className="op-copy">
        <p className="op-chip"><I n="spark" s={1.7} />פיתוח מערכות בהתאמה אישית</p>
        <h1 className="op-h" id="op-t">
          <span><i>המערכת שלכם.</i></span>{' '}
          <span><i>בדיוק כמו שדמיינתם.</i><em className="op-pill" aria-hidden="true">{MARKS.map((m, i) => <b key={i} className={`op-t op-t--${i}`}><span>{m}</span></b>)}</em></span>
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
