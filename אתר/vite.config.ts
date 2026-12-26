import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { touchCalm } from './vite.touch'

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}

/** The font files the first screen is set in (two Hebrew ones and the wordmark under the logo) are requested with the page, not after the CSS is parsed. */
const preloadFonts: Plugin = {
  name: 'rimov-preload-fonts',
  transformIndexHtml: {
    order: 'post',
    handler: (_html, ctx) => Object.keys(ctx.bundle ?? {})
      .filter((f) => /(reisinger-michal-regular|reisinger-michal-bold|michroma-latin-400)[^/]*\.woff2$/.test(f))
      .map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `/${f}`, crossorigin: '' }, injectTo: 'head' as const })),
  },
}

/** Local only: public, read-only parts of the live site (published projects, resized pictures). */
const LIVE = Object.fromEntries(['/app/api/site', '/_vercel/image'].map((p) => [p, { target: 'https://rimov-technologies.com', changeOrigin: true }]))

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), preloadFonts],
  define: {
    // Client-stories templates are a design placeholder: shown locally and on preview deployments,
    // never on production (Vercel sets VERCEL_ENV=production there).
    __STORY_TEMPLATES__: JSON.stringify(env.VERCEL_ENV !== 'production'),
  },
  css: { postcss: { plugins: [touchCalm as never] } },
  // local only: the published projects (public, read-only), so the home page shows the same work as the live site
  server: { proxy: LIVE },
  preview: { proxy: LIVE },
  // the server bundle (src/entry-server.tsx) only runs during the build, to write the pages' HTML
  ssr: { noExternal: true },
  build: {
    target: 'es2020',
    manifest: !isSsrBuild,
    rollupOptions: isSsrBuild ? {} : {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/gsap')) return 'gsap'
          if (id.includes('node_modules/react')) return 'react'
        },
      },
    },
  },
}))
