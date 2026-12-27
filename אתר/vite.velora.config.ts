// Velora on its own. As a folder that works at any address: npx vite build -c vite.velora.config.ts
// With VELORA_SITE=1 it goes into the built site, at /demo/velora (npm run build does this last).
import { cpSync, renameSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { touchCalm } from './vite.touch'

const site = !!process.env.VELORA_SITE
// absolute on the site: Vercel serves the folder without a slash at the end, where relative addresses would miss it
const out = site ? 'dist/demo/velora' : 'velora-dist'
export default defineConfig({
  base: site ? '/demo/velora/' : './',
  publicDir: false,
  plugins: [react(), { name: 'velora-folder', closeBundle() { renameSync(`${out}/velora.html`, `${out}/index.html`); cpSync('public/media/demo', `${out}/media/demo`, { recursive: true }) } }],
  css: { postcss: { plugins: [touchCalm as never] } },
  build: { target: 'es2020', outDir: out, rollupOptions: { input: 'velora.html' } },
})
