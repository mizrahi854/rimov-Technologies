import type { ReactNode } from 'react'
import { usePageMeta } from '../lib/meta'
import { site } from '../config/site'
import '../styles/legal.css'

/*
  Privacy policy and accessibility statement.
  Written from what the site actually does (checked in the code and in the Vercel project on 2026-12-16):
  no analytics, no ad pixels, no cookies of our own, fonts served from our own domain, and a contact form that sends
  nothing until a form backend is connected. Every fact the owner still has to supply is shown as a visible
  [נדרש להשלים: …] mark, on purpose, so nothing is guessed. These are drafts for the owner and should be reviewed
  by a lawyer / an accessibility professional before the site goes live.
*/
const UPDATED = '16 בדצמבר 2026'

function Todo({ children }: { children: ReactNode }) {
  return <mark className="lg-todo">[נדרש להשלים: {children}]</mark>
}

function Shell({ eyebrow, title, intro, toc, children }: { eyebrow: string; title: string; intro: ReactNode; toc: [string, string][]; children: ReactNode }) {
  return (
    <article className="lg">
      <header className="lg-head wrap">
        <p className="lg-eyebrow en">{eyebrow}</p>
        <h1 className="lg-title">{title}</h1>
        <p className="lg-intro">{intro}</p>
        <p className="lg-date">עודכן לאחרונה: {UPDATED}</p>
      </header>
      <div className="lg-body wrap">
        <nav className="lg-toc" aria-label="תוכן העמוד">
          <p>בעמוד הזה</p>
          <ol>{toc.map(([id, t]) => <li key={id}><a href={`#${id}`}>{t}</a></li>)}</ol>
        </nav>
        <div className="lg-text">{children}</div>
      </div>
    </article>
  )
}

const phoneHref = `tel:${site.phone.replace(/\D/g, '')}`

