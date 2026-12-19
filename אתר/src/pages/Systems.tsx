import { usePageMeta } from '../lib/meta'
import { Faq, type QA } from '../components/Faq'
import { SysHero } from '../sections/sys/SysHero'
import { Strings } from '../sections/sys/Strings'
import { Modules } from '../sections/sys/Modules'
import { Anywhere, SysSteps } from '../sections/sys/Anywhere'
import '../styles/sys.css'

/*
  /systems: the working system rises under a short headline, then the story of it: scattered tools cut loose,
  the parts of a system, how people use it, and how it gets built. Every screen shown is a demo and says so.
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
    'מערכות CRM, מערכות ניהול לאתרים וכלי תפעול שנבנים לפי הדרך שבה אתם עובדים. דמו חי עם נתוני דוגמה והסבר על מה נכנס למערכת.',
  )
  return (
    <div className="st sy">
      <SysHero />
      <Strings />
      <Modules />
      <Anywhere />
      <SysSteps />
      <Faq items={SYS_FAQ} title="שאלות על מערכות" id="sys-faq" />
    </div>
  )
}
