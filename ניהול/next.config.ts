import type { NextConfig } from 'next';
import { BASE_PATH } from './src/config/base-path';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  // PGlite is only used by the local development database (RIMOV_LOCAL_DB=1).
  serverExternalPackages: ['@electric-sql/pglite', 'puppeteer-core', '@sparticuz/chromium'],
  // Agreement PDFs: headless Chromium, the embedded Hebrew fonts and the document stylesheet must ship with the functions that render them.
  outputFileTracingIncludes: {
    '/agreement/sign/[token]/**': ['./node_modules/@sparticuz/chromium/bin/**', './src/server/agreements/fonts/**', './src/components/agreements/document.css', './node_modules/react-dom/**', './node_modules/react/**', './node_modules/scheduler/**'],
    // Mockup Studio: Playwright's data files and the serverless Chromium binary.
    '/api/studio/**': ['./node_modules/playwright-core/**/*', './node_modules/@sparticuz/chromium/**/*'],
    '/api/admin/analytics/**': ['./node_modules/@sparticuz/chromium/bin/**', './src/server/agreements/fonts/**'],
    '/api/admin/agreements/**': ['./node_modules/@sparticuz/chromium/bin/**', './src/server/agreements/fonts/**', './src/components/agreements/document.css', './node_modules/react-dom/**', './node_modules/react/**', './node_modules/scheduler/**'],
  },
  basePath: BASE_PATH,
  // Reached through the public site's /app rewrite: allow form actions from that domain.
  experimental: {
    serverActions: { allowedOrigins: ['rimov-technologies.com', 'www.rimov-technologies.com', 'rimov-app.vercel.app'] },
    // Keep visited pages in the phone's memory for a while: switching back to a tab
    // is instant instead of a network round trip. Every write clears it (see mutate()).
    staleTimes: { dynamic: 120, static: 300 },
  },
  poweredByHeader: false,
  // Dev only: let an iPhone on the same Wi-Fi load the dev server (e.g. RIMOV_DEV_ORIGINS=192.168.1.20).
  allowedDevOrigins: (process.env.RIMOV_DEV_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  // Agreements moved into the CRM; old links keep working.
  async redirects() {
    return [
      { source: '/agreements', destination: '/crm/agreements', permanent: false },
      { source: '/agreements/:path*', destination: '/crm/agreements/:path*', permanent: false },
    ];
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Private app: never let a CDN or the browser cache authenticated pages.
      { source: '/((?!_next/static|icons|manifest.webmanifest).*)', headers: [{ key: 'Cache-Control', value: 'private, no-store' }] },
    ];
  },
};

export default nextConfig;
