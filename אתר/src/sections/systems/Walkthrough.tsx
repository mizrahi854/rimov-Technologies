import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { prefersReducedMotion } from '../../lib/gsap'
import { DemoTag } from './bits'
import { CLIPS } from './clips'

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/*
  One product window per system. The same frame holds the recorded walkthrough and the live demo it was
  recorded from. Playback is driven only by the player state: scrolling back a little never restarts it.
  Autoplay: muted, only once the window is mostly on screen, never with reduced motion, paused off screen.
*/
export function DemoStage({ name, title, children, autoplay = true }: { name: string; title: string; children: ReactNode; autoplay?: boolean }) {
  // ?capture: the recorder films the live demo itself
  const clip = typeof location !== 'undefined' && new URLSearchParams(location.search).has('capture') ? undefined : CLIPS[name]
  const [broken, setBroken] = useState(false)
  // on a phone the recording is too small to read: the live demo, laid out for the width, comes first
  const [mode, setMode] = useState<'video' | 'live'>(() => (clip && !matchMedia('(max-width: 760px)').matches ? 'video' : 'live'))
  const [playing, setPlaying] = useState(false)
  const [t, setT] = useState(0)
  const [reset, setReset] = useState(0)
  const [cue, setCue] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const vid = useRef<HTMLVideoElement>(null)
  const took = useRef(false) // the visitor pressed play or pause: autoplay stops deciding
  const video = !!clip && !broken && mode === 'video'

  useEffect(() => {
    if (!video) return
    const el = box.current!, v = vid.current!
    const io = new IntersectionObserver(([e]) => {
      if (e.intersectionRatio < 0.45) { if (!v.paused) v.pause(); return }
      if (autoplay && !took.current && e.intersectionRatio >= 0.6 && v.paused && !v.ended && !prefersReducedMotion()) v.play().catch(() => {})
    }, { threshold: [0, 0.45, 0.6, 0.8] })
    io.observe(el)
    return () => io.disconnect()
  }, [video, autoplay])

  const toggle = () => {
    const v = vid.current!
    took.current = true
    if (v.paused) { if (v.ended || v.currentTime >= clip!.start + clip!.length - 0.1) v.currentTime = clip!.start; v.play().catch(() => {}) } else v.pause()
  }
  const replay = () => { const v = vid.current!; took.current = true; v.currentTime = clip!.start; v.play().catch(() => {}) }
  const pos = clip ? Math.max(0, Math.min(clip.length, t - clip.start)) : 0

  return (
    <div className={`ws ws--${name}`} data-key={name} ref={box}>
      <div className="ws__bar">
        <span className="ws__dots" aria-hidden="true"><i /><i /><i /></span>
        <b className="ws__title">{title}</b>
        <DemoTag />
        {clip && !broken && (
          <div className="ws__modes" role="group" aria-label="אופן התצוגה">
            <button type="button" aria-pressed={mode === 'video'} onClick={() => setMode('video')}>סרטון הדגמה</button>
            <button type="button" aria-pressed={mode === 'live'} onClick={() => { vid.current?.pause(); setMode('live') }}>לנסות בעצמכם</button>
          </div>
        )}
        {!video && <button type="button" className="ws__reset" onClick={() => setReset((r) => r + 1)}>איפוס</button>}
      </div>
      <div className="ws__screen">
        {video ? (
          <figure className="ws__video" style={{ '--ar': `${clip!.w} / ${clip!.h}` } as CSSProperties}>
            <video
              ref={vid}
              src={`${clip!.src}#t=${clip!.start}`}
              poster={clip!.poster}
              muted
              playsInline
              preload="metadata"
              aria-label={`סרטון הדגמה: ${title}`}
              onLoadedMetadata={(e) => { if (e.currentTarget.currentTime < clip!.start) e.currentTarget.currentTime = clip!.start }}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
              onError={() => setBroken(true)}
            >
              <track
                kind="captions" srcLang="he" label="עברית" src={clip!.vtt} default
                ref={(t) => {
                  // the captions are drawn by the page, above the controls, so the track stays hidden
                  if (!t || t.dataset.on) return
                  t.dataset.on = '1'
                  t.track.mode = 'hidden'
                  t.track.oncuechange = () => { const c = t.track.activeCues?.[0] as VTTCue | undefined; setCue(c ? c.text : '') }
                }}
              />
            </video>
            {cue && <p className="ws__cue" aria-hidden="true">{cue}</p>}
            <figcaption className="ws__ctrl">
              <button type="button" className="ws__play" onClick={toggle} aria-label={playing ? 'השהיית הסרטון' : 'הפעלת הסרטון'}>
                {playing
                  ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" /></svg>
                  : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17 12 8 6.5v11z" /></svg>}
              </button>
              <span className="ws__time en" aria-hidden="true">{fmt(pos)} / {fmt(clip!.length)}</span>
              <span className="ws__prog" aria-hidden="true"><i style={{ transform: `scaleX(${pos / clip!.length})` }} /></span>
              <button type="button" className="ws__replay" onClick={replay}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" /></svg>מההתחלה
              </button>
            </figcaption>
          </figure>
        ) : <div className="ws__live" key={reset}>{children}</div>}
      </div>
    </div>
  )
}
