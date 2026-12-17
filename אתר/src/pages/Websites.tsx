import { usePageMeta } from '../lib/meta'
import { SectionHead, PrimaryCta, Steps } from '../components/PageBits'
import { TLink } from '../components/Transition'
import { Faq, type QA } from '../components/Faq'
import { Picture } from '../components/Picture'
import { ProjectCard } from '../components/ProjectCard'
import { PROJECTS } from '../data/projects'

const TYPES = [
  { t: 'אתר תדמית', d: 'הבית הדיגיטלי של העסק: מי אתם, מה אתם עושים ולמה לבחור בכם. מבנה ברור ועיצוב שמתאים למותג.', tag: 'Brand site' },
  { t: 'דף נחיתה', d: 'עמוד אחד, מטרה אחת. מתאים לקמפיין, למבצע או לשירות מסוים, עם מסלול קצר עד לפנייה.', tag: 'Landing page' },
  { t: 'אתר שירותים עם טפסים', d: 'לעסקים שמקבלים פניות: עמודי שירות, טפסים שמגיעים לאן שצריך, ואפשרות לחבר בהמשך למערכת CRM.', tag: 'Service site' },
]

const PRINCIPLES = [
  { t: 'מבנה לפני עיצוב', d: 'קודם מחליטים מה הלקוח צריך לראות ובאיזה סדר, ורק אז מעצבים.' },
  { t: 'עיצוב שמזוהה איתכם', d: 'צבעים, טיפוגרפיה ותמונות שבונים זהות, לא תבנית שנראית כמו כולם.' },
  { t: 'מהירות ונגישות', d: 'קוד נקי, תמונות מותאמות, ושימת לב לנגישות כבר מהשלב הראשון.' },
  { t: 'קל להתקדם', d: 'כפתורים ברורים, טפסים קצרים ודרך פשוטה ליצור קשר מכל עמוד.' },
]

const FAQ: QA[] = [
  { q: 'מה ההבדל בין אתר תדמית לדף נחיתה?', a: 'אתר תדמית מציג את העסק כולו ובדרך כלל כולל כמה עמודים. דף נחיתה מתמקד במטרה אחת, למשל קמפיין או שירות מסוים. אפשר גם לשלב: אתר תדמית ודפי נחיתה ייעודיים לקמפיינים.' },
  { q: 'מי כותב את התוכן?', a: 'אפשר להביא תוכן קיים, ואפשר לבנות אותו יחד. בשלב האפיון מחליטים מה צריך להיות בכל עמוד, וזה מקל מאוד על הכתיבה.' },
  { q: 'אוכל לעדכן את האתר בעצמי?', a: 'תלוי בצורך. אם חשוב לכם לעדכן תוכן לבד, מתכננים את זה מראש ובוחרים פתרון שמאפשר עריכה נוחה.' },
  { q: 'האם אפשר לחבר את הטפסים למערכת שלי?', a: 'ברוב המקרים כן. בודקים באיזו מערכת אתם משתמשים ומה היא מאפשרת, ומגדירים את החיבור כחלק מהפרויקט.' },
]

