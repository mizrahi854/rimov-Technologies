/*
  Walkthrough recorder for the /systems demos.
  Run it as a Playwright function (it receives `page`) against the dev server, with KEY set to one demo:
  it films the live demo window at its in-page size, saves <key>.webm and <key>-poster.jpg into
  public/media/systems/video/, and returns the clip metadata and the WebVTT captions to write next to them.
  Demo data only: nothing is sent anywhere, the demos keep all state in memory.
*/
async (page) => {
  const KEY = '__KEY__'
  const ORIGIN = 'http://localhost:5180'
  const OUT = '__OUT__'

  const SCENES = {
    crm: [
      ['cap', 'ליד חדש נכנס מהטופס באתר'], ['wait', 700], ['move', '.cb-slot'], ['wait', 1300],
      ['cap', 'פותחים את התיק: פרטים והיסטוריית פניות'], ['click', '.cb-slot'], ['wait', 1900], ['move', '.cf__log'], ['wait', 1300],
      ['cap', 'מעבירים לטיפול ושולחים הצעת מחיר'], ['click', '.cf .dx-btn'], ['wait', 1500], ['click', '.cf .dx-btn'], ['wait', 1300], ['move', '.cf__quote'], ['wait', 1300],
      ['cap', 'הצינור והיומן מתעדכנים מעצמם'], ['move', '.pl__deal.is-focus'], ['wait', 2000], ['move', '.cb-agenda .is-new'], ['wait', 2600],
    ],
    cal: [
      ['cap', 'שבוע עמוס, ושלושה חלונות פנויים'], ['wait', 800], ['move', '.cal__free button'], ['wait', 1100],
      ['cap', 'בוחרים חלון ושירות, ומאשרים'], ['click', '.cal__free button'], ['wait', 1300], ['click', '.cal-book .dx-seg button:nth-child(2)'], ['wait', 900], ['click', '.cal-book .dx-btn'], ['wait', 1300],
      ['cap', 'התור נכנס ליומן, והתפוסה עלתה'], ['move', '.cal__day li.is-new'], ['wait', 1800], ['move', '.cal__occ'], ['wait', 2600],
    ],
    ops: [
      ['cap', 'משימה חדשה בפרויקט, עדיין בלי אחראי'], ['wait', 700], ['move', '.pj-task[aria-pressed="true"]'], ['wait', 1300],
      ['cap', 'משבצים את אבי ומפעילים טיימר'], ['click', '.pj-do .dx-seg button:nth-child(1)'], ['wait', 800], ['click', '.pj-do .dx-btn'], ['wait', 3400],
      ['cap', 'מסמנים שבוצע, וההתקדמות עולה'], ['click', '.pj-do .dx-btn'], ['wait', 900], ['move', '.pj__gauge'], ['wait', 1800], ['move', '.pj__team'], ['wait', 2000],
    ],
    bill: [
      ['cap', 'שלושה חשבונות עדיין פתוחים'], ['wait', 700], ['move', '.bl__kpis'], ['wait', 1300],
      ['cap', 'גל שיווק שילמו: רושמים את התשלום'], ['click', '.bl__table tbody th button'], ['wait', 1100], ['click', '.bl-pay .dx-seg button:nth-child(2)'], ['wait', 800], ['click', '.bl-pay .dx-btn'], ['wait', 1300],
      ['cap', 'היתרה, היעד והגרף מתעדכנים יחד'], ['move', '.bl__gauge'], ['wait', 1800], ['move', '.bl__chart'], ['wait', 2400],
    ],
    site: [
      ['cap', 'עמוד פרויקט באתר, כרגע מפורסם'], ['wait', 700], ['move', '.cms__edit input'], ['wait', 1000],
      ['cap', 'משנים כותרת ותמונה בטיוטה'], ['type', '.cms__edit input', 'דירת גן עם מרפסת בפרדס'], ['wait', 600], ['click', '.dx-imgs button:nth-child(3)'], ['wait', 1100],
      ['cap', 'בודקים בתצוגה מקדימה ומפרסמים'], ['click', '.cms__acts .dx-reset'], ['wait', 1800], ['click', '.cms__acts .dx-btn'], ['wait', 900], ['move', '.cms__prev figcaption'], ['wait', 2200],
    ],
    data: [
      ['cap', 'לידים, סגירות והכנסות של 30 יום'], ['wait', 700], ['move', '.dx-kpis'], ['wait', 1400],
      ['cap', 'מחליפים טווח, וכל המספרים זזים יחד'], ['click', '.dx--data .dx-seg button:nth-child(1)'], ['wait', 1700], ['click', '.dx--data .dx-seg button:nth-child(3)'], ['wait', 1700],
      ['cap', 'מעבירים את העכבר על הגרף לפרטים'], ['sweep', '.dx-chart--line svg'], ['wait', 1600],
    ],
  }

  const root = `.ws[data-key="${KEY}"] `
  // Lift the window's screen out of the page flow so it fills the viewport, untouched by page effects.
  const capture = (p) => p.evaluate((sel) => {
    const el = document.querySelector(sel + '.ws__live')
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      for (const [k, v] of [['transform', 'none'], ['filter', 'none'], ['backdrop-filter', 'none'], ['-webkit-backdrop-filter', 'none'], ['contain', 'none'], ['will-change', 'auto'], ['opacity', '1'], ['clip-path', 'none'], ['visibility', 'visible']]) a.style.setProperty(k, v, 'important')
    }
    // only the window's screen stays: hide the header, the site cursor and every other branch of the page
    for (let a = el; a && a !== document.body; a = a.parentElement) for (const sib of a.parentElement.children) if (sib !== a) sib.style.setProperty('visibility', 'hidden', 'important')
    document.querySelectorAll('.cursor, header').forEach((x) => x.style.setProperty('display', 'none', 'important'))
    Object.assign(el.style, { position: 'fixed', inset: '0 auto auto 0', width: '100vw', height: '100vh', zIndex: '2147483000', background: 'var(--tint)', overflow: 'hidden' })
    document.documentElement.style.overflow = 'hidden'
    const c = document.createElement('div')
    c.id = 'cap-cur'
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', width: '22px', height: '22px', margin: '-11px 0 0 -11px', borderRadius: '50%', background: 'rgba(16,16,16,.82)', boxShadow: '0 0 0 3px rgba(255,255,255,.92), 0 6px 16px rgba(0,0,0,.28)', zIndex: '2147483647', pointerEvents: 'none', opacity: '0', transition: 'transform .75s cubic-bezier(.22,1,.36,1), opacity .3s, scale .15s', transform: `translate(${innerWidth * 0.55}px, ${innerHeight * 0.62}px)` })
    document.body.appendChild(c)
  }, root)

  const open = async (p) => {
    await p.goto(`${ORIGIN}/systems?capture`, { waitUntil: 'networkidle' })
    await p.evaluate((sel) => { document.querySelector(sel).scrollIntoView({ block: 'center' }) }, root)
    await p.waitForTimeout(1400)
    await capture(p)
    await p.waitForTimeout(500)
  }
  const center = (p, sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 40) } }, root + sel)
  const cursorTo = (p, pt) => p.evaluate(({ x, y }) => { const c = document.getElementById('cap-cur'); c.style.opacity = '1'; c.style.transform = `translate(${x}px, ${y}px)` }, pt)
  const press = (p, on) => p.evaluate((v) => { document.getElementById('cap-cur').style.scale = v ? '.78' : '1' }, on)

  async function run(p, fast, marks, tick) {
    for (const [op, sel, text] of SCENES[KEY]) {
      if (op === 'cap') { marks.push({ t: Date.now(), text: sel }); continue }
      if (op === 'wait') { await p.waitForTimeout(fast ? 120 : sel); tick(); continue }
      const pt = await center(p, sel)
      if (op === 'move' || op === 'click' || op === 'type' || op === 'sweep') { await cursorTo(p, pt); await p.mouse.move(pt.x, pt.y); await p.waitForTimeout(fast ? 50 : 800) }
      if (op === 'click') { await press(p, true); await p.mouse.click(pt.x, pt.y); await p.waitForTimeout(140); await press(p, false) }
      if (op === 'type') { await p.mouse.click(pt.x, pt.y, { clickCount: 3 }); await p.keyboard.type(text, { delay: fast ? 0 : 75 }) }
      if (op === 'sweep') {
        const box = await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, r: r.right, y: r.top + r.height * 0.55 } }, root + sel)
        for (let i = 0; i <= 14; i++) { const x = box.r - ((box.r - box.l) * i) / 14; await cursorTo(p, { x, y: box.y }); await p.mouse.move(x, box.y); await p.waitForTimeout(fast ? 10 : 140) }
      }
      tick()
    }
  }

  const browser = page.context().browser()

  // 1. measure: the window's width in the page at 1440px, and its tallest state during the scene
  const m = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const mp = await m.newPage()
  await mp.goto(`${ORIGIN}/systems?capture`, { waitUntil: 'networkidle' })
  const W = await mp.evaluate((s) => Math.round(document.querySelector(s + '.ws__live').offsetWidth / 2) * 2, root)
  await mp.setViewportSize({ width: W, height: 900 })
  await open(mp)
  let H = 0
  const measure = async () => { H = Math.max(H, await mp.evaluate((s) => (() => { const el = document.querySelector(s + '.ws__live'), cs = getComputedStyle(el); return el.firstElementChild.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) })(), root)) }
  await measure()
  const first = await mp.evaluate((s) => (() => { const el = document.querySelector(s + '.ws__live'), cs = getComputedStyle(el); return el.firstElementChild.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) })(), root)
  await run(mp, true, [], () => {})
  await measure()
  await m.close()
  H = Math.ceil(Math.max(H, first) / 2) * 2

  // 2. record
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: OUT + '/raw', size: { width: W, height: H } } })
  const p = await ctx.newPage()
  const t0 = Date.now()
  await open(p)
  await p.screenshot({ path: `${OUT}/${KEY}-poster.jpg`, type: 'jpeg', quality: 84 })
  const start = (Date.now() - t0) / 1000 + 0.15
  const marks = []
  const tS = Date.now()
  await run(p, false, marks, () => {})
  await p.waitForTimeout(400)
  const end = (Date.now() - tS) / 1000
  await ctx.close()
  await p.video().saveAs(`${OUT}/${KEY}.webm`)
  await p.video().delete()

  const ts = (s) => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), mi = Math.floor(ms / 60000) % 60, se = Math.floor(ms / 1000) % 60, r = ms % 1000; return `${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}:${String(se).padStart(2, '0')}.${String(r).padStart(3, '0')}` }
  const rel = marks.map((k) => (k.t - tS) / 1000)
  const vtt = 'WEBVTT\n\n' + marks.map((k, i) => `${i + 1}\n${ts(start + rel[i])} --> ${ts(start + (i + 1 < rel.length ? rel[i + 1] : end))}\n${k.text}\n`).join('\n')
  return { key: KEY, w: W, h: H, start: +start.toFixed(2), length: +end.toFixed(2), vtt }
}
