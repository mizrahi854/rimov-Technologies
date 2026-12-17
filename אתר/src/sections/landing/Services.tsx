import { useState } from 'react'
import { TLink } from '../../components/Transition'
import { ArrowUpLeft } from '../../components/Icons'

const ITEMS = [
  { t: 'אתרים ודפי נחיתה', d: 'אתר תדמית או דף נחיתה שמסביר מהר מה אתם עושים ומביא פניות.', img: 'websites', to: '/websites' },
  { t: 'חנויות אונליין', d: 'קטלוג, סל ותשלום בחנות שנוח לנהל ולקנות בה מהנייד.', img: 'ecommerce', to: '/ecommerce' },
  { t: 'מערכות CRM', d: 'לקוחות, לידים, משימות ומסמכים במקום אחד, לפי איך שאתם עובדים.', img: 'crm', to: '/systems' },
  { t: 'זימון תורים', d: 'הלקוחות קובעים לבד, ואתם רואים את היומן מסודר.', img: 'appointments', to: '/systems' },
  { t: 'מערכות ו-SaaS', d: 'כשאין כלי מוכן שמתאים, בונים מערכת לפי התהליך שלכם.', img: 'saas', to: '/systems' },
]

export function Services() {
  const [on, setOn] = useState(0)
  return (
    <section className="srv on-dark" id="services" aria-labelledby="services-title">
      <header className="hhead">
        <h2 className="duo" id="services-title" data-rv="title"><span>כל מה שהעסק צריך,</span><strong>תחת קורת גג אחת.</strong></h2>
      </header>
      <div className="srv__grid">
        <ul className="srv__list">
          {ITEMS.map((it, i) => (
            <li key={it.t} className={on === i ? 'is-on' : ''} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)}>
              <TLink to={it.to}>
                <img className="srv__thumb" src={`/media/services/${it.img}.webp`} alt="" loading="lazy" decoding="async" />
                <span className="srv__t">{it.t}</span>
                <span className="srv__d">{it.d}</span>
                <span className="srv__go" aria-hidden="true"><ArrowUpLeft /></span>
              </TLink>
            </li>
          ))}
        </ul>
        <div className="srv__view" aria-hidden="true">
          {ITEMS.map((it, i) => (
            <img key={it.img} className={on === i ? 'is-on' : ''} src={`/media/services/${it.img}.webp`} alt="" loading="lazy" decoding="async" />
          ))}
        </div>
      </div>
    </section>
  )
}