export default function Websites() {
  usePageMeta('אתרי תדמית ודפי נחיתה | רימוב – RIMOV Technologies', 'עיצוב ופיתוח אתרי תדמית, דפי נחיתה ואתרי שירותים מותאמים לכל מסך, עם מבנה שמוביל לפנייה.')
  const m = PROJECTS.malachim, t = PROJECTS.tkhelet
  return (
    <>
      <section className="ph" aria-labelledby="ph-title">
        <div className="wrap ph__grid">
          <div className="ph__copy">
            <span className="eyebrow" data-rv="text">Websites & Landing Pages</span>
            <h1 className="h-display" id="ph-title" data-rv="title">אתר שמציג את העסק שלכם כמו שמגיע לו.</h1>
            <p className="lead" data-rv="text">אתרי תדמית, דפי נחיתה ואתרי שירותים שמעוצבים סביב המותג שלכם ובנויים כדי שלקוחות יבינו מהר מה אתם מציעים ויפנו אליכם.</p>
            <div className="ph__btns" data-rv="text"><PrimaryCta /> <TLink to="#examples" className="btn-ghost">לעבודות לדוגמה</TLink></div>
          </div>
          <div className="ph__art" data-rv="visual" aria-hidden="true">
            <div className="devices">
              <div className="devices__laptop"><div className="devices__screen"><Picture base="/media/work/tkhelet-1" small sizes="560px" alt="" width={1440} height={900} eager /></div><div className="work__base" /></div>
              <div className="devices__phone"><div className="devices__pscreen"><Picture base="/media/work/malachim-m" alt="" width={390} height={844} /></div></div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="types-title">
        <div className="wrap">
          <SectionHead eyebrow="What we build" id="types-title" title="שלושה סוגי אתרים, מטרה אחת" lead="כל אתר מתחיל בשאלה מה הלקוח צריך לעשות כשהוא נכנס, ומשם נגזר המבנה." />
          <ol className="types" data-rv-group>
            {TYPES.map((x, i) => (
              <li key={x.t} className="types__row" data-rv="item">
                <span className="types__n en">0{i + 1}</span>
                <h3 className="types__t">{x.t}</h3>
                <p className="types__d">{x.d}</p>
                <span className="types__tag en">{x.tag}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section section--paper" id="examples" aria-labelledby="ex-title">
        <div className="wrap">
          <SectionHead eyebrow="Real projects" id="ex-title" title="אתרים שבנינו" lead="שני פרויקטים אמיתיים, באוויר עכשיו." />
          <div className="pgrid">
            <ProjectCard p={m} image="malachim-1" />
            <ProjectCard p={t} image="tkhelet-1" />
          </div>
          <div style={{ marginTop: 32 }}><TLink to="/work" className="text-link">לכל העבודות</TLink></div>
        </div>
      </section>

      <section className="section" aria-labelledby="appr-title">
        <div className="wrap">
          <SectionHead eyebrow="Approach" id="appr-title" title="איך אנחנו ניגשים לאתר" />
          <div className="principles" data-rv-group>
            {PRINCIPLES.map((p, i) => (<div className="principles__i" key={p.t} data-rv="item"><span className="en">0{i + 1}</span><h3 className="h-3">{p.t}</h3><p>{p.d}</p></div>))}
          </div>
        </div>
      </section>

      <section className="section resp" aria-labelledby="resp-title">
        <div className="wrap resp__grid">
          <SectionHead eyebrow="Responsive" id="resp-title" title="נבנה לכל מסך, לא רק מתכווץ אליו" lead="בנייד המבנה משתנה: כפתורים גדולים יותר, תפריט נוח ותוכן שמסודר לקריאה עם האגודל. כך זה נראה באתרים שבנינו." />
          <div className="resp__stage" data-rv="visual">
            <div className="resp__desk"><Picture base="/media/work/malachim-1" small sizes="560px" alt="מלאכים בדרכים – תצוגת מחשב" width={1440} height={900} /></div>
            <div className="resp__phone"><Picture base="/media/work/malachim-m" alt="מלאכים בדרכים – תצוגת נייד" width={390} height={844} /></div>
            <div className="resp__phone resp__phone--2"><Picture base="/media/work/tkhelet-m" alt="תכלת הנדסה – תצוגת נייד" width={390} height={844} /></div>
          </div>
        </div>
      </section>

      <section className="section section--paper" aria-labelledby="wsteps-title">
        <div className="wrap">
          <SectionHead eyebrow="Process" id="wsteps-title" title="מהשיחה הראשונה לאתר באוויר" />
          <Steps items={[
            { t: 'שיחת אפיון', d: 'מבינים את העסק, הקהל והמטרה של האתר.' },
            { t: 'מבנה ועיצוב', d: 'מפת עמודים, ואז עיצוב שאתם מאשרים לפני פיתוח.' },
            { t: 'פיתוח', d: 'בנייה מותאמת לכל מסך, טפסים וחיבורים.' },
            { t: 'בדיקות והשקה', d: 'בדיקה בכמה מכשירים, עלייה לאוויר וליווי.' },
          ]} />
        </div>
      </section>

      <Faq items={FAQ} title="שאלות על אתרים" id="web-faq" />
    </>
  )
}
