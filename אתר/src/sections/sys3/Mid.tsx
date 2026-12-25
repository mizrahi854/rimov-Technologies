import { useEffect, useRef, type CSSProperties } from 'react'
import { App, count, Hd, I, R, rise, Stage, Typed, useScroll, type AppName } from './kit'
import { FACES } from './Top'

/* ═════════ 7. One payment patched into five tools, against a stopwatch ═════════ */

const PATCH: { app: AppName; t: string; s: string; at: number }[] = [
  { app: 'star', t: 'כרטיס הלקוח', s: 'סומן כמשלם', at: 0.4 },
  { app: 'monday', t: 'משימת פתיחה', s: 'שויכה לצוות', at: 0.9 },
  { app: 'slack', t: 'הודעה לצוות', s: 'לקוח חדש הצטרף', at: 1.4 },
  { app: 'calendar', t: 'פגישת היכרות', s: 'נקבעה ביומן', at: 2 },
  { app: 'gmail', t: 'מייל תודה', s: 'נשלח ללקוח', at: 2.8 },
]
const IN_Y = [282, 326, 370, 415, 459], OUT_Y = [58, 173, 288, 404, 519]
const cable = (i: number) => `M560 ${IN_Y[i]}H520C440 ${IN_Y[i]} 452 ${OUT_Y[i]} 366 ${OUT_Y[i]}H330`
const RULE: (string | [AppName, string])[] = ['כשמתקבל', ['star', 'תשלום'], 'לעדכן את', ['sheets', 'הטבלה'], 'לפתוח', ['monday', 'משימה'], 'להודיע ב', ['slack', 'Slack'], 'ולשלוח', ['gmail', 'מייל.']]
const EIGHT: AppName[] = ['whatsapp', 'gmail', 'calendar', 'slack', 'sheets', 'monday', 'drive', 'make']
const RING = 2 * Math.PI * 117
const angle = (sec: number) => (sec / 3) * 360

