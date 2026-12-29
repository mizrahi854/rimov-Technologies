import { useLayoutEffect, useRef } from 'react'
import { usePageMeta } from '../lib/meta'
import { Lap } from '../components/Lap'
import { Picture } from '../components/Picture'
import { LiquidCta, LiquidFilter } from '../components/LiquidCta'
import { scrollToHash } from '../components/Transition'
import { scrollScenes } from '../sections/home/scrollScenes'
import { Packages } from '../sections/packages/Packages'
import { FaqGlass } from '../sections/home/FaqGlass'
import '../styles/home.css'
import '../styles/glass.css'
import '../styles/home-v2.css'
import '../styles/home-final.css'
import '../styles/websites.css'

const WEB_FAQ = [
  { q: 'מה ההבדל בין שלוש החבילות?', a: 'ESSENTIAL היא דף נחיתה מקצועי בלי מערכת ניהול תוכן. ADVANCED היא אתר תדמית מרובה עמודים עם מערכת ניהול תוכן עצמאית. 360 מוסיפה מערכת ניהול מותאמת, כלי Google, קידום טכני, מדידה ואסטרטגיית נוכחות דיגיטלית.' },
  { q: 'אתם מבטיחים מקום ראשון בגוגל או הופעה בתשובות של AI?', a: 'לא. אפשר לבנות את התשתית הנכונה, לכתוב תוכן טוב ולמדוד, אבל הדירוג בגוגל והבחירה של מנועי ה־AI תלויים בגורמים שאינם בשליטתנו.' },
  { q: 'אוכל לעדכן את האתר בעצמי?', a: 'ב־ADVANCED וב־360 כן: תמונות, תכנים ופרויקטים מתעדכנים ממערכת ניהול. ESSENTIAL לא כוללת מערכת ניהול תוכן, ועדכונים בה נעשים על ידינו בהתאם למסלול.' },
  { q: 'האם אפשר לחבר את הטפסים למערכת שלי?', a: 'ברוב המקרים כן. בודקים באיזו מערכת אתם משתמשים ומה היא מאפשרת, ומגדירים את החיבור כחלק מהפרויקט.' },
]

/* /websites: the promise over two sites we built, then the packages, how one pays, the ongoing service and questions. */
export default function Websites() {
  usePageMeta(
    'בניית אתרים ודפי נחיתה לעסקים: החבילות | רימוב טכנולוגיה',
    'שלוש חבילות לבניית אתרים: דף נחיתה, אתר תדמית עם מערכת ניהול תוכן ומעטפת דיגיטלית מלאה. עיצוב אישי, התאמה למובייל ומסלולי תשלום לבחירה.',
  )
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => scrollScenes(root.current!), [])
  return (
    <div className="home2" data-noflow ref={root}>
      <LiquidFilter />
      <section className="wb" aria-labelledby="wb-title">
        <div className="wrap">
          <h1 className="wb__h" id="wb-title" data-rv="title">אתר שמציג את העסק <strong>כמו שמגיע לו.</strong></h1>
          <p className="wb__lead" data-rv="text">דפי נחיתה ואתרי תדמית שמעוצבים סביב המותג שלכם, ובנויים כדי שלקוחות יבינו מהר מה אתם מציעים ויפנו אליכם.</p>
          <div className="wb__cta" data-rv="text"><LiquidCta tone="dark" onClick={() => scrollToHash('#plans')}>לחבילות האתרים</LiquidCta></div>
          <div className="wb__stage" data-rv="visual">
            <figure className="wb__desk"><Picture base="/media/work/tkhelet-1" small sizes="(max-width: 760px) 92vw, 920px" alt="האתר של תכלת הנדסה" width={1440} height={900} eager /></figure>
            <figure className="wb__desk wb__desk--2"><Picture base="/media/work/malachim-1" small sizes="420px" alt="האתר של מלאכים בדרכים" width={1440} height={900} /></figure>
            <figure className="wb__phone"><Picture base="/media/work/malachim-m" alt="מלאכים בדרכים בטלפון" width={390} height={844} /></figure>
          </div>
        </div>
      </section>
      <Lap><Packages fixed="site" /></Lap>
      <Lap><FaqGlass items={WEB_FAQ} title={<>שאלות <strong>על אתרים.</strong></>} /></Lap>
    </div>
  )
}
