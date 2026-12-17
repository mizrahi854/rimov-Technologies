import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { SxTitle } from './bits'

/*
  Before / after on one frame (Enigma's jx-slider, rebuilt).
  `pos` = where the handle sits, in % from the LEFT edge. "אחרי" fills the left side (0 → pos),
  "לפני" the right side, so in RTL you read before → after while dragging the handle toward the start.
  Mouse jumps on press; touch only moves on a horizontal drag (touch-action: pan-y keeps vertical scrolling).
*/
const clamp = (n: number) => Math.min(100, Math.max(0, n))
const capture = (el: Element, id: number) => { try { el.setPointerCapture(id) } catch { /* pointer already gone */ } }

function Before() {
  return (
    <div className="cmp-scene cmp-scene--before">
      <div className="cmp-chat">
        <div className="cmp-chat__h"><span className="cmp-chat__ava">ד</span><b>דנה לוי</b><small>הודעה בוואטסאפ · <span className="en">09:12</span></small></div>
        <p className="cmp-chat__b">היי, ראיתי את האתר. אפשר לקבל הצעת מחיר לעיצוב הסלון?</p>
        <p className="cmp-chat__b cmp-chat__b--2">אשמח שתחזרו אליי השבוע</p>
      </div>
      <div className="cmp-sheet">
        <div className="cmp-sheet__h"><span>A</span><span>B</span><span>C</span><span>D</span></div>
        <div className="cmp-sheet__r"><span>דנה</span><span>סלון?</span><span /><span>לבדוק</span></div>
        <div className="cmp-sheet__r cmp-sheet__r--dim"><span>דנה לוי</span><span>הצעה</span><span>4800?</span><span /></div>
        <div className="cmp-sheet__r cmp-sheet__r--dim"><span /><span /><span /><span /></div>
      </div>
      <div className="cmp-note">לחזור לדנה??<small>מי לוקח?</small></div>
    </div>
  )
}

function After() {
  return (
    <div className="cmp-scene cmp-scene--after">
      <div className="cmp-file">
        <div className="cmp-file__h">
          <span className="cmp-file__ava">ד</span>
          <span><b>דנה לוי</b><small>תיק ליד · סטודיו לעיצוב פנים</small></span>
          <span className="sx-chip sx-chip--live">בטיפול</span>
        </div>
        {/* zones sit where their scattered "before" counterparts sit: chat → source (top right),
            note → next action (bottom right), sheet → open quote + owner (bottom left) */}
        <div className="cmp-file__cols">
          <div className="cmp-file__col">
            <div className="cmp-file__src"><small>מקור פנייה</small><b>טופס באתר · <span className="en">09:12</span></b><span>״אפשר לקבל הצעת מחיר לעיצוב הסלון?״</span></div>
            <div className="cmp-file__next">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
              <span><small>הפעולה הבאה</small><b>שיחת המשך · מחר <span className="en">10:00</span></b></span>
            </div>
          </div>
          <dl className="cmp-file__grid">
            <div><dt>אחראית</dt><dd><span className="cmp-own">מ</span>מעיין</dd></div>
            <div><dt>הצעה פתוחה</dt><dd><b className="en">₪4,800</b> · נשלחה</dd></div>
            <div><dt>פנייה</dt><dd>עיצוב סלון</dd></div>
          </dl>
        </div>
      </div>
    </div>
  )
}

export function Compare() {
  const [pos, setPos] = useState(50)
  const frame = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; y: number; on: boolean; touch: boolean } | null>(null)

  const fromX = useCallback((clientX: number) => {
    const r = frame.current!.getBoundingClientRect()
    setPos(clamp(((clientX - r.left) / r.width) * 100))
  }, [])

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    const touch = e.pointerType !== 'mouse'
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: !touch, touch }
    if (!touch) { fromX(e.clientX); capture(e.currentTarget, e.pointerId); e.preventDefault() }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    if (!d.on) {
      const dx = Math.abs(e.clientX - d.x), dy = Math.abs(e.clientY - d.y)
      if (dx < 6 && dy < 6) return
      if (dy > dx) { drag.current = null; return } // vertical swipe: let the page scroll
      d.on = true
      capture(e.currentTarget, e.pointerId)
    }
    fromX(e.clientX)
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null
  }
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 10 : 5
    const map: Record<string, number> = { ArrowLeft: pos - step, ArrowRight: pos + step, ArrowDown: pos - step, ArrowUp: pos + step, PageDown: pos - 20, PageUp: pos + 20, Home: 0, End: 100 }
    if (!(e.key in map)) return
    e.preventDefault()
    setPos(clamp(map[e.key]))
  }

  const p = Math.round(pos)
  return (
    <section className="sx-sec sxc" aria-labelledby="sxc-title">
      <div className="sx-wrap sxc__grid">
        <div className="sxc__copy">
          <SxTitle id="sxc-title" light="אותה פנייה." bold="הרבה פחות רדיפה." />
          <p className="sx-body" data-rv="text">
            אותה לקוחה, אותה בקשה. <b>מימין</b> הפנייה מפוזרת בין צ׳אט, גיליון ופתק. <b>משמאל</b> היא נמצאת בתיק אחד:
            מאיפה הגיעה, מי מטפלת, איזו הצעה פתוחה ומה עושים מחר.
          </p>
          <p className="sxc__hint">גררו את הידית, או התמקדו בה והשתמשו בחיצים.</p>
        </div>

        <div className="sxc__stage" data-rv="visual">
          <div
            className="cmp"
            ref={frame}
            style={{ ['--p' as string]: `${pos}%` }}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
          >
            <div className="cmp__layer cmp__layer--before" aria-hidden="true"><Before /></div>
            <div className="cmp__layer cmp__layer--after" aria-hidden="true"><After /></div>
            <span className="cmp__lbl cmp__lbl--before" aria-hidden="true">לפני</span>
            <span className="cmp__lbl cmp__lbl--after" aria-hidden="true">אחרי</span>
            <div className="cmp__line" aria-hidden="true" />
            <div
              className="cmp__handle"
              role="slider"
              tabIndex={0}
              aria-label="השוואה לפני ואחרי"
              aria-orientation="horizontal"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={p}
              aria-valuetext={`${p}% מהמסגרת מציג את המצב אחרי המערכת, ${100 - p}% את המצב לפני`}
              onKeyDown={key}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 7-5 5 5 5M15 7l5 5-5 5" /></svg>
            </div>
          </div>
          <p className="sr-only">לפני: הודעת וואטסאפ מדנה לוי, שורה חלקית בגיליון ופתק &quot;לחזור לדנה?&quot; בלי אחראי. אחרי: תיק ליד של דנה לוי, מקור טופס באתר, אחראית מעיין, הצעה פתוחה על 4,800 ש&quot;ח, והפעולה הבאה שיחת המשך מחר בעשר.</p>
        </div>
      </div>
    </section>
  )
}