export function Privacy() {
  usePageMeta('מדיניות פרטיות | RIMOV Technologies', 'איזה מידע אתר RIMOV Technologies אוסף, למה, היכן הוא נשמר ואיך אפשר לפנות אלינו בנושא.')
  return (
    <Shell
      eyebrow="Privacy policy"
      title="מדיניות פרטיות"
      intro="מה קורה למידע שלכם כשאתם גולשים באתר או פונים אלינו. כתבנו את זה לפי מה שהאתר עושה בפועל, בלי ניסוחים כלליים."
      toc={[
        ['who', 'מי אנחנו'],
        ['collect', 'איזה מידע נאסף'],
        ['use', 'למה אנחנו משתמשים במידע'],
        ['share', 'עם מי המידע משותף'],
        ['cookies', 'עוגיות ואחסון בדפדפן'],
        ['keep', 'כמה זמן המידע נשמר'],
        ['security', 'אבטחת מידע'],
        ['rights', 'הזכויות שלכם'],
        ['minors', 'קטינים'],
        ['changes', 'שינויים במדיניות'],
        ['contact', 'יצירת קשר'],
      ]}
    >
      <section id="who">
        <h2>מי אנחנו</h2>
        <p>
          האתר מופעל על ידי RIMOV Technologies, סטודיו דיגיטלי ובית תוכנה (להלן: "אנחנו").
          שם העסק הרשום: <Todo>שם משפטי מלא</Todo>, מספר עוסק / ח.פ.: <Todo>מספר</Todo>, כתובת: <Todo>כתובת העסק</Todo>.
        </p>
      </section>

      <section id="collect">
        <h2>איזה מידע נאסף</h2>
        <h3>מידע שאתם מוסרים לנו</h3>
        <p>
          בטופס "דברו איתנו" בתחתית האתר אפשר למסור <strong>שם</strong>, <strong>מספר טלפון</strong> ו(לא חובה) <strong>נושא הפנייה</strong>.
          אין חובה למסור את המידע, אבל בלעדיו לא נוכל לחזור אליכם.
        </p>
        <p className="lg-note">
          נכון לתאריך העדכון, הטופס עדיין לא מחובר למערכת שליחה, ולכן הפרטים שמוקלדים בו <strong>לא נשלחים ולא נשמרים</strong>,
          והאתר מציג על כך הודעה. כשהטופס יחובר, נעדכן כאן לאן הפרטים נשלחים: <Todo>שם ספק הטפסים / מערכת ה-CRM שאליה יגיעו הפניות</Todo>.
        </p>
        <p>אם תתקשרו אלינו או תכתבו לנו בוואטסאפ, נקבל את המידע שתבחרו לשתף בשיחה, ואת מספר הטלפון שממנו פניתם.</p>
        <h3>מידע טכני</h3>
        <p>
          כמו כל אתר, השרתים שמגישים את האתר מקבלים מידע טכני בסיסי בכל ביקור: כתובת IP, סוג הדפדפן והמכשיר, העמוד שביקשתם ושעת הבקשה.
          המידע הזה נדרש כדי להציג את האתר ולהגן עליו, והוא נשמר ביומני השרת של ספק האחסון (ראו "עם מי המידע משותף").
        </p>
        <p>
          <strong>אנחנו לא משתמשים בכלי אנליטיקס, בפיקסלים של רשתות פרסום, במפות, בסרטונים מוטמעים או בצ'אט של צד שלישי.</strong>
          {' '}הגופנים באתר נטענים מהשרת שלנו, ולא מ-Google Fonts.
        </p>
      </section>

      <section id="use">
        <h2>למה אנחנו משתמשים במידע</h2>
        <ul>
          <li>כדי לחזור אליכם בעקבות הפנייה ולתאם שיחה או הצעת מחיר.</li>
          <li>כדי לספק לכם את השירות, אם תחליטו לעבוד איתנו.</li>
          <li>כדי להפעיל את האתר, לשמור על זמינותו ולמנוע שימוש לרעה.</li>
        </ul>
        <p>לא נשלח לכם דיוור שיווקי בלי הסכמה מפורשת נפרדת, ולא נמכור את המידע שלכם לאף אחד.</p>
      </section>

      <section id="share">
        <h2>עם מי המידע משותף</h2>
        <ul>
          <li><strong>Vercel Inc.</strong>: ספק האחסון שמגיש את האתר. ייתכן שהשרתים שלו נמצאים מחוץ לישראל.</li>
          <li><strong>WhatsApp (Meta)</strong>: רק אם תבחרו לפנות אלינו בוואטסאפ, דרך הקישור באתר.</li>
          <li>ספק הטפסים: <Todo>שם הספק, כשהטופס יחובר</Todo>.</li>
        </ul>
        <p>נמסור מידע לגורם אחר גם אם החוק מחייב אותנו לעשות זאת.</p>
      </section>

      <section id="cookies">
        <h2>עוגיות ואחסון בדפדפן</h2>
        <p>האתר לא יוצר עוגיות (Cookies) משלו, ולא טוען עוגיות של צד שלישי.</p>
        <div className="lg-table" role="region" aria-label="אחסון בדפדפן" tabIndex={0}>
          <table>
            <thead><tr><th scope="col">שם</th><th scope="col">סוג</th><th scope="col">למה</th><th scope="col">כמה זמן</th></tr></thead>
            <tbody>
              <tr><td className="en">rimov-intro</td><td>sessionStorage (חיוני)</td><td>זוכר שכבר ראיתם את אנימציית הפתיחה, כדי לא להציג אותה שוב באותו ביקור. לא מכיל מידע אישי.</td><td>עד שסוגרים את הלשונית</td></tr>
            </tbody>
          </table>
        </div>
        <p>אם בעתיד נוסיף כלי מדידה או פרסום, נעדכן את המדיניות ונבקש את הסכמתכם לפני שהם ייטענו.</p>
      </section>

      <section id="keep">
        <h2>כמה זמן המידע נשמר</h2>
        <p>
          פרטי פנייה נשמרים כל עוד הם נחוצים לטיפול בפנייה ולקשר העסקי, ובהתאם לחובות שחלות עלינו לפי דין.
          תקופת השמירה בפועל: <Todo>תקופת שמירה של פניות שלא הבשילו לעבודה ושל פרטי לקוחות</Todo>.
        </p>
      </section>

      <section id="security">
        <h2>אבטחת מידע</h2>
        <p>
          האתר מוגש בחיבור מוצפן (HTTPS), ואנחנו מגבילים את הגישה למידע לאנשים שצריכים אותו לצורך הטיפול בפנייה.
          שום מערכת אינה חסינה לחלוטין, ולכן איננו יכולים להבטיח אבטחה מלאה, אבל נפעל באופן סביר כדי להגן על המידע.
        </p>
      </section>

      <section id="rights">
        <h2>הזכויות שלכם</h2>
        <p>
          לפי חוק הגנת הפרטיות, התשמ"א-1981, אתם רשאים לבקש לעיין במידע שלכם שנמצא אצלנו, ולבקש לתקן או למחוק מידע שאינו נכון, אינו שלם, אינו ברור או אינו מעודכן.
          אפשר גם לבקש שנפסיק לפנות אליכם. נענה לבקשה בתוך זמן סביר ובהתאם לדין.
        </p>
      </section>

      <section id="minors">
        <h2>קטינים</h2>
        <p>השירותים שלנו מיועדים לעסקים ולבעלי עסקים. אנחנו לא אוספים ביודעין מידע מקטינים.</p>
      </section>

      <section id="changes">
        <h2>שינויים במדיניות</h2>
        <p>נעדכן את העמוד כשמשהו באתר או בשירות משתנה. תאריך העדכון האחרון מופיע בראש העמוד.</p>
      </section>

      <section id="contact">
        <h2>יצירת קשר בנושא פרטיות</h2>
        <p>
          טלפון: <a href={phoneHref} className="en">{site.phone}</a>
          {' · '}דוא"ל לפניות פרטיות: {site.email ? <a href={`mailto:${site.email}`} className="en">{site.email}</a> : <Todo>כתובת דוא"ל לפניות פרטיות</Todo>}
        </p>
      </section>
    </Shell>
  )
}

