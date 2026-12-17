import { defineConfig } from '@playwright/test';

/**
 * E2E for the agreement signing flow. It talks to a running dev server on the local PGlite database
 * (npm run dev -- --port 3120), logging in with the dev user from .env.local. Uses the installed Chrome.
 */
const PORT = Number(process.env.E2E_PORT ?? 3120);
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 240_000,
  expect: { timeout: 20_000 },
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  outputDir: 'test-results',
  use: { baseURL: `http://localhost:${PORT}`, channel: 'chrome', locale: 'he-IL', timezoneId: 'Asia/Jerusalem', trace: 'off' },
  projects: [
    { name: 'mobile-375', use: { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, extraHTTPHeaders: { 'x-forwarded-for': '10.20.0.1' } } },
    { name: 'desktop-1280', use: { viewport: { width: 1280, height: 900 }, extraHTTPHeaders: { 'x-forwarded-for': '10.20.0.2' } } },
  ],
});
