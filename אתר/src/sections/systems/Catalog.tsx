import { useState } from 'react'
import { publicLink, publishedByCategory, SYSTEM_CATEGORIES, type SystemCategory, type SystemEntry } from '../../data/systems-catalog'
import { TLink } from '../../components/Transition'
import { DemoTag, SxTitle } from './bits'

function CoverFallback({ kind }: { kind: SystemCategory }) {
  return kind === 'crm' ? (
    <div className="ct-fb ct-fb--crm" aria-hidden="true">
      <div className="ct-fb__side"><i /><i /><i /><i /></div>
      <div className="ct-fb__main"><div className="ct-fb__kpis"><i /><i /><i /></div><div className="ct-fb__rows"><i /><i /><i /><i /></div></div>
    </div>
  ) : (
    <div className="ct-fb ct-fb--site" aria-hidden="true">
      <div className="ct-fb__list"><i /><i /><i /></div>
      <div className="ct-fb__form"><i /><i /><i className="s" /></div>
      <div className="ct-fb__page"><i className="img" /><i /><i className="s" /></div>
    </div>
  )
}

function Card({ s }: { s: SystemEntry }) {
  const [broken, setBroken] = useState(false)
  const link = publicLink(s)
  const external = link && /^https?:/.test(link.href)
  return (
    <li className="ct-card" data-rv="item">
      <div className="ct-card__cover">
        {broken ? <CoverFallback kind={s.category} /> : (
          <img src={s.cover} alt={s.coverAlt} width={1440} height={900} loading="lazy" decoding="async" onError={() => setBroken(true)} />
        )}
        {s.demo && <DemoTag />}
      </div>
      <div className="ct-card__body">
        <h4 className="ct-card__name">{s.name}</h4>
        <p className="ct-card__sum">{s.summary}</p>
        {s.tags.length > 0 && <ul className="ct-card__tags">{s.tags.slice(0, 4).map((t) => <li key={t}>{t}</li>)}</ul>}
        {s.gallery && s.gallery.length > 0 && <p className="ct-card__more">ועוד <span className="en">{s.gallery.length}</span> מסכים</p>}
        {link && (external
          ? <a className="ct-card__link" href={link.href} target="_blank" rel="noopener noreferrer">{link.label}<span className="sr-only"> (נפתח בחלון חדש)</span></a>
          : <TLink className="ct-card__link" to={link.href}>{link.label}</TLink>)}
      </div>
    </li>
  )
}

function SampleCard({ kind }: { kind: SystemCategory }) {
  return (
    <li className="ct-card ct-card--sample" data-rv="item">
      <div className="ct-card__cover"><CoverFallback kind={kind} /><DemoTag>הדמיית דוגמה</DemoTag></div>
      <div className="ct-card__body">
        <h4 className="ct-card__name">{kind === 'crm' ? 'מערכת CRM לדוגמה' : 'מסך ניהול לאתר, לדוגמה'}</h4>
        <p className="ct-card__sum">
          {kind === 'crm'
            ? 'כאן יופיעו מערכות CRM שמסרנו, אחרי שהלקוח אישר להציג אותן.'
            : 'כאן יופיעו מערכות ניהול שבנינו לאתרים, אחרי שהלקוח אישר להציג אותן.'}
        </p>
      </div>
    </li>
  )
}

export function Catalog() {
  const groups = publishedByCategory()
  const cats = Object.keys(SYSTEM_CATEGORIES) as SystemCategory[]
  return (
    <section className="sx-sec sxk" id="catalog" aria-labelledby="sxk-title">
      <div className="sx-wrap">
        <div className="sx-split">
          <SxTitle id="sxk-title" light="מערכות" bold="שכבר בנינו" />
          <p className="sx-body" data-rv="text">
            מערכות שמסרנו ללקוחות ומערכות דמו שאפשר לפתוח. <b>כל כרטיס מסומן</b>: דמו עם נתוני דוגמה, או פרויקט אמיתי שהלקוח אישר להציג.
          </p>
        </div>
        {cats.map((c) => {
          const list = groups[c]
          return (
            <div className="sxk__group" key={c} data-category={c}>
              <div className="sxk__gh">
                <h3>{SYSTEM_CATEGORIES[c].title}</h3>
                <p>{SYSTEM_CATEGORIES[c].blurb}</p>
                <span className="sxk__count">{list.length ? <><span className="en">{list.length}</span> {list.length === 1 ? 'מערכת' : 'מערכות'}</> : 'בקרוב'}</span>
              </div>
              <ul className={`sxk__grid${list.length <= 1 ? ' sxk__grid--solo' : ''}`} data-rv-group>
                {list.length ? list.map((s) => <Card key={s.id} s={s} />) : <SampleCard kind={c} />}
              </ul>
            </div>
          )
        })}
      </div>
    </section>
  )
}
