import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}

export default defineConfig({
  plugins: [react()],
  define: {
    // Client-stories templates are a design placeholder: shown locally and on preview deployments,
    // never on production (Vercel sets VERCEL_ENV=production there).
    __STORY_TEMPLATES__: JSON.stringify(env.VERCEL_ENV !== 'production'),
  },
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/gsap')) return 'gsap'
          if (id.includes('node_modules/react')) return 'react'
        },
      },
    },
  },
})
