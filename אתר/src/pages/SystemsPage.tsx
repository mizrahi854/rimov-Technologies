import { Lap } from '../components/Lap'
import { useLayoutEffect, useRef } from 'react'
import { scrollScenes } from '../sections/home/scrollScenes'
import { usePageMeta } from '../lib/meta'
import { LiquidFilter } from '../components/LiquidCta'
import { Plans } from '../sections/home/Plans'
import { FaqGlass } from '../sections/home/FaqGlass'
import { Connected } from '../sections/sys/Connected'
import { Open } from '../sections/sys3/Open'
import { Builds } from '../sections/sys3/Builds'
import { Capsule, Everyone } from '../sections/sys3/Top'
import { Flow } from '../sections/sys3/Flow'
import { Payment, Portal } from '../sections/sys3/Mid'
import { Reviews } from '../sections/home/Reviews'
import '../styles/home.css'
import '../styles/glass.css'
import '../styles/home-v2.css'
import '../styles/process-about.css'
import '../styles/home-shots.css'
import '../styles/home-final.css'
import '../styles/nevo-section.css'
import '../styles/sys3-top.css'
import '../styles/sys3-mid.css'
import '../styles/sys3-scroll.css'

const SYS_FAQ = [
  { q: 'אפשר לחבר מערכת לאתר שכבר קיים?', a: 'ברוב המקרים כן. טופס באתר יכול לפתוח ליד במערכת, ומסך ניהול יכול לעדכן את התוכן של האתר. באפיון בודקים על מה האתר בנוי ומה אפשר לחבר בו.' },
  { q: 'אפשר לייבא נתונים שכבר יש לנו?', a: 'ברוב המקרים כן, מאקסל או ממערכת קודמת. בודקים את מבנה הנתונים, מסכמים מה עובר ואיך, ומעבירים אותם כחלק מהפרויקט.' },
  { q: 'איך מוסיפים עובדים והרשאות?', a: 'את התפקידים מגדירים באפיון: מי רואה מה, מי עורך ומי מאשר. אם סיכמנו על כך, מנהל המערכת יכול להוסיף עובד ולשייך לו תפקיד בעצמו, בלי לפנות אלינו.' },
  { q: 'מה משפיע על לוח הזמנים?', a: 'מספר המסכים והתהליכים, כמות הנתונים שצריך להעביר, החיבורים למערכות אחרות והזמינות של התוכן והתשובות מצדכם. אחרי האפיון מקבלים לוח זמנים לפי שלבים.' },
  { q: 'מה כולל שלב המסירה?', a: 'בדיקה משותפת של הזרימות שסוכמו, העברת הנתונים, הדרכה לצוות על העבודה השוטפת ומסירת הגישות. אחרי המסירה אנחנו זמינים לשאלות ולתיקונים, ואפשר לסכם ליווי להמשך.' },
]

/*
  /systems: the promise and NEVO, what we build, a screen for every role, the interfaces, everything connected, one payment,
  the automations, the client portal, reviews, plans and questions. The cards rise once and
  their insides play once, like short films; only the held stages (builds, connected, payment, automations) follow the scroll. Every screen shown is a demonstration with example data.
*/
export default function SystemsPage() {
  usePageMeta(
    'מערכות CRM ומערכות ניהול לעסקים | רימוב טכנולוגיה',
    'מערכת ניהול ו-CRM שנבנית סביב הדרך שבה העסק עובד: לקוחות, משימות, תשלומים ומסמכים במקום אחד, עם חיבור לכלים הקיימים ודמו שאפשר לנסות.',
  )
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => scrollScenes(root.current!), [])
  return (
    <div className="home2 y" data-noflow ref={root}>
      <LiquidFilter />
      <Lap exit="sheet"><Open /></Lap>
      <Lap><Builds /></Lap>
      <Lap><Everyone /></Lap>
      <Lap exit="iris" to="#060606"><Capsule /></Lap>
      <Lap exit="steps" to="#f3f4f6"><Connected /></Lap>
      <Lap><Payment /></Lap>
      <Lap><Flow /></Lap>
      <Lap><Portal /></Lap>
      <Lap><Reviews /></Lap>
      <Lap><Plans initial="system" /></Lap>
      <Lap exit="arc" to="#0f0f0f"><FaqGlass items={SYS_FAQ} title={<>שאלות <strong>על מערכות.</strong></>} /></Lap>
    </div>
  )
}
