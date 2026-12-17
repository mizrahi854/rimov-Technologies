import type { ComponentType } from 'react'
import { SxBtn, SxTitle } from './bits'
import { DemoStage } from './Walkthrough'
import { BillingDemo, CalendarDemo, OpsDemo, SiteDemo } from './Demos'
import { DataDemo } from './DataDemo'

/* Every system gets the same story: what it solves, the interface, one action, the result. */
const CHAPTERS: { key: string; n: string; label: string; win: string; title: [string, string]; problem: string; steps: string[]; cta: string; Demo: ComponentType }[] = [
  {
    key: 'cal', n: '02', label: 'תורים ויומן', win: 'יומן תורים', title: ['הלקוח בוחר שעה,', 'היומן מתעדכן לבד'],
    problem: 'פחות טלפונים רק כדי למצוא שעה, ובלי תורים כפולים. כל תור שנקבע מופיע מיד ביומן של העסק.',
    steps: ['בוחרים חלון פנוי ביומן השבועי', 'מאשרים את התור', 'היומן והתפוסה השבועית מתעדכנים'], cta: 'לדבר על מערכת תורים', Demo: CalendarDemo,
  },
  {
    key: 'ops', n: '03', label: 'פרויקטים וצוות', win: 'פרויקטים וצוות', title: ['כל משימה עם אחראי,', 'וכל פרויקט עם התקדמות'],
    problem: 'רואים מי עובד על מה, כמה זמן זה לוקח ואיפה הפרויקט עומד, בלי לרדוף אחרי עדכונים בוואטסאפ.',
    steps: ['משבצים משימה לאיש צוות', 'מפעילים טיימר ומסמנים שבוצע', 'ההתקדמות של הפרויקט מתעדכנת'], cta: 'לדבר על מערכת לצוות', Demo: OpsDemo,
  },
  {
    key: 'bill', n: '04', label: 'גבייה ותשלומים', win: 'גבייה', title: ['רואים מה שולם', 'ומה עדיין פתוח'],
    problem: 'כסף שמחכה בחוץ כי אף אחד לא עוקב. כאן כל חשבון פתוח גלוי, וכל תשלום שנרשם משנה את התמונה.',
    steps: ['פותחים חשבון שממתין', 'רושמים אותו כשולם', 'היתרה, היעד והגרף מתעדכנים יחד'], cta: 'לדבר על מערכת גבייה', Demo: BillingDemo,
  },
  {
    key: 'site', n: '05', label: 'ניהול אתר ותוכן', win: 'ניהול תוכן', title: ['משנים את האתר', 'ממסך ניהול פשוט'],
    problem: 'תיקון קטן באתר לא צריך לחכות למישהו. עורכים טיוטה, בודקים בתצוגה מקדימה ומפרסמים.',
    steps: ['עורכים טקסט או תמונה בטיוטה', 'פותחים תצוגה מקדימה', 'מפרסמים ורואים את הסטטוס'], cta: 'למערכות ניהול לאתרים', Demo: SiteDemo,
  },
  {
    key: 'data', n: '06', label: 'דוחות ונתונים', win: 'דוחות', title: ['המספרים של העסק', 'במסך אחד'],
    problem: 'נתונים שמפוזרים בגיליונות לא עוזרים להחליט. כאן מחליפים טווח, והמספרים והגרפים זזים יחד.',
    steps: ['בוחרים טווח תאריכים', 'רואים מגמה, מקורות וסטטוסים', 'כל המספרים מתאימים זה לזה'], cta: 'לדבר על דשבורד לעסק', Demo: DataDemo,
  },
]

export function Chapters() {
  return (
    <section className="chs" id="map" aria-labelledby="chs-title">
      <div className="sx-wrap chs__intro">
        <SxTitle id="chs-title" className="sx-t--c" light="כל מערכת," bold="עם הפעולה שהיא פותרת" />
        <p className="sx-body">בכל מערכת אפשר לצפות בסרטון קצר או לנסות בעצמכם. הכול מערכות דמו עם נתוני דוגמה.</p>
      </div>
      {CHAPTERS.map((c) => (
        <article className={`ch ch--${c.key}`} id={`map-${c.key}`} key={c.key} aria-labelledby={`ch-${c.key}`}>
          <div className="sx-wrap ch__head">
            <div>
              <p className="ch__n"><span className="en">{c.n}</span>{c.label}</p>
              <h3 className="ch__t" id={`ch-${c.key}`}><span>{c.title[0]}</span> <b>{c.title[1]}</b></h3>
            </div>
            <div className="ch__copy">
              <p>{c.problem}</p>
              <ol className="ch__steps">{c.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              <SxBtn to="#contact" size="sm" tone="light">{c.cta}</SxBtn>
            </div>
          </div>
          <div className="ch__stage"><DemoStage name={c.key} title={c.win}><c.Demo /></DemoStage></div>
        </article>
      ))}
    </section>
  )
}
