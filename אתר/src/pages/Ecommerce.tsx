import { usePageMeta } from '../lib/meta'
import { SectionHead, PrimaryCta } from '../components/PageBits'
import { TLink } from '../components/Transition'
import { Faq, type QA } from '../components/Faq'
import { Cart, Check, Device, Layers, Search, Spark, Users } from '../components/Icons'

const CAPS = [
  { I: Layers, t: 'קטלוג מסודר', d: 'קטגוריות, סינון וחיפוש שעוזרים למצוא מוצר מהר.' },
  { I: Spark, t: 'עמוד מוצר שמשכנע', d: 'תמונות, וריאציות, מידע ברור וכפתור קנייה בולט.' },
  { I: Cart, t: 'סל וקופה קצרים', d: 'כמה שפחות שלבים מהבחירה ועד התשלום.' },
  { I: Device, t: 'מותאם לנייד', d: 'רוב הקניות קורות בטלפון, אז מתכננים קודם לשם.' },
  { I: Users, t: 'ניהול הזמנות', d: 'מעקב אחרי הזמנות, מלאי ולקוחות מממשק אחד.' },
  { I: Search, t: 'מוכנות לחיפוש', d: 'מבנה עמודים ותוכן שמאפשרים למוצרים להימצא.' },
]

const PRODUCTS = [
  { n: 'מוצר לדוגמה א׳', p: '₪ 189', tone: 'silver' },
  { n: 'מוצר לדוגמה ב׳', p: '₪ 249', tone: 'lime' },
  { n: 'מוצר לדוגמה ג׳', p: '₪ 129', tone: 'dark' },
]

const FAQ: QA[] = [
  { q: 'על איזו פלטפורמה תיבנה החנות?', a: 'זה תלוי בגודל הקטלוג, באופן הניהול שמתאים לכם ובתקציב. אחרי האפיון ממליצים על הפתרון שהכי מתאים, ומסבירים למה.' },
  { q: 'איך עובדת הסליקה?', a: 'הסליקה מתבצעת דרך ספק סליקה שאתם פותחים חשבון אצלו. אנחנו מחברים את החנות לספק שבחרתם ובודקים שהתהליך עובד מקצה לקצה.' },
  { q: 'אפשר להעלות את המוצרים בעצמי?', a: 'כן. החנות נבנית עם ממשק ניהול שמאפשר להוסיף ולעדכן מוצרים, ואנחנו מדריכים איך להשתמש בו.' },
  { q: 'מה לגבי משלוחים?', a: 'מגדירים אפשרויות משלוח ואיסוף לפי מה שהעסק מציע. חיבור לחברות שליחויות נבדק לפי הספק והצורך.' },
]

export default function Ecommerce() {
  usePageMeta('חנויות אונליין | רימוב – RIMOV Technologies', 'עיצוב ופיתוח חנויות אונליין: קטלוג מסודר, עמודי מוצר, סל וקופה קצרים, ניהול הזמנות וחוויית קנייה מותאמת לנייד.')
  return (
    <>
      <section className="ph ph--store" aria-labelledby="ph-title">
        <div className="wrap ph__grid">
          <div className="ph__copy">
            <span className="eyebrow" data-rv="text">E-commerce</span>
            <h1 className="h-display" id="ph-title" data-rv="title">חנות שמחברת בין חוויית קנייה למכירה פשוטה.</h1>
            <p className="lead" data-rv="text">חנויות אונליין שנעים לגלוש בהן ופשוט לקנות בהן, עם ממשק ניהול שמאפשר לכם להתמקד במכירה.</p>
            <div className="ph__btns" data-rv="text"><PrimaryCta /> <TLink to="#journey" className="btn-ghost">איך נראית קנייה</TLink></div>
          </div>
          <div className="ph__art" data-rv="visual" aria-hidden="true">
            <div className="store">
              <span className="demo-badge store__badge">המחשה</span>
              <div className="store__win">
                <div className="store__nav"><b>החנות</b><span>חדש</span><span>מבצעים</span><span className="store__cart"><Cart /><i>2</i></span></div>
                <div className="store__grid">
                  {PRODUCTS.map((p) => (
                    <div key={p.n} className="store__item"><div className={`store__img store__img--${p.tone}`} /><span>{p.n}</span><b className="en">{p.p}</b></div>
                  ))}
                </div>
              </div>
              <div className="store__toast"><Check /> נוסף לסל</div>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="caps-title">
        <div className="wrap">
          <SectionHead eyebrow="Capabilities" id="caps-title" title="מה חנות טובה צריכה" lead="היכולות שאפשר לבנות לחנות. מה בדיוק ייכנס נקבע לפי המוצרים והתהליך שלכם." />
          <div className="caps" data-rv-group>
            {CAPS.map((c) => (<div className="caps__i" key={c.t} data-rv="item"><span className="caps__ico"><c.I /></span><h3 className="h-3">{c.t}</h3><p>{c.d}</p></div>))}
          </div>
        </div>
      </section>

      <section className="section section--dark on-dark" id="journey" aria-labelledby="journey-title">
        <div className="wrap">
          <SectionHead eyebrow="Shopping journey" id="journey-title" title="ארבעה צעדים מהמוצר להזמנה" lead="כל צעד מיותר בדרך לקופה הוא סיבה לעזוב. לכן בונים מסלול קצר וברור." />
          <ol className="journey" data-rv-group>
            <li data-rv="item"><span className="journey__n en">01</span><div className="journey__ui"><div className="store__img store__img--lime" /><b>מוצר</b><span className="journey__btn">הוספה לסל</span></div><p>עמוד מוצר עם כל המידע וכפתור ברור.</p></li>
            <li data-rv="item"><span className="journey__n en">02</span><div className="journey__ui"><div className="journey__line"><i />מוצר א׳<b className="en">₪189</b></div><div className="journey__line"><i />מוצר ב׳<b className="en">₪249</b></div><span className="journey__btn">לקופה</span></div><p>סל שמראה בדיוק מה קונים וכמה זה עולה.</p></li>
            <li data-rv="item"><span className="journey__n en">03</span><div className="journey__ui"><span className="journey__in">שם מלא</span><span className="journey__in">כתובת למשלוח</span><span className="journey__in">אמצעי תשלום</span></div><p>קופה עם מינימום שדות.</p></li>
            <li data-rv="item"><span className="journey__n en">04</span><div className="journey__ui journey__ui--ok"><span className="journey__check"><Check /></span><b>ההזמנה התקבלה</b><small>אישור נשלח במייל</small></div><p>אישור ברור, ועדכון ללקוח ולכם.</p></li>
          </ol>
          <p className="journey__fine">המחשה בלבד. סליקה ומשלוחים מחוברים לספקים שתבחרו, בהתאם לפרויקט.</p>
        </div>
      </section>

      <Faq items={FAQ} title="שאלות על חנויות" id="shop-faq" />
    </>
  )
}
