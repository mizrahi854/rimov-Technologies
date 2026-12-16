import { useState } from 'react'
import { BACK_MASK, FRONT_MASK, FolderOutline } from '../../components/glass/GlassFolder'
import { RMark } from '../../components/RMark'
import { Check } from '../../components/Icons'
import { FOLDERS, type FolderKey } from '../../data/home'

/* What peeks out of each folder: tiny, real-looking pieces of the work, not icons. */
function SheetArt({ k, i }: { k: FolderKey; i: number }) {
  if (k === 'design') return i === 2
    ? <span className="ad-art ad-art--type"><b>Aa</b><i /><i /><i /></span>
    : <span className={`ad-art ad-art--swatch s${i}`}><i /><i /><i /></span>
  if (k === 'dev') return <span className="ad-art ad-art--code en">{['<Hero />', 'npm run build', 'git push'][i]}</span>
  if (k === 'strategy') return <span className="ad-art ad-art--map"><i /><i /><i /><em /></span>
  return <span className="ad-art ad-art--nodes"><i /><i /><i /><em /></span>
}

/*
  About RIMOV. Copy on one side, a quiet "desktop" on the other with four glass folders.
  Hover (or tap) a folder: it opens, its sheets rise, and a glass window on the desk shows what that discipline means here.
  One folder is always open so the desk never looks empty; on touch, a tap replaces hover.
*/
export function AboutDesk() {
  const [active, setActive] = useState<FolderKey>('strategy')
  const cur = FOLDERS.find((f) => f.key === active)!
  return (
    <section className="h2s ab2" id="about" aria-labelledby="ab2-title" data-noflow>
      <div className="wrap ab2__grid">
        <div className="ab2__copy">
          <p className="shd__eyebrow en" data-rv="text"><i aria-hidden="true" />About RIMOV</p>
          <h2 className="shd__title" id="ab2-title" data-rv="title">עיצוב וטכנולוגיה, <strong>עם מחשבה מעבר למסך.</strong></h2>
          <div className="ab2__text" data-rv="text">
            <p>RIMOV Technologies הוא סטודיו דיגיטלי ובית תוכנה שמתמחה ביצירת אתרי אינטרנט, מערכות ופתרונות טכנולוגיים בהתאמה אישית.</p>
            <p>כל פרויקט מתחיל בהבנת העסק, האנשים שמאחוריו והמטרה שאליה הוא רוצה להגיע.</p>
            <p>אנחנו משלבים מחקר, עיצוב ופיתוח כדי ליצור מוצרים שלא רק נראים טוב, אלא מתאימים לעבודה ולצרכים האמיתיים של העסק.</p>
          </div>
        </div>

        <div className="ab2__desk" data-rv="visual">
          <div className="ad-bar" aria-hidden="true"><RMark /><span className="en">RIMOV</span><span>תחומי עבודה</span><i /><i /><i /></div>
          <div className="ad-folders" role="group" aria-label="תחומי העבודה שלנו">
            {FOLDERS.map((f) => (
              <button
                key={f.key}
                type="button"
                className={`ad-f ad-f--${f.key}${active === f.key ? ' is-open' : ''}`}
                aria-pressed={active === f.key}
                aria-controls="ad-window"
                onPointerEnter={(e) => { if (e.pointerType === 'mouse') setActive(f.key) }}
                onFocus={() => setActive(f.key)}
                onClick={() => setActive(f.key)}
              >
                <span className="ad-icon" aria-hidden="true">
                  <span className="ad-back" style={{ maskImage: BACK_MASK, WebkitMaskImage: BACK_MASK }} />
                  {[0, 1, 2].map((i) => <span key={i} className={`ad-sheet ad-sheet--${i}`}><SheetArt k={f.key} i={i} /></span>)}
                  <span className="ad-front">
                    <span className="ad-glass" style={{ maskImage: FRONT_MASK, WebkitMaskImage: FRONT_MASK }} />
                    <FolderOutline className="ad-outline" />
                    <span className="ad-tag"><i />{f.he}</span>
                  </span>
                </span>
                <span className="ad-name en">{f.label}</span>
              </button>
            ))}
          </div>

          <div className="ad-window" id="ad-window" aria-live="polite">
            <p className="ad-window__bar" aria-hidden="true"><i /><i /><i /><span className="en">{cur.label}</span></p>
            <div className="ad-window__body" key={cur.key}>
              <h3>{cur.he}</h3>
              <p>{cur.text}</p>
              <ul>{cur.points.map((p) => <li key={p}><Check />{p}</li>)}</ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
