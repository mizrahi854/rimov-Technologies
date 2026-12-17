import '@fontsource-variable/rubik/wght.css'
import '../styles/systems.css'
import '../styles/systems-demos.css'
import { usePageMeta } from '../lib/meta'
import { Faq, type QA } from '../components/Faq'
import { SxTitle } from '../sections/systems/bits'
import { DashboardHero } from '../sections/systems/DashboardHero'
import { RobotSystems } from '../sections/shared/RobotSystems'
import { Compare } from '../sections/systems/Compare'
import { Chapters } from '../sections/systems/Chapters'
import { Catalog } from '../sections/systems/Catalog'
import { ProcessRing } from '../sections/systems/ProcessRing'
import { FinalCta } from '../sections/systems/Closing'

/*
  /systems — composition, type scale, light/dark rhythm and motion follow enigma.jetdomains.co.il (home page).
  Copy, data, demos and brand are RIMOV's. All interface data on this page is illustrative and labelled.
*/

const SYS_FAQ: QA[] = [
  { q: 'אפשר לחבר מערכת לאתר שכבר קיים?', a: 'ברוב המקרים כן. טופס באתר יכול לפתוח ליד במערכת, ומסך ניהול יכול לעדכן את התוכן של האתר. באפיון בודקים על מה האתר בנוי ומה אפשר לחבר בו.' },
  { q: 'אפשר לייבא נתונים שכבר יש לנו?', a: 'ברוב המקרים כן, מאקסל או ממערכת קודמת. בודקים את מבנה הנתונים, מסכמים מה עובר ואיך, ומעבירים אותם כחלק מהפרויקט.' },
  { q: 'איך מוסיפים עובדים והרשאות?', a: 'את התפקידים מגדירים באפיון: מי רואה מה, מי עורך ומי מאשר. אם סיכמנו על כך, מנהל המערכת יכול להוסיף עובד ולשייך לו תפקיד בעצמו, בלי לפנות אלינו.' },
  { q: 'מה משפיע על לוח הזמנים?', a: 'מספר המסכים והתהליכים, כמות הנתונים שצריך להעביר, החיבורים למערכות אחרות והזמינות של התוכן והתשובות מצדכם. אחרי האפיון מקבלים לוח זמנים לפי שלבים.' },
  { q: 'מה כולל שלב המסירה?', a: 'בדיקה משותפת של הזרימות שסוכמו, העברת הנתונים, הדרכה לצוות על העבודה השוטפת ומסירת הגישות. אחרי המסירה אנחנו זמינים לשאלות ולתיקונים, ואפשר לסכם ליווי להמשך.' },
]

export default function Systems() {
  usePageMeta(
    'מערכות CRM ומערכות ניהול לאתרים | רימוב – RIMOV Technologies',
    'מערכות CRM, מערכות ניהול לאתרים וכלי תפעול שנבנים לפי הדרך שבה אתם עובדים. דמו חי עם נתוני דוגמה, קטלוג מערכות ותהליך עבודה בחמישה שלבים.',
  )
  return (
    <div className="sx">
      <DashboardHero />
      <RobotSystems heading={<SxTitle id="rs-title" className="sx-t--c" light="מערכת אחת," bold="כל מה שהעסק מנהל" />} />
      <Chapters />
      <Catalog />
      <Compare />
      <ProcessRing />
      <Faq items={SYS_FAQ} title="שאלות על מערכות" id="sys-faq" />
      <FinalCta />
    </div>
  )
}
