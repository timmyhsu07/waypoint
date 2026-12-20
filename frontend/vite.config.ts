/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The backend serves the built UI on 8787; in dev, Vite serves it on 5173 and proxies the API.
// Two pages: the app (index.html) and the design gallery (gallery/index.html, served at /gallery/), which
// compares alternative directions on sample data and never calls the API.
export default defineConfig({
  plugins: [react()],
  // Each parallel dev server can keep its own optimizer cache (VITE_CACHE_DIR), so they don't race.
  cacheDir: process.env.VITE_CACHE_DIR ?? 'node_modules/.vite',
  build: {
    // Fonts are always files: the backend's CSP (default-src 'self') refuses data: fonts, which Vite would
    // otherwise inline for files under 4 KB (some font subsets are that small).
    assetsInlineLimit: (file) => (/\.(woff2?|ttf|otf)$/.test(file) ? false : undefined),
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        gallery: fileURLToPath(new URL('./gallery/index.html', import.meta.url)),
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:8787',
      '/health': 'http://127.0.0.1:8787',
    },
  },
  test: {
    environment: 'node',
    css: { include: [/theme\.css/] },
    // The Chrome extension (../extension) has no build step; its pure logic is tested here.
    include: ['src/**/*.test.{ts,tsx}', '../extension/**/*.test.js'],
  },
})
