// Gallery round 3: screenshot one gallery variant page on the sample data (no backend).
// npm run shot -- <variant> <page> [width] [height] [theme]   pages: map today workspaces notes inbox calendar prep models
// Saves ../proposed-designs/round3/shots/<variant>-<page>.png. SHOT_CHROME=<path> picks a Chromium binary.
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'

const [variant, page = 'map', w = '1440', h = '980', theme] = process.argv.slice(2)
if (!variant) {
  console.error('usage: npm run shot -- <variant> <page> [width] [height]')
  process.exit(2)
}
const root = fileURLToPath(new URL('..', import.meta.url))
const out = fileURLToPath(new URL('../../proposed-designs/round3/shots/', import.meta.url))
mkdirSync(out, { recursive: true })

const server = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1' } })
await server.listen()
const port = server.httpServer.address().port
// A Chromium Playwright did not download itself (e.g. one under PLAYWRIGHT_BROWSERS_PATH from another Playwright version).
function chromeFallback() {
  if (process.env.SHOT_CHROME) return process.env.SHOT_CHROME
  const dir = process.env.PLAYWRIGHT_BROWSERS_PATH
  if (!dir || !existsSync(dir)) return undefined
  for (const d of readdirSync(dir).filter((x) => x.startsWith('chromium-')).sort().reverse()) {
    const bin = `${dir}/${d}/chrome-linux64/chrome`
    if (existsSync(bin)) return bin
  }
  return undefined
}
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: chromeFallback() }))
const errors = []
try {
  const tab = await browser.newPage({ viewport: { width: Number(w), height: Number(h) } })
  tab.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
  // A theme id is written as the variant's saved setting, so the page opens in it.
  if (theme) await tab.addInitScript(([id, t]) => localStorage.setItem(`waypoint.gallery.${id}`, JSON.stringify({ theme: t })), [variant, theme])
  await tab.goto(`http://127.0.0.1:${port}/gallery/?v=${variant}&bare=1${theme ? '' : '&fresh=1'}&screen=${page}`, { waitUntil: 'networkidle' })
  await tab.waitForTimeout(1200)
  const file = `${out}${variant}-${page}${w === '1440' ? '' : `-${w}`}${theme ? `-${theme}` : ''}.png`
  await tab.screenshot({ path: file })
  console.log(JSON.stringify({ file, errors }))
} finally {
  await browser.close()
  await server.close()
}
