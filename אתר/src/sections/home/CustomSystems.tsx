import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowLeft } from '../../components/Icons'
import { LiquidCta } from '../../components/LiquidCta'
import { TLink, scrollToHash } from '../../components/Transition'
import '../../styles/nevo-section.css'

const NevoStage = lazy(() => import('./nevo/NevoStage'))

/*
  Custom business systems, shown by NEVO: a demo product that works in front of the visitor.
  The stage (markup, styles, timeline) is its own chunk, fetched when the section is about one screen away;
  its height is reserved in CSS so nothing below it moves.
*/
export function CustomSystems() {
  const box = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect() } }, { rootMargin: '900px 0px' })
    io.observe(box.current!)
    return () => io.disconnect()
  }, [])

  return (
    <section className="h2s nvs" id="systems-home" aria-labelledby="nvs-title" data-noflow>
      <div className="wrap">
        <header className="shd shd--center nvs__head">
          <h2 className="shd__title" id="nvs-title" data-rv="title">העסק שלכם. <strong>המערכת שלכם.</strong></h2>
          <p className="shd__text" data-rv="text">אנחנו מאפיינים, מעצבים ומפתחים מערכות תוכנה שנבנות סביב הדרך שבה העסק שלכם עובד. מניהול לקוחות ומכירות ועד אוטומציות, בינה מלאכותית ותהליכים עסקיים מורכבים.</p>
          <div className="nvs__acts" data-rv="text">
            <LiquidCta tone="dark" onClick={() => scrollToHash('#contact')}>בואו נבנה את המערכת שלכם</LiquidCta>
            <TLink to="/systems" className="shd__link nvs__more">לכל פתרונות התוכנה<ArrowLeft /></TLink>
          </div>
        </header>
      </div>
      <div className="nvs__stage" ref={box}>{near && <Suspense fallback={null}><NevoStage /></Suspense>}</div>
      <p className="nvs__note">NEVO היא מערכת הדגמה המציגה את יכולות הפיתוח שלנו.</p>
    </section>
  )
}
