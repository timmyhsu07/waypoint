/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The backend serves the built UI on 8787; in dev, Vite serves it on 5173 and proxies the API.
export default defineConfig({
  plugins: [react()],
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