export function Payment() {
  const root = useRef<HTMLElement>(null)
  // the whole board is drawn at one size and shown whole on whatever screen it gets
  useEffect(() => {
    const fit = () => root.current!.style.setProperty('--pf', String(Math.min(1.15, (root.current!.clientWidth - 48) / 1320, (innerHeight - 112) / 690)))
    fit()
    addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])
  useScroll(root, (reel, $, film) => {
    const wide = innerWidth > 999, track = $('.y-track')[0]
    if (wide) reel(track, 'top 100%', 'top 6%').from($('.y-pc--main'), { x: -260, rotate: -5, duration: 1 }, 0).from($('.y-pc--watch'), { y: 260, rotate: 12, duration: 1 }, 0.1).from($('.y-pc--s'), { y: (i) => 160 + i * 70, rotate: (i) => (i - 1) * 6, duration: 1, stagger: 0.06 }, 0.1)
      .fromTo($('.y-rule span'), { opacity: 0.12 }, { opacity: 1, duration: 0.14, stagger: 0.05, ease: 'none' }, 0.6)
    else $('.y-pc').forEach((c) => film(c, (tl) => { tl.from(c, { y: 60, opacity: 0, duration: 0.8, ease: 'expo.out', clearProps: 'transform,opacity' }) }, { at: 0.08 }))

    // the watch and the cables share one clock, and the scroll is that clock
    const sum = $('.y-sum b')[0], sec = $<SVGTextElement>('.y-sec')[0], count = $('.y-done b')[0]
    const v = { m: 0, s: 0 }, len = 3.4, run = 0.7
    const when = (s: number) => run + (s / 2.8) * len
    const play = (main: gsap.core.Timeline) => { main.fromTo(v, { m: 0 }, { m: 4800, duration: 0.7, ease: 'none', onUpdate: () => { sum.textContent = `₪${Math.round(v.m).toLocaleString('en-US')}` } }, 0)
      .fromTo(v, { s: 0 }, { s: 2.8, duration: len, ease: 'none', onUpdate: () => { sec.textContent = v.s.toFixed(1); count.textContent = String(PATCH.filter((p) => v.s >= p.at - 0.02).length) } }, run)
      .fromTo($('.y-arc'), { strokeDashoffset: RING }, { strokeDashoffset: RING * (1 - 2.8 / 3), duration: len, ease: 'none' }, run)
      .fromTo($('.y-hand7'), { rotate: 0, svgOrigin: '210 268' }, { rotate: angle(2.8), duration: len, ease: 'none' }, run)
    PATCH.forEach((p, i) => {
      main.fromTo($(`.y-pulse--${i}`), { strokeDasharray: '0 200', opacity: 1 }, { strokeDasharray: '100 200', duration: 0.6, ease: 'none' }, when(p.at) - 0.6)
        .fromTo($(`.y-plug--${i}`), { attr: { r: 14 }, opacity: 0 }, { attr: { r: 20 }, opacity: 0.7, duration: 0.25 }, when(p.at) - 0.05)
        .fromTo($(`.y-res--${i}`), { opacity: 0.16, x: 16 }, { opacity: 1, x: 0, duration: 0.35 }, when(p.at))
        .fromTo($(`.y-stop--${i}`), { scale: 0 }, { scale: 1, duration: 0.35, ease: 'back.out(2.4)' }, when(p.at))
    }) }
    // on the wide board the scroll is the clock; on a phone nothing holds still, so the same scene plays by itself
    if (wide) play(reel(track, 'top 24%', 'bottom 106%'))
    else film($('.y-pay__board')[0], (tl) => { play(tl); tl.timeScale(1.35) }, { at: 0.35 })
  })
  return (
    <section className="y-pay" ref={root} aria-labelledby="y-pay-t">
      <div className="y-track" style={{ '--len': 1.9 } as CSSProperties}><div className="y-hold"><div className="y-pay__grid">
        <Hd side id="y-pay-t" chip="פעולה אחת בעסק" icon="card" lines={['לקוח שילם.', 'כל השאר', 'קורה לבד.']} text="הלקוח, הצוות והיומן מתעדכנים באותו רגע, בלי שאף אחד ייגע." cta="בואו נחבר גם אצלכם" />
        <article className="y-pc y-pc--main y-pay__board">
          <h3>תשלום אחד,<br />חמישה עדכונים</h3><p>כל כלי מחובר ישר לתשלום.</p>
          <Stage w={848} h={576} className="y-patch">
            <div className="y-paid" dir="rtl">
              <p><i><I n="card" /></i><span><b>התקבל תשלום</b><small>9:41:07</small></span></p>
              <div className="y-sum"><b>₪4,800</b><small>.00</small></div>
              <small>כרטיס לדוגמה<br />מנוי שנתי</small>
              <p className="y-done"><u /><span><b>5</b> מתוך 5 הושלמו</span></p>
            </div>
            <svg className="y-wires" width="848" height="576">
              <defs>
                <linearGradient id="y-cb" x1="0" x2="1"><stop stopColor="#0a0a0c" /><stop offset=".55" stopColor="#2b2b31" /><stop offset="1" stopColor="#0c0c0f" /></linearGradient>
                <filter id="y-soft" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="6" /></filter>
              </defs>
              <rect x="516" y="256" width="58" height="230" rx="13" fill="#0e0e11" stroke="#2a2a30" />
              {PATCH.map((_, i) => (
                <g key={i}>
                  <path d={cable(i)} stroke="#4a3a33" strokeWidth="11" opacity=".26" filter="url(#y-soft)" transform="translate(0 13)" />
                  <circle cx="545" cy={IN_Y[i]} r="15" fill="#060607" stroke="#ff6800" strokeWidth="1.6" /><path d={`M537 ${IN_Y[i] - 7}a11 11 0 0 1 17 3`} stroke="#ffc39c" strokeWidth="1.8" />
                  <circle cx="334" cy={OUT_Y[i]} r="14" fill="#121215" stroke="#ffb487" strokeWidth="2.4" />
                  <path d={cable(i)} stroke="url(#y-cb)" strokeWidth="11" strokeLinecap="round" />
                  <path d={cable(i)} stroke="#85858f" strokeWidth="1.5" opacity=".75" transform="translate(0 -2.800)" />
                  {[340, 526].map((x) => <g key={x}><rect x={x} y={(x === 340 ? OUT_Y : IN_Y)[i] - 8} width="22" height="16" rx="3" fill="#1b1b1f" /><path d={`M${x + 4} ${(x === 340 ? OUT_Y : IN_Y)[i] - 8}v16m4-16v16m4-16v16m4-16v16`} stroke="#000" strokeWidth="1.5" /><path d={`M${x + 1} ${(x === 340 ? OUT_Y : IN_Y)[i] - 6}h20`} stroke="#8b8b95" opacity=".6" /></g>)}
                </g>
              ))}
            </svg>
            {/* the moving light lives in its own layer, so the shaded cables under it are painted once */}
            <svg className="y-wires y-live" width="848" height="576">
              {PATCH.map((_, i) => <g key={i}><path d={cable(i)} className={`y-pulse y-pulse--${i}`} pathLength={100} /><circle className={`y-plug--${i}`} cx="334" cy={OUT_Y[i]} r="17" fill="none" stroke="#ff6800" strokeWidth="5" opacity=".35" /></g>)}
            </svg>
            {PATCH.map((p, i) => <div key={p.t} className={`y-res y-res--${i}`} style={{ top: OUT_Y[i] - 25 }} dir="rtl"><App n={p.app} /><span><b>{p.t}</b><small>{p.s}</small></span><em><I n="check" s={2} />{p.at.toFixed(1)}+ שנ׳</em></div>)}
          </Stage>
          <ul className="y-pay__list" aria-hidden="true">{PATCH.map((p, i) => <li key={p.t} className={`y-res--${i}`}><App n={p.app} /><span><b>{p.t}</b><small>{p.s}</small></span><em>{p.at.toFixed(1)}+ שנ׳</em></li>)}</ul>
        </article>
        <article className="y-pc y-pc--watch">
          <div className="y-watch" aria-hidden="true">
            <svg viewBox="0 0 420 460" width="420" height="460">
              <defs>
                <linearGradient id="y-w1" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fdfdfe" /><stop offset=".35" stopColor="#a4abb7" /><stop offset=".6" stopColor="#eef0f4" /><stop offset="1" stopColor="#8e96a5" /></linearGradient>
                <radialGradient id="y-w2"><stop stopColor="#fff" /><stop offset=".8" stopColor="#fafbfd" /><stop offset="1" stopColor="#e6e9ef" /></radialGradient>
                <linearGradient id="y-w3" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#ffb27d" /><stop offset="1" stopColor="#ff6800" /></linearGradient>
                <linearGradient id="y-w4"><stop stopColor="#8a919e" /><stop offset=".3" stopColor="#fbfbfd" /><stop offset=".7" stopColor="#c6cbd4" /><stop offset="1" stopColor="#7c8492" /></linearGradient>
              </defs>
              <rect x="200" y="84" width="20" height="24" fill="url(#y-w4)" /><rect x="191" y="70" width="38" height="18" rx="4" fill="url(#y-w4)" /><path d="M197 70v18m5-18v18m5-18v18m5-18v18m5-18v18m5-18v18" stroke="#6f7786" strokeWidth=".8" />
              <circle cx="210" cy="268" r="169" fill="url(#y-w1)" /><circle cx="210" cy="268" r="158" fill="url(#y-w2)" stroke="#c3c9d4" />
              <g stroke="#23262e">{Array.from({ length: 60 }, (_, i) => { const a = (i * 6 * Math.PI) / 180, l = i % 20 === 0 ? 20 : 12; return <path key={i} strokeWidth={i % 20 === 0 ? 2 : 1} opacity={i % 20 === 0 ? 1 : 0.55} d={`M${(210 + Math.sin(a) * 154).toFixed(2)} ${(268 - Math.cos(a) * 154).toFixed(2)}L${(210 + Math.sin(a) * (154 - l)).toFixed(2)} ${(268 - Math.cos(a) * (154 - l)).toFixed(2)}`} /> })}</g>
              <circle cx="210" cy="268" r="117" fill="none" stroke="#e9ecf3" strokeWidth="13" />
              <circle className="y-arc" cx="210" cy="268" r="117" fill="none" stroke="url(#y-w3)" strokeWidth="13" strokeLinecap="round" transform="rotate(-90 210 268)" strokeDasharray={RING} strokeDashoffset={RING * (1 - 2.8 / 3)} />
              <g fill="#33363f" fontSize="15" textAnchor="middle"><text x="210" y="189">0</text><text x="284" y="316">1</text><text x="136" y="316">2</text></g>
              <text className="y-sec" x="210" y="284" textAnchor="middle" fontSize="54" fontWeight="500" letterSpacing="-3" fill="#0b0c10">2.8</text><text x="210" y="309" textAnchor="middle" fontSize="15" fill="#5a5f6c">שניות</text>
              <g className="y-hand7" transform="rotate(336 210 268)"><circle cx="210" cy="151" r="10" fill="#fff" stroke="#ff6800" strokeWidth="4" /></g>
            </svg>
            {PATCH.map((p, i) => { const a = (angle(p.at) * Math.PI) / 180; return <span key={i} className={`y-stop--${i}`} style={{ left: 210 + Math.sin(a) * 117 - 16, top: 268 - Math.cos(a) * 117 - 16 }}><App n={p.app} /></span> })}
          </div>
          <h3>חמש פעולות, שעון אחד</h3>
        </article>
        <article className="y-pc y-pc--s">
          <div className="y-rule" aria-hidden="true">{RULE.flatMap((r, i) => [i ? ' ' : '', typeof r === 'string' ? <span key={i}>{r}</span> : <span key={i} className="b"><App n={r[0]} /><b>{r[1]}</b></span>])}</div>
          <h3>כותבים את הכלל במשפט</h3>
        </article>
        <article className="y-pc y-pc--s">
          <div className="y-wait" aria-hidden="true"><s className="y-trybar" />{(['x', 'x', 'check'] as const).map((n, i) => <i key={i} className={`y-try${i === 2 ? ' ok' : ''}`}><I n={n} s={2.2} /></i>)}</div>
          <h3>כלי לא ענה? המערכת מנסה שוב</h3>
        </article>
        <article className="y-pc y-pc--s">
          <div className="y-eight" aria-hidden="true">{EIGHT.map((a) => <App key={a} n={a} />)}</div>
          <h3>עובד עם הכלים שכבר יש לכם</h3>
        </article>
      </div></div></div>
    </section>
  )
}

