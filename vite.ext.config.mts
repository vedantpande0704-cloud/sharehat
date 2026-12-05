import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// Chrome extension (Manifest V3): side panel + popup share the web app's components.
// web/ext-public holds manifest.json, background.js and icons, copied as-is.
export default defineConfig({
  root: 'web/ext',
  base: './',
  publicDir: path.resolve(import.meta.dirname, 'web/ext-public'),
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'web/src') } },
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/extension'),
    emptyOutDir: true,
    modulePreload: false,
    rollupOptions: {
      input: {
        sidepanel: path.resolve(import.meta.dirname, 'web/ext/sidepanel.html'),
        popup: path.resolve(import.meta.dirname, 'web/ext/popup.html'),
      },
    },
  },
})
