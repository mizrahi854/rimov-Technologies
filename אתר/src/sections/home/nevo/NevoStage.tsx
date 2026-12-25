import { useLayoutEffect, useRef, useState } from 'react'
import { gsap, prefersReducedMotion } from '../../../lib/gsap'
import { buildTimeline, modeFor, SPACE } from './timeline'
import { MainWindow } from './MainWindow'
import { AiWindow, ReportsWindow, TasksWindow } from './SideWindows'
import './nevo.css'

const Glyph = ({ on }: { on: boolean }) => <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">{on ? <path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.500z" /> : <path d="M8 5l11 7-11 7z" />}</svg>

/** The live NEVO demo. Plays only while it is on screen, can be paused, and is a still composition for reduced motion. */
export default function NevoStage() {
  const root = useRef<HTMLDivElement>(null)
  const tlRef = useRef<gsap.core.Timeline | null>(null)
  const held = useRef(false)
  const sync = useRef(() => {})
  const [playing, setPlaying] = useState(true)
  const [still] = useState(prefersReducedMotion)

  useLayoutEffect(() => {
    const stage = root.current!
    let ctx: gsap.Context | null = null, width = 0, visible = false, alive = true, timer = 0
    sync.current = () => {
      const run = visible && !held.current && !still
      stage.dataset.run = run ? '1' : '0'
      tlRef.current?.paused(!run)
    }
    const build = () => {
      const w = stage.clientWidth
      if (!w || !alive || w === width) return
      const time = tlRef.current?.time() ?? 0
      width = w
      ctx?.revert()
      // a frame that is scaled to the height of the screen says which layout it wants
      const mode = (getComputedStyle(stage).getPropertyValue('--nv-mode').trim() || modeFor(w)) as ReturnType<typeof modeFor>
      stage.dataset.mode = mode
      stage.style.setProperty('--u', `${w / SPACE[mode]}px`)
      ctx = gsap.context(() => {
        const { tl, still: at, marks } = buildTimeline(stage, mode)
        tlRef.current = tl
        tl.time(still ? at : Math.max(time, 0.001))
        if (import.meta.env.DEV) Object.assign(window, { __nevo: { tl, marks } })
      }, stage)
      sync.current()
    }
    build()
    // text metrics decide where the cursor lands: measure again once the fonts are in
    if (document.fonts?.status !== 'loaded') void document.fonts?.ready.then(() => { if (alive) { width = 0; build() } })
    const ro = new ResizeObserver(() => { clearTimeout(timer); timer = window.setTimeout(build, 140) })
    ro.observe(stage)
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync.current() }, { rootMargin: '-28% 0px -28% 0px' })
    io.observe(stage)
    return () => { alive = false; clearTimeout(timer); ro.disconnect(); io.disconnect(); ctx?.revert(); tlRef.current = null }
  }, [still])

  const toggle = () => { held.current = playing; setPlaying(!playing); sync.current() }
  // starts the whole demo again from the first frame and keeps it playing
  const replay = () => { held.current = false; setPlaying(true); tlRef.current?.restart(); sync.current() }

  return (
    <>
      <div className="nv" ref={root} data-mode="desk" dir="rtl" role="img" aria-label="הדמיה של מערכת NEVO: ליד חדש נקלט, עסקה מתקדמת במשפך המכירות, מופקת הצעת מחיר, ועוזר ה-AI משלים את הפעולות הבאות במקביל לדוחות וליומן הצוות.">
        <div className="nv-scene" aria-hidden="true">
          <TasksWindow />
          <ReportsWindow />
          <MainWindow />
          <AiWindow />
          <div className="nv-cur"><i className="nv-cur__r" /><svg className="nv-cur__a" viewBox="0 0 24 24"><path d="M5 3.2 19 11l-6.3 1.7L9.8 19z" /></svg><i className="nv-cur__a nv-cur__t" /></div>
        </div>
      </div>
      {!still && (
        <div className="nvs__ctrls">
          <button type="button" className="nvs__pause" onClick={toggle}><Glyph on={playing} />{playing ? 'השהיית ההדמיה' : 'הפעלת ההדמיה'}</button>
          <button type="button" className="nvs__replay" onClick={replay}>הפעלה מחדש</button>
        </div>
      )}
    </>
  )
}