export function Accessibility() {
  usePageMeta('הצהרת נגישות | RIMOV Technologies', 'מה עשינו כדי שאתר RIMOV Technologies יהיה נגיש, מה עוד לא מושלם, ואיך לפנות אלינו בנושא נגישות.')
  return (
    <Shell
      eyebrow="Accessibility statement"
      title="הצהרת נגישות"
      intro="אנחנו רוצים שכל אחד יוכל להשתמש באתר, כולל אנשים עם מוגבלות. כאן תמצאו מה עשינו, מה עוד לא מושלם, ולמי לפנות."
      toc={[
        ['level', 'רמת הנגישות'],
        ['done', 'מה עשינו באתר'],
        ['motion', 'אנימציות ותנועה'],
        ['limits', 'מגבלות ידועות'],
        ['how', 'איך נבדק האתר'],
        ['place', 'נגישות פיזית'],
        ['contact', 'פנייה בנושא נגישות'],
      ]}
    >
      <section id="level">
        <h2>רמת הנגישות</h2>
        <p>
          האתר תוכנן ונבנה בשאיפה לעמוד בתקן הישראלי ת"י 5568 ובהנחיות WCAG 2.0 ברמה AA, כפי שנדרש בתקנות שוויון זכויות לאנשים עם מוגבלות (התאמות נגישות לשירות), התשע"ג-2013.
          עדיין לא בוצעה בדיקה מלאה על ידי מורשה נגישות, ולכן איננו מצהירים שהאתר נגיש באופן מלא. ראו "מגבלות ידועות".
        </p>
      </section>

      <section id="done">
        <h2>מה עשינו באתר</h2>
        <ul>
          <li>האתר בעברית ומוגדר כשפה עברית בכיוון ימין לשמאל, כך שקוראי מסך מקריאים אותו נכון.</li>
          <li>קישור "דילוג לתוכן" בתחילת כל עמוד, ומבנה כותרות ואזורים (ניווט, תוכן ראשי, כותרת תחתונה) שאפשר לנווט ביניהם.</li>
          <li>אפשר להשתמש באתר במקלדת בלבד, עם מסגרת פוקוס גלויה. תפריט הנייד, בורר השפה וחלונות הסיפורים נסגרים במקש Escape.</li>
          <li>לכל שדה בטופס יש תווית, והודעות שגיאה מוקראות לקוראי מסך ומחזירות את הפוקוס לשדה הרלוונטי.</li>
          <li>אייקונים וכפתורים שאין בהם טקסט קיבלו שם נגיש. גרפיקה דקורטיבית מוסתרת מקוראי מסך.</li>
          <li>האתר מותאם למסכים בכל גודל ותומך בהגדלת טקסט בדפדפן.</li>
          <li>את כרטיס RIMOV התלוי בעמוד הבית אפשר גם להפוך במקלדת (Enter או רווח), בלי גרירה.</li>
        </ul>
      </section>

      <section id="motion">
        <h2>אנימציות ותנועה</h2>
        <p>
          באתר יש אנימציות גלילה. אם הפעלתם במכשיר את ההגדרה "הפחתת תנועה" (Reduce motion), האתר מכבד אותה:
          אנימציות הגלילה, הקו המתפתל, תנועת הפסל והכרטיס התלוי מוצגים במצבם הסופי, ופס הכלים הרץ נעצר. כל התוכן נשאר זמין גם בלי אנימציה.
        </p>
      </section>

      <section id="limits">
        <h2>מגבלות ידועות</h2>
        <ul>
          <li>חלק מהאלמנטים בעיצוב הזכוכית (טקסט על רקע שקוף או חצי שקוף) עוד לא נבדקו במלואם ליחס ניגודיות.</li>
          <li>האתר לא נבדק עדיין לעומק עם כל קוראי המסך הנפוצים (NVDA, JAWS, VoiceOver).</li>
          <li>אין עדיין גרסה באנגלית.</li>
          <li>דמו המערכת בכתובת /demo הוא הדגמה אינטראקטיבית, והנגישות שלו עוד לא נבדקה באותה רמה כמו שאר האתר.</li>
        </ul>
        <p>אם נתקלתם בבעיה, נשמח לשמוע ולתקן.</p>
      </section>

      <section id="how">
        <h2>איך נבדק האתר</h2>
        <p>
          הבדיקות נעשו בדפדפן Chrome במחשב ובמכשיר נייד, בניווט במקלדת ובמצב "הפחתת תנועה", כולל בדיקת גלישה אופקית ברוחבי מסך מ-320 עד 1920 פיקסלים.
          תאריך הבדיקה האחרונה: {UPDATED}.
        </p>
      </section>

      <section id="place">
        <h2>נגישות פיזית</h2>
        <p><Todo>האם יש משרד או מקום שמקבלים בו קהל, ואם כן: כתובת והסדרי הנגישות במקום. אם השירות ניתן מרחוק בלבד, לציין זאת.</Todo></p>
      </section>

      <section id="contact">
        <h2>פנייה בנושא נגישות</h2>
        <p>
          רכז/ת הנגישות: <Todo>שם רכז/ת הנגישות</Todo>
          <br />טלפון: <a href={phoneHref} className="en">{site.phone}</a>
          <br />דוא"ל: {site.email ? <a href={`mailto:${site.email}`} className="en">{site.email}</a> : <Todo>כתובת דוא"ל לפניות נגישות</Todo>}
        </p>
        <p>כדי שנוכל לטפל בפנייה, כדאי לציין באיזה עמוד הייתה הבעיה, מה ניסיתם לעשות, ובאיזה דפדפן או טכנולוגיה מסייעת השתמשתם.</p>
      </section>
    </Shell>
  )
}
