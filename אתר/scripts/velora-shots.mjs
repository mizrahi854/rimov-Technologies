// Full-quality PNGs of the Velora screens (1920×1080 at 2x). Needs the dev server: npm run dev -- --port 5180
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const SCREENS = [['01-login', '#login'], ['02-dashboard', '#home'], ['03-pipeline', '#pipeline'], ['04-deals', '#deals'], ['05-deal', '#deal'], ['06-customers', '#customers'], ['07-customer', '#customer'], ['08-messages', '#messages'], ['09-calendar', '#calendar'], ['10-reports', '#reports'], ['11-forecasts', '#forecasts'], ['12-automations', '#automations'], ['13-quote', '#quote'], ['14-search', '&over=search#home'], ['15-new-deal', '&over=new#pipeline'], ['16-assistant', '&over=ai#home'], ['dark-dashboard', '&dark#home'], ['dark-quote', '&dark#quote'], ['menu', '&menu#home']]
const base = process.env.VELORA_URL ?? 'http://localhost:5180/velora.html'
mkdirSync('screenshots', { recursive: true })
const browser = await chromium.launch({ channel: 'chromium' })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 })
const errors = []
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(String(e)))
for (const [name, hash] of SCREENS) {
  await page.goto('about:blank')
  await page.goto(`${base}?still&blur${hash}`, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: `screenshots/${name}.png` })
  // text that does not fit its box, or a card whose content is taller than the card
  console.log(name, await page.evaluate(() => [...document.querySelectorAll('.v-card, .v-deal, .v-slot, .v-card :is(h2, h3, p, footer, li), .v-btn, .v-tile, .v-drawer__nav, .v-win, .v-node, .v-login form')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 3).map((e) => `${e.className || e.tagName}: ${e.textContent.slice(0, 30)} ${e.scrollWidth}/${e.clientWidth} ${e.scrollHeight}/${e.clientHeight}`)))
}
// the same pages on a phone, 390×844 at 3x
const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage()
phone.on('pageerror', (e) => errors.push(String(e)))
for (const [name, hash] of SCREENS) {
  await phone.goto('about:blank')
  await phone.goto(`${base}?still&blur${hash}`, { waitUntil: 'networkidle' })
  await phone.evaluate(() => document.fonts.ready)
  await phone.screenshot({ path: `screenshots/phone-${name}.png` })
}
console.log('errors:', errors)
await browser.close()
