import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'node:path'

// Plain HTML/CSS/JS build: one app.js (classic script, no modules), one app.css,
// relative paths and #/routes, so dist/static/index.html opens from a file or Live Server.
export default defineConfig({
  root: 'web',
  base: './',
  publicDir: false,
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'web/src') } },
  define: { 'import.meta.env.VITE_STATIC': JSON.stringify('1') },
  build: {
    outDir: '../dist/static',
    emptyOutDir: true,
    modulePreload: false,
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
        entryFileNames: 'app.js',
        assetFileNames: (a) => (a.names?.[0]?.endsWith('.css') ? 'app.css' : 'assets/[name][extname]'),
      },
    },
  },
})
