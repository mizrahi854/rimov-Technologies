/**
 * Draws the icon files and the share images from the official vectors (public/favicon.svg, src/assets/wordmark.ts).
 * Not part of the build: run by hand when a page title or the logo changes, and commit the result.
 *   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/brand-images.mjs
 */
import { readFile, writeFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright')
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), pub = join(root, 'public')
const { WORDMARK_PATH, WORDMARK_VIEWBOX } = await import('../src/assets/wordmark.ts')
const { CONTENT } = await import('../src/data/content.ts')
const svg = await readFile(join(pub, 'favicon.svg'), 'utf8')
const font = async (f) => `url(data:font/woff2;base64,${(await readFile(join(root, 'node_modules/@fontsource-variable/rubik/files', f))).toString('base64')}) format('woff2')`
const rubik = `@font-face{font-family:R;src:${await font('rubik-hebrew-wght-normal.woff2')};font-weight:300 900;unicode-range:U+0590-05FF,U+20AA}@font-face{font-family:R;src:${await font('rubik-latin-wght-normal.woff2')};font-weight:300 900;unicode-range:U+0000-00FF,U+2000-206F}`

const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage()
async function icon(size, square) {
  await p.setViewportSize({ width: size, height: size })
  await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${square ? svg.replace('rx="16"', 'rx="0"') : svg}`)
  return p.screenshot({ omitBackground: true })
}
await writeFile(join(pub, 'icon-192.png'), await icon(192))
await writeFile(join(pub, 'icon-512.png'), await icon(512))
await writeFile(join(pub, 'apple-touch-icon.png'), await icon(180, true))
// favicon.ico: 16, 32 and 48 px, each stored as PNG
const sizes = [16, 32, 48], imgs = []
for (const s of sizes) imgs.push(await icon(s))
const dir = Buffer.alloc(6 + 16 * sizes.length)
dir.writeUInt16LE(1, 2); dir.writeUInt16LE(sizes.length, 4)
let at = dir.length
sizes.forEach((s, i) => { const o = 6 + 16 * i; dir[o] = s; dir[o + 1] = s; dir.writeUInt16LE(1, o + 4); dir.writeUInt16LE(32, o + 6); dir.writeUInt32LE(imgs[i].length, o + 8); dir.writeUInt32LE(at, o + 12); at += imgs[i].length })
await writeFile(join(pub, 'favicon.ico'), Buffer.concat([dir, ...imgs]))

/*
  Share images (WhatsApp, Facebook, LinkedIn): the logo and a short title on white, an object on a vivid ground beside them.
  The guides' covers are taken from the running site, so they are always the same drawing:
    SITE=http://localhost:5181 (npm run dev)
*/
const site = process.env.SITE || 'http://localhost:5181'
const data = async (f) => `data:image/webp;base64,${(await readFile(join(pub, f))).toString('base64')}`
const covers = {}
await p.setViewportSize({ width: 1400, height: 900 })
await p.goto(`${site}/guides`)
await p.waitForSelector('.pg-shelf .gc')
for (const g of CONTENT.filter((c) => c.kind === 'guide')) covers[g.path] = await p.locator(`.pg-shelf a[href="${g.path}"] .gc svg`).evaluate((e) => { e.querySelectorAll('[data-lift]').forEach((x) => { x.removeAttribute('transform'); x.removeAttribute('style') }); return e.outerHTML })

const OR = 'linear-gradient(140deg,#ff7a35,#f04a06 48%,#d63804)', VI = 'linear-gradient(140deg,#a48cff,#7350f2 60%,#5a39d6)', BK = 'linear-gradient(140deg,#3a3c43,#141518 46%,#000)', SI = 'linear-gradient(140deg,#eceef2,#cfd2d9 60%,#dfe1e6)'
const ground = { '/guides/website-cost': OR, '/guides/how-to-choose-web-company': VI, '/guides/custom-crm-vs-off-the-shelf': BK, '/guides/custom-software-process': SI }
const work = async (wide, phone) => `<div class="w"><img src="${await data(wide)}"><img src="${await data(phone)}"></div>`
const object = async (c) => {
  if (c.kind === 'guide') return [ground[c.path], covers[c.path]]
  const a = c.art
  if (!a) return [null, `<img class="sc" src="${await data('/media/brand/sculpture.webp')}">`]
  if (a.kind === 'work') return [BK, await work(a.wide, a.phone)]
  return [a.kind === 'wide' ? VI : OR, `<img class="${a.kind}" src="${await data(a.src)}">`]
}
const sculpture = { kind: 'about' }
const shots = [
  ['home', 'טכנולוגיה שנבנית', 'סביב העסק שלכם', sculpture],
  ['systems', 'מערכות ניהול ו־CRM', 'בהתאמה אישית', CONTENT.find((c) => c.path === '/services/apps')],
  ['guides', 'מדריכים', 'לפני שבונים', CONTENT.find((c) => c.path === '/guides/website-cost')],
  ['work-yoska-klain', 'פרויקט', 'יוסק׳ה קליין', CONTENT.find((c) => c.path === '/services/brand-websites')],
  ['work-eshkar', 'פרויקט קונספט', 'אשכר נדל״ן', CONTENT.find((c) => c.path === '/services/ui-ux')],
  ...CONTENT.map((c) => (c.kind === 'about' ? ['about', 'מעצבים ומפתחים', 'באותו מקום', c] : [c.path.slice(1).replace(/\//g, '-'), c.h1.slice(0, -c.strong.length).trim(), c.strong, c])),
]
await p.goto('about:blank')
await p.setViewportSize({ width: 1200, height: 630 })
for (const [name, light, strong, from] of shots) {
  const [bg, art] = await object(from)
  const long = Math.max(light.length, strong.length)
  await p.setContent(`<style>${rubik}*{margin:0;box-sizing:border-box}
    body{width:1200px;height:630px;position:relative;overflow:hidden;background:linear-gradient(120deg,#e9e9ec,#fff 60%);color:#17181b;font-family:R;direction:rtl}
    .logo{position:absolute;right:64px;top:66px;width:400px}
    .t{position:absolute;right:64px;bottom:62px;width:560px}
    h1{font-size:${long > 21 ? 54 : long > 15 ? 62 : 72}px;line-height:1.06;font-weight:300;letter-spacing:-.03em;text-wrap:balance}
    strong{display:block;font-weight:750}
    .o{position:absolute;left:28px;top:28px;bottom:28px;width:530px;border-radius:40px;display:grid;place-items:center;overflow:hidden;${bg ? `background:radial-gradient(90% 70% at 18% 0,rgba(255,255,255,.34),transparent 60%),${bg}` : 'overflow:visible'}}
    .o svg{width:560px;height:auto}
    .device{height:560px;filter:drop-shadow(0 30px 26px rgba(90,20,0,.45))}
    .wide{width:490px;filter:drop-shadow(0 30px 30px rgba(30,12,110,.5))}
    .panel{width:470px;border-radius:16px;box-shadow:0 34px 50px -16px rgba(90,20,0,.65)}
    .sc{width:560px;filter:drop-shadow(0 30px 40px rgba(214,56,4,.28))}
    .w{position:relative;width:440px}.w img{display:block;width:100%;border-radius:14px;box-shadow:0 30px 50px -16px #000}
    .w img+img{position:absolute;width:112px;right:-22px;bottom:-34px;border-radius:20px;border:5px solid #0b0c0e}</style>
    <svg class="logo" viewBox="${WORDMARK_VIEWBOX}"><path fill="#17181b" fill-rule="evenodd" d="${WORDMARK_PATH}"/></svg>
    <div class="o">${art}</div><div class="t"><h1>${light} <strong>${strong}</strong></h1></div>`)
  await p.evaluate(() => document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode()))))
  await p.screenshot({ path: join(pub, 'og', `v2-${name}.jpg`), type: 'jpeg', quality: 88 })
}
await b.close()
console.log(`icons + ${shots.length} share images`)
