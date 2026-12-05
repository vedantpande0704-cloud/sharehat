import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// Web app + landing page. `npm run dev` proxies signaling to the Node server on :3000.
export default defineConfig({
  root: 'web',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'web/src') } },
  // Static files (logo, PWA manifest, extension ZIP) live in /public and are served by Express.
  publicDir: false,
  // The /about prerender runs in Node; bundle GSAP so its plugin files load there.
  ssr: { noExternal: ['gsap', '@gsap/react'] },
  // Icons as real files (cached once) instead of inlined copies in every page.
  build: { outDir: '../dist/web', emptyOutDir: true, assetsInlineLimit: 0 },
  server: {
    proxy: {
      '/socket.io': { target: 'http://localhost:3000', ws: true },
      '/api': 'http://localhost:3000',
      '/logo': 'http://localhost:3000',
      '/downloads': 'http://localhost:3000',
      '/manifest.json': 'http://localhost:3000',
    },
  },
})
