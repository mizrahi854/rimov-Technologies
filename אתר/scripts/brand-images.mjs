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

const shots = [
  ['home', 'בניית אתרים ומערכות בהתאמה לעסק שלכם', 'אתרים · CRM · אפליקציות · אוטומציות'],
  ['systems', 'מערכות ניהול ו-CRM בהתאמה אישית', 'רימוב טכנולוגיות'],
  ['guides', 'מדריכים לפני שבונים', 'אתרים · CRM · תוכנה'],
  ['work-yoska-klain', 'יוסק׳ה קליין', 'אתר תדמית', '/media/projects/yoska-1.webp'],
  ['work-eshkar', 'אשכר נדל״ן', 'פרויקט קונספט', '/media/projects/eshkar-2.webp'],
  ...CONTENT.map((c) => [c.path.slice(1).replace(/\//g, '-'), c.h1, c.kind === 'guide' ? 'מדריך' : c.kind === 'service' ? 'שירות' : 'סטודיו דיגיטלי ובית תוכנה']),
]
await p.setViewportSize({ width: 1200, height: 630 })
for (const [name, title, sub, pic] of shots) {
  const src = pic && `data:image/webp;base64,${(await readFile(join(pub, pic))).toString('base64')}`
  await p.setContent(`<style>${rubik}*{margin:0;box-sizing:border-box}
    body{width:1200px;height:630px;position:relative;overflow:hidden;background:radial-gradient(620px 460px at 100% 100%,#ff5a00,#a83c08 34%,#2b1509 66%,transparent 82%),#101010;color:#fff;font-family:R;direction:rtl}
    svg{position:absolute;left:80px;top:80px;width:260px}
    div{position:absolute;right:80px;bottom:72px;width:${pic ? 470 : 1040}px}
    h1{font-size:${pic ? 72 : title.length > 34 ? 78 : 92}px;line-height:1.06;font-weight:650;letter-spacing:-.03em;text-wrap:balance}
    p{margin-top:22px;font-size:30px;font-weight:500;color:#ece5e0}
    img{position:absolute;left:80px;top:170px;width:560px;border-radius:16px 16px 0 0;height:460px;object-fit:cover;object-position:top}</style>
    <svg viewBox="${WORDMARK_VIEWBOX}"><path fill="#fff" fill-rule="evenodd" d="${WORDMARK_PATH}"/></svg>${pic ? `<img src="${src}">` : ''}<div><h1>${title}</h1><p>${sub}</p></div>`)
  await p.evaluate(() => document.fonts.ready.then(() => Promise.all([...document.images].map((i) => i.decode()))))
  await p.screenshot({ path: join(pub, 'og', `${name}.jpg`), type: 'jpeg', quality: 86 })
}
await b.close()
console.log(`icons + ${shots.length} share images`)