/* ═════════ 9. Client portal: a pastel board around the mark ═════════ */

export function Portal() {
  const root = useRef<HTMLElement>(null)
  useScroll(root, (_, $, film) => {
    const cards = $('.y-pt'), wide = innerWidth > 960
    rise(film, $('.y-board')[0], cards)
    if (wide) film($('.y-board')[0], (tl) => { tl.from($('.y-disc'), { scale: 0, rotate: -160, duration: 1, ease: 'back.out(1.5)' }, 0.7) }, { at: 0.3 })
    cards.forEach((c, i) => {
      const q = (x: string) => [...c.querySelectorAll<HTMLElement>(x)]
      film(c, (tl) => {
        tl.fromTo(q('.y-rings'), { scale: 0.7, opacity: 0, transformOrigin: '50% 50%' }, { scale: 1.05, opacity: 1, transformOrigin: '50% 50%', duration: 1.4 }, 0)
          .from(q('.y-pt__art > *:not(.y-kan)'), { y: 70, opacity: 0, stagger: 0.1 }, 0)
        if (i === 0) { tl.from(q('.up'), { y: 40, scale: 0.9, opacity: 0, stagger: 0.12, ease: 'back.out(1.6)' }, 0.35).from(q('.y-app7 aside span'), { x: 18, opacity: 0, stagger: 0.05, duration: 0.4 }, 0.3).from(q('.k2 s b'), { scaleX: 0, transformOrigin: '100% 50%', duration: 0.5, stagger: 0.18 }, 0.75); q('.up strong').forEach((n) => count(tl, n, 0.5, 1)) }
        if (i === 1) { tl.from(q('.y-front'), { x: 50, rotate: 10, ease: 'back.out(1.6)' }, 0.3); q('strong').forEach((n) => count(tl, n, 0.3)) }
        if (i === 2) tl.from(q('.y-kan > div'), { y: 60, opacity: 0, stagger: 0.09 }, 0).fromTo(q('.y-kan'), { x: -10 }, { x: 84, duration: 1.1, ease: 'power3.inOut' }, 0.6)
        if (i === 3) tl.fromTo(q('.y-msg .y-ch'), { opacity: 0 }, { opacity: 1, duration: 0.03, stagger: 0.016, ease: 'none' }, 0.4)
        if (i === 4) tl.from(q('.y-bub'), { scale: 0, stagger: 0.1, ease: 'back.out(2)' }, 0.2)
        if (i === 5) tl.from(q('.r'), { opacity: 0, x: 40, duration: 0.45, stagger: 0.13 }, 0.4)
      }, { at: 0.5, delay: wide ? 0.3 + (i % 3) * 0.12 : 0.1 })
    })
  })
  const rings = <svg className="y-rings" viewBox="0 0 400 400" aria-hidden="true">{[60, 90, 120, 150, 180].map((r) => <circle key={r} cx="200" cy="200" r={r} />)}</svg>
  return (
    <section className="y-portal" ref={root} aria-labelledby="y-portal-t">
      <div className="wrap"><Hd id="y-portal-t" chip="פורטל לקוחות" icon="user" lines={['אזור אישי', 'לכל לקוח שלכם.']} text="הלקוח נכנס ורואה לבד מה מצב הפרויקט, מה צריך לאשר וכמה נשאר לשלם. בלי לשאול ״מה קורה עם זה?״" cta="רוצה פורטל ללקוחות" /></div>
      <div className="y-board">
        <article className="y-pt y-pt--a">{rings}
          <h3>אזור אישי לכל לקוח</h3><p>מצב הפרויקט, המסמכים והתשלומים, בכניסה אחת.</p>
          <div className="y-pt__art" aria-hidden="true">
            <div className="y-app7">
              <aside><p><R />הלוגו שלכם</p>{(['home', 'list', 'chat', 'user', 'card', 'chart'] as const).map((n, i) => <span key={n}><I n={n} />{['בית', 'משימות', 'הודעות', 'צוות', 'חשבוניות', 'דוחות'][i]}</span>)}</aside>
              <div><p>שלום, לקוח לדוגמה!</p><div className="up k"><small>שלבים שהושלמו</small><strong>6 <em>מתוך 8</em></strong><small className="q">השלב הבא: בדיקות</small></div><div className="up k k2"><small>התקדמות</small><s><b /><b /></s><strong className="n">75%</strong><small className="q">מהפרויקט</small></div></div>
            </div>
          </div>
        </article>
        <article className="y-pt y-pt--b">
          <h3>שעות ומנויים</h3><p>כמה נוצל, כמה נשאר ומתי מתחדש.</p>
          <div className="y-pt__art" aria-hidden="true"><div className="k y-back"><small>הסכם</small><strong>24</strong><small className="q">שעות בחודש</small></div><div className="k y-front"><small>שעות פנויות</small><strong>15 <em>שע׳</em></strong><small className="q">מתחדש בתחילת החודש</small></div></div>
        </article>
        <article className="y-pt y-pt--c">
          <h3>בקשות ומשימות</h3><p>הלקוח מוסיף בקשה, והצוות רואה אותה מיד.</p>
          <div className="y-pt__art" aria-hidden="true"><div className="y-kan">{[['בהמתנה', 'להוסיף תמונות לעמוד הבית', 'רגיל', 'לעדכן שעות פתיחה', 'רגיל'], ['בעבודה', 'באנר חדש למבצע החג', 'דחוף', 'תיקון יישור בגרסת הנייד', 'רגיל'], ['לאישור', 'טקסט חדש לעמוד השירות', 'גבוה', 'סבב תיקונים אחרון', 'רגיל']].map((c, i) => <div key={i}><b>{c[0]}</b>{[1, 3].map((k) => <p key={k}>{c[k]}<span><u className={c[k + 1] === 'רגיל' ? 'g' : ''} />{c[k + 1]}<img loading="lazy" src={FACES[(i * 2 + k) % 10]} alt="" /></span></p>)}</div>)}</div></div>
        </article>
        <article className="y-pt y-pt--d y-pt--low">{rings}
          <div className="y-pt__art" aria-hidden="true"><div className="y-msg"><div><p><img loading="lazy" src={FACES[4]} alt="" />לקוחה לדוגמה<small>10:24</small></p><Typed>אפשר להחליף את התמונה בראש העמוד? יש לנו צילומים חדשים.</Typed></div><p className="y-reply"><span><Typed>בטח, מעלים היום</Typed></span><i><I n="send" /></i></p></div></div>
          <h3>שיחה במקום אחד</h3><p>כל ההודעות ליד הפרויקט.</p>
        </article>
        <article className="y-pt y-pt--e y-pt--low">{rings}
          <div className="y-pt__art" aria-hidden="true">{(['whatsapp', 'gmail', 'calendar', 'drive'] as const).map((a, i) => <span key={a} className={`y-bub y-bub--${i}`}><App n={a} /></span>)}</div>
          <h3>מחובר לכלים שלכם</h3><p>בלי להעתיק מידע ממקום למקום.</p>
        </article>
        <article className="y-pt y-pt--f y-pt--low">
          <div className="y-pt__art" aria-hidden="true">
            <div className="y-repb">{['ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'].map((m) => <p key={m}><b>דוח {m}</b><span>2026</span><span>PDF</span><I n="down" /></p>)}</div>
            <div className="y-repf"><p><b>דוח דצמבר</b><i><I n="down" s={2} /></i></p><p className="h"><span>משימה</span><span>שעות</span><span>מצב</span></p>{[['שיפור הטופס בנייד', '12:30', 'בפיתוח', 't-gold'], ['מסך לקוח חדש', '8:45', 'אצל הלקוח', 't-blue'], ['עיצוב מסך הדוחות', '3:15', 'בעיצוב', 't-peach']].map((r) => <p key={r[0]} className="r"><span>{r[0]}</span><span>{r[1]}</span><em className={`y-tag ${r[3]}`}>{r[2]}</em></p>)}</div>
          </div>
          <h3>דוחות שנוצרים לבד</h3><p>בסוף החודש הלקוח מקבל סיכום מסודר, בלי שמישהו יושב להכין אותו.</p>
        </article>
        <div className="y-disc" aria-hidden="true"><i><R /></i></div>
      </div>
    </section>
  )
}

