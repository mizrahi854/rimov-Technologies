import 'server-only';
import { existsSync } from 'node:fs';
import type { Browser, BrowserContext } from 'playwright-core';
import { isAllowedRequest } from './ssrf';

const MAC_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

/**
 * Starts Chromium through Playwright.
 * - Vercel / AWS Lambda: the serverless Chromium build from @sparticuz/chromium.
 * - Local development: CHROME_PATH, the installed Google Chrome, or Playwright's own browser.
 */
export async function launchBrowser(opts: { gpu?: boolean } = {}): Promise<Browser> {
  const { chromium } = await import('playwright-core');
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    const sparticuz = (await import('@sparticuz/chromium')).default;
    // The serverless build composites through SwiftShader (software OpenGL): fine for simple pages, but a heavy desktop
    // page can need 40s+ per screenshot. Plain software compositing (--disable-gpu) takes ~1s for the same page;
    // WebGL is the one thing it gives up, so pages with canvases are re-run with `gpu: true`.
    const gpuArgs = /use-gl|use-angle|in-process-gpu|unsafe-swiftshader|ignore-gpu-blocklist/;
    const args = opts.gpu ? sparticuz.args : [...sparticuz.args.filter((a: string) => !gpuArgs.test(a)), '--disable-gpu'];
    return chromium.launch({
      args: [...args, '--hide-scrollbars'],
      executablePath: await sparticuz.executablePath(),
      headless: true,
    });
  }
  const args = ['--hide-scrollbars', '--font-render-hinting=none'];
  const local = process.env.CHROME_PATH || (existsSync(MAC_CHROME) ? MAC_CHROME : '');
  if (local) return chromium.launch({ executablePath: local, headless: true, args });
  return chromium.launch({ headless: true, args });
}

export const DEVICES = {
  desktop: { width: 1440, height: 900, dpr: 1, mobile: false },
  mobile: { width: 390, height: 844, dpr: 1.5, mobile: true },
} as const;
export type DeviceName = keyof typeof DEVICES;

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

/** A browser context for one device whose every request is checked against the SSRF rules. */
export async function newGuardedContext(browser: Browser, device: DeviceName): Promise<BrowserContext> {
  const d = DEVICES[device];
  const context = await browser.newContext({
    viewport: { width: d.width, height: d.height },
    deviceScaleFactor: d.dpr,
    isMobile: d.mobile,
    hasTouch: d.mobile,
    userAgent: d.mobile ? MOBILE_UA : undefined,
    locale: 'he-IL',
    colorScheme: 'light',
    reducedMotion: 'no-preference',
    serviceWorkers: 'block',
    acceptDownloads: false,
    ignoreHTTPSErrors: false,
    javaScriptEnabled: true,
  });
  await context.route('**/*', async (route) => {
    if (await isAllowedRequest(route.request().url())) return route.continue();
    return route.abort('blockedbyclient');
  });
  // No live sockets to unknown places from inside the page.
  await context.routeWebSocket(/.*/, (ws) => ws.close()).catch(() => {});
  return context;
}
