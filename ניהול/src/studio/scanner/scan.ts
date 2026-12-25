import 'server-only';
import { randomUUID } from 'node:crypto';
import type { Browser, Page } from 'playwright-core';
import sharp from 'sharp';
import { DEVICES, launchBrowser, newGuardedContext, type DeviceName } from './browser';
import { collectLinksInPage, siteColorsInPage, detectSectionsInPage, prepareInPage, acceptConsentInPage, type RawSection } from './page-scripts';
import { assertPublicHost, parseTarget } from './ssrf';

export type Progress = (message: string) => void;

export interface ScannedSection {
  id: string;
  device: DeviceName;
  label: string;
  y: number;
  /** Height of the block on the page (CSS px). */
  blockHeight: number;
  kind: 'hero' | 'section' | 'footer';
  /** 0..1 visual-interest score. */
  score: number;
  image: Buffer;
  width: number;
  height: number;
}

export interface DeviceScan {
  device: DeviceName;
  pageHeight: number;
  sections: ScannedSection[];
  overview: { image: Buffer; width: number; height: number; scale: number } | null;
}

export interface ScanResult {
  url: string;
  title: string;
  desktop: DeviceScan;
  mobile: DeviceScan;
  links: { href: string; label: string }[];
}

const MAX_SECTIONS = 8;
const OVERVIEW_WIDTH = { desktop: 520, mobile: 300 } as const;
const MAX_OVERVIEW_CSS_HEIGHT = 14000;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function toStoredImage(png: Buffer) {
  const out = await sharp(png).webp({ quality: 92, effort: 2 }).toBuffer({ resolveWithObject: true });
  return { image: out.data, width: out.info.width, height: out.info.height };
}

/** Opens the URL, waits for fonts / images / animations, and scrolls once through the whole page. */
async function openAndPrepare(page: Page, url: string) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await page.waitForLoadState('load', { timeout: 15_000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: 6_000 }).catch(() => {});
  // A visitor accepts the cookie banner first; then the page is scrolled and captured in its real, banner-free state.
  const accepted = await within(page.evaluate(acceptConsentInPage), 9_000, 'consent').catch(() => 0);
  if (accepted) console.log('[studio] consent accepted');
  const r = await within(page.evaluate(prepareInPage), 45_000, 'prepare').catch(() => null);
  const accepted2 = await within(page.evaluate(acceptConsentInPage), 6_000, 'consent2').catch(() => 0);
  if (accepted2) console.log('[studio] consent accepted after scroll');
  return r?.height ?? 0;
}

/** Rejects if a step hangs (a frozen renderer would otherwise eat the whole function budget). */
function within<T>(p: Promise<T>, ms: number, what: string): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([p, new Promise<never>((_, rej) => { t = setTimeout(() => rej(new Error(`timeout:${what}`)), ms); })]).finally(() => clearTimeout(t));
}

/**
 * Render-cost levels for pages that are too heavy for a serverless CPU (blur/glass filters, WebGL, endless animations):
 * 0 = the page as it is, 1 = no backdrop blur / CSS filters, 2 = also no running animations and no WebGL canvases.
 */
const LITE_CSS = [
  '',
  '*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important}',
  '*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important}canvas{visibility:hidden!important}',
];

/** Autoplaying video keeps the compositor busy on a CPU-only browser; a still frame is all a screenshot needs. */
const freezeMedia = () => {
  const stop = () => document.querySelectorAll('video').forEach((v) => { try { v.pause(); } catch { /* ignore */ } });
  HTMLMediaElement.prototype.play = function () { try { this.pause(); } catch { /* ignore */ } return Promise.resolve(); };
  stop();
};

async function shootViewport(page: Page, y: number, lite = 0, timeout = 45_000) {
  await page.evaluate(freezeMedia).catch(() => {});
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await sleep(380); // reveal animations, scroll-linked effects, lazy images
  return page.screenshot({ type: 'jpeg', quality: 93, scale: 'device', animations: lite >= 2 ? 'disabled' : 'allow', caret: 'hide', timeout });
}

async function shootRegion(page: Page, device: DeviceName, y: number, h: number) {
  const d = DEVICES[device];
  if (h <= d.height) return shootViewport(page, y);
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await sleep(450);
  return page.screenshot({
    type: 'jpeg',
    quality: 93,
    scale: 'device',
    fullPage: true,
    clip: { x: 0, y, width: d.width, height: Math.min(h, 3200) },
    animations: 'allow',
    caret: 'hide',
  });
}

/** Cheap perceptual fingerprint used to drop near-identical captures. */
async function fingerprint(img: Buffer) {
  const { data } = await sharp(img).resize(9, 8, { fit: 'fill' }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const bits: number[] = [];
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits.push((data[y * 9 + x] ?? 0) > (data[y * 9 + x + 1] ?? 0) ? 1 : 0);
  return bits;
}

async function visualScore(img: Buffer) {
  const small = await sharp(img).resize(320).toBuffer();
  const st = await sharp(small).stats();
  const ch = st.channels.slice(0, 3);
  const sd = ch.reduce((a, c) => a + c.stdev, 0) / Math.max(1, ch.length);
  const colorful = Math.min(1, (Math.max(...ch.map((c) => c.mean)) - Math.min(...ch.map((c) => c.mean))) / 60);
  return { sd, entropy: st.entropy ?? 0, colorful };
}

function domScore(s: RawSection) {
  const density = Math.min(1, s.textLen / 1400);
  let sc = 0.45 * s.imgArea + 0.2 * (s.heading ? 1 : 0.2) + 0.15 * (1 - density) + 0.2 * Math.min(1, s.h / 700);
  if (s.footer) sc *= 0.35;
  if (s.nav) sc *= 0.4;
  return sc;
}

async function scanDevice(browser: Browser, device: DeviceName, url: string, withOverview: boolean, progress: Progress, budgetMs: number) {
  const startedAt = Date.now();
  const ctx = await newGuardedContext(browser, device);
  try {
    let page = await ctx.newPage();
    page.setDefaultTimeout(20_000);
    const label = device === 'desktop' ? 'דסקטופ' : 'מובייל';
    progress(`פותח את האתר (${label})…`);
    const tOpen = Date.now();
    await openAndPrepare(page, url);
    console.log(`[studio] ${device} opened+prepared in ${Date.now() - tOpen}ms`);
    // The page may have redirected somewhere internal.
    await assertPublicHost(new URL(page.url()).hostname);

    const canvases = await page.evaluate(() => document.querySelectorAll('canvas').length).catch(() => 0);
    const title = await page.title().catch(() => '');
    const links = device === 'desktop' ? await page.evaluate(collectLinksInPage).catch(() => []) : [];
    const colors = await within(page.evaluate(siteColorsInPage), 8_000, 'colors').catch(() => [] as string[]);
    progress(`מזהה סקשנים (${label})…`);
    const detected = await within(page.evaluate(detectSectionsInPage), 20_000, 'detect');
    const vh = DEVICES[device].height;

    // Hero first, then the most promising blocks in page order.
    const raw = detected.sections.filter((s) => !s.nav || s.y > 0);
    const hasHero = raw.some((s) => s.y < 80);
    let pool = raw
      .map((s) => ({ s, score: domScore(s) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_SECTIONS + 2)
      .map((x) => x.s)
      .sort((a, b) => a.y - b.y);
    if (!hasHero) pool = [{ y: 0, h: vh, label: 'Hero', tag: 'hero', imgArea: 0.3, textLen: 200, heading: true, footer: false, nav: false }, ...pool];
    // Tall blocks: the first screen of each is what we capture.
    const maxY = Math.max(0, detected.pageHeight - vh);
    const picked: { s: RawSection; y: number }[] = [];
    for (const s of pool) {
      const y = Math.min(Math.max(0, s.y), maxY);
      if (picked.some((p) => Math.abs(p.y - y) < vh * 0.45)) continue;
      picked.push({ s, y });
      if (picked.length >= MAX_SECTIONS) break;
    }

    const sections: ScannedSection[] = [];
    const prints: number[][] = [];
    let n = 0;
    let failures = 0;
    let lite = 0;
    // Heavy pages (WebGL, pinned scroll scenes) can take 15–20s per shot on serverless CPUs.
    // Shoot the hero and the best-scoring blocks first, and stop when this device's time budget is spent.
    const order = [...picked].sort((a, b) => (a.y < 60 ? -1 : b.y < 60 ? 1 : domScore(b.s) - domScore(a.s)));
    for (const { s, y } of order) {
      const spent = Date.now() - startedAt;
      if ((sections.length >= 4 && spent > budgetMs) || spent > budgetMs + 40_000) break;
      progress(`מצלם סקשן ${++n} מתוך ${picked.length} (${label})…`);
      const t0 = Date.now();
      let shot: Buffer | null = null;
      while (!shot) {
        try {
          shot = await within(shootViewport(page, y, lite, lite === 0 ? 40_000 : 35_000), lite === 0 ? 45_000 : 40_000, 'shot');
        } catch (e) {
          console.warn(`[studio] ${device} shot y=${y} lite=${lite} failed after ${Date.now() - t0}ms: ${(e as Error).message}`);
          if (lite >= 2) break;
          lite++;
          progress(`האתר כבד — מפשט אפקטים (${label})…`);
          // Reload without WebGL (software-rendered 3D scenes can stall a CPU-only browser) and with lighter CSS.
          await page.close().catch(() => {});
          page = await ctx.newPage();
          page.setDefaultTimeout(20_000);
          await page.addInitScript(() => {
            const g = HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) {
              if (/webgl/i.test(t)) return null;
              return (g as (...x: unknown[]) => unknown).call(this, t, ...a) as never;
            } as typeof g;
          });
          await openAndPrepare(page, url).catch(() => 0);
          await page.addStyleTag({ content: LITE_CSS[lite] }).catch(() => {});
        }
      }
      if (!shot) {
        if (++failures >= 2) break;
        continue;
      }
      failures = 0;
      const png: Buffer = shot;
      console.log(`[studio] ${device} shot y=${y} ${Date.now() - t0}ms`);
      const fp = await fingerprint(png);
      if (prints.some((p) => p.filter((b, i) => b !== fp[i]).length <= 4)) continue;
      prints.push(fp);
      const v = await visualScore(png);
      const blank = v.sd < 9;
      let score = 0.4 * domScore(s) + 0.3 * Math.min(1, v.sd / 70) + 0.15 * Math.min(1, v.entropy / 7.2) + 0.15 * v.colorful;
      if (blank) score *= 0.3;
      if (s.footer) score *= 0.5;
      const stored = await toStoredImage(png);
      sections.push({
        id: `${device === 'desktop' ? 'd' : 'm'}${sections.length + 1}`,
        device,
        label: s.tag === 'hero' || y < 60 ? 'Hero' : s.label,
        y,
        blockHeight: s.h,
        kind: y < 60 ? 'hero' : s.footer ? 'footer' : 'section',
        score: Math.max(0, Math.min(1, score)),
        ...stored,
      });
    }
    sections.sort((a, b) => a.y - b.y);
    sections.forEach((sec, i) => { sec.id = `${device === 'desktop' ? 'd' : 'm'}${i + 1}`; });
    if (sections[0]) sections[0].kind = 'hero';

    let overview: DeviceScan['overview'] = null;
    if (withOverview) {
      try {
        progress(`מכין תצוגה מקדימה (${label})…`);
        await page.evaluate(() => window.scrollTo(0, 0));
        await sleep(300);
        const h = Math.min(detected.pageHeight, MAX_OVERVIEW_CSS_HEIGHT);
        const full = await page.screenshot({
          type: 'jpeg', quality: 70, scale: 'css', fullPage: true,
          clip: { x: 0, y: 0, width: DEVICES[device].width, height: h }, animations: 'allow',
        });
        const w = OVERVIEW_WIDTH[device];
        const o = await sharp(full).resize({ width: w }).webp({ quality: 78 }).toBuffer({ resolveWithObject: true });
        overview = { image: o.data, width: o.info.width, height: o.info.height, scale: w / DEVICES[device].width };
      } catch {
        overview = null;
      }
    }
    return { scan: { device, pageHeight: detected.pageHeight, sections, overview } as DeviceScan, title, links, colors, canvases };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/** Scan of one device (each device runs in its own serverless call, so both fit the time budget). */
export interface DeviceResult {
  url: string;
  title: string;
  scan: DeviceScan;
  links: { href: string; label: string }[];
  /** the site's own colours, the main one first */
  colors: string[];
}

export async function scanSite(rawUrl: string, opts: { device: DeviceName; overview: boolean; progress?: Progress }): Promise<DeviceResult> {
  const progress = opts.progress ?? (() => {});
  const target = parseTarget(rawUrl);
  await assertPublicHost(target.hostname);
  progress('מפעיל דפדפן…');
  const run = async (gpu: boolean, budget: number) => {
    const browser = await launchBrowser({ gpu });
    try {
      return await scanDevice(browser, opts.device, target.href, opts.overview, progress, budget);
    } finally {
      await browser.close().catch(() => {});
    }
  };
  const fast = await run(false, 150_000);
  let best = fast;
  // Canvas / WebGL content is blank without a GPU stack: try again with it, keep the fast result if that fails.
  if (fast.canvases > 0 && fast.scan.sections.length) {
    progress('האתר כולל תלת־מימד — מצלם שוב עם WebGL…');
    try {
      const rich = await within(run(true, 70_000), 150_000, 'gpu-run');
      if (rich.scan.sections.length >= Math.ceil(fast.scan.sections.length * 0.6)) best = rich;
    } catch (e) {
      console.warn(`[studio] ${opts.device} gpu re-run skipped: ${(e as Error).message}`);
    }
  }
  if (!best.scan.sections.length) throw new Error('no_content');
  return { url: target.href, title: best.title || target.hostname, scan: best.scan, links: best.links, colors: best.colors };
}

export interface ShotRequest {
  device: DeviceName;
  y: number;
  height?: number;
  label?: string;
}

/** Captures specific areas (custom region, or sections the user picked) of one page. */
export async function captureShots(rawUrl: string, shots: ShotRequest[], progress: Progress = () => {}) {
  const target = parseTarget(rawUrl);
  await assertPublicHost(target.hostname);
  const browser = await launchBrowser();
  try {
    const results: (ShotRequest & { id: string; image: Buffer; width: number; height: number })[] = [];
    for (const device of ['desktop', 'mobile'] as DeviceName[]) {
      const mine = shots.filter((s) => s.device === device);
      if (!mine.length) continue;
      const ctx = await newGuardedContext(browser, device);
      try {
        const page = await ctx.newPage();
        page.setDefaultTimeout(20_000);
        progress(`פותח את הדף (${device === 'desktop' ? 'דסקטופ' : 'מובייל'})…`);
        const pageHeight = await openAndPrepare(page, target.href);
        await assertPublicHost(new URL(page.url()).hostname);
        for (const s of mine) {
          progress('מצלם…');
          const vh = DEVICES[device].height;
          const y = Math.max(0, Math.min(Math.round(s.y), Math.max(0, pageHeight - vh)));
          const png = await shootRegion(page, device, y, Math.round(s.height ?? vh));
          const stored = await toStoredImage(png);
          results.push({ ...s, y, id: randomUUID(), ...stored });
        }
      } finally {
        await ctx.close().catch(() => {});
      }
    }
    return results;
  } finally {
    await browser.close().catch(() => {});
  }
}
