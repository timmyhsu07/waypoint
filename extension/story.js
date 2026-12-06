// @ts-check
// G7: read zero2sudo's Instagram story in this Chrome, where I'm signed in. The backend asks with
// {type: 'story_frames', id, handle}; this opens the story in a background tab, steps through it, keeps each
// frame's image URL (Instagram's image hosts only) and always closes the tab. Nothing here reads or sends
// anything else from the page.

export const MAX_FRAMES = 30
const HANDLE = /^[a-z0-9._]{1,30}$/
const LOAD_MS = 20000
const STEP_BUDGET_MS = 45000
const TOTAL_MS = 50000 // the backend waits 60 s for the answer
const MIN_STEP_MS = 5000

/** How long the stepping may take after the page loaded at `nowMs`: what's left of 50 s, 5 to 45 s. */
export function stepBudget(/** @type {number} */ startedMs, /** @type {number} */ nowMs) {
  return Math.max(MIN_STEP_MS, Math.min(STEP_BUDGET_MS, TOTAL_MS - (nowMs - startedMs)))
}

/** @param {string} handle @returns {string | null} */
export function storyUrl(handle) {
  return typeof handle === 'string' && HANDLE.test(handle) ? `https://www.instagram.com/stories/${handle}/` : null
}

/** Still inside this handle's story: instagram.com/stories/<handle>/... */
export function isStoryUrl(/** @type {string} */ url, /** @type {string} */ handle) {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && u.hostname === 'www.instagram.com' && u.pathname.startsWith(`/stories/${handle}/`)
  } catch {
    return false
  }
}

/** Only https from Instagram's and Facebook's image hosts. */
export function isFrameHost(/** @type {string} */ url) {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && (u.hostname.endsWith('.cdninstagram.com') || u.hostname.endsWith('.fbcdn.net'))
  } catch {
    return false
  }
}

/** The frames with this one added: CDN URLs only, each once, at most MAX_FRAMES. */
export function addFrame(/** @type {string[]} */ frames, /** @type {unknown} */ url) {
  if (typeof url !== 'string' || !isFrameHost(url) || frames.includes(url) || frames.length >= MAX_FRAMES) {
    return frames
  }
  return [...frames, url]
}

/**
 * Runs inside the story tab (chrome.scripting serializes it, so it uses nothing from this module). Waits for
 * the page; reports a login form; presses the "View story" gate; then takes the current frame's picture (the
 * largest image on the page, or a video's poster) and presses Next until the story ends, the URL leaves the
 * story, or the time runs out. Returns raw URLs; the service worker filters them.
 * @param {string} handle @param {number} max @param {number} budgetMs
 */
export async function collectStory(handle, max, budgetMs) {
  const end = Date.now() + budgetMs
  const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms))
  const onStory = () => location.hostname === 'www.instagram.com' && location.pathname.startsWith(`/stories/${handle}/`)
  const signedOut = () =>
    location.pathname.startsWith('/accounts/login') || !!document.querySelector('input[name="username"]')
  const picture = () => {
    let best = null
    let area = 0
    for (const el of document.querySelectorAll('img, video')) {
      const src =
        el instanceof HTMLVideoElement
          ? el.poster
          : /** @type {HTMLImageElement} */ (el).currentSrc || /** @type {HTMLImageElement} */ (el).src
      if (!src || !src.startsWith('https://')) continue
      const r = el.getBoundingClientRect()
      if (r.width * r.height > area) {
        area = r.width * r.height
        best = src
      }
    }
    return area >= 40000 ? best : null // avatars and icons are small
  }
  const button = (/** @type {RegExp} */ label) => {
    for (const el of document.querySelectorAll('button, [role="button"]')) {
      const name =
        el.getAttribute('aria-label') ||
        el.querySelector('svg[aria-label]')?.getAttribute('aria-label') ||
        el.textContent ||
        ''
      if (label.test(name.trim())) return /** @type {HTMLElement} */ (el)
    }
    return null
  }

  // The page: a login form, the "View story" gate, or the first frame.
  while (Date.now() < end) {
    if (signedOut()) return { signed_out: true, frames: [] }
    if (!onStory()) return { frames: [] } // no story up: Instagram sends you elsewhere
    const gate = button(/^view stor(y|ies)$/i)
    if (gate) {
      gate.click()
      await sleep(1000)
      continue
    }
    if (picture()) break
    await sleep(300)
  }

  /** @type {string[]} */
  const frames = []
  while (frames.length < max && Date.now() < end && onStory()) {
    const src = picture()
    if (src && !frames.includes(src)) frames.push(src)
    const next = button(/^next$/i)
    if (!next) break
    const at = location.href
    next.click()
    let moved = false
    const wait = Date.now() + 4000
    while (Date.now() < Math.min(wait, end)) {
      await sleep(300)
      if (location.href !== at || picture() !== src) {
        moved = true
        break
      }
    }
    if (!moved) break // the last frame: Next did nothing
  }
  return { frames }
}

/** @param {any} api @param {number} tabId */
async function loaded(api, tabId) {
  const end = Date.now() + LOAD_MS
  while (Date.now() < end) {
    const tab = await api.tabs.get(tabId)
    if (tab.status === 'complete') return
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error('timeout')
}

/**
 * @param {{type: 'story_frames', id: number, handle: string}} msg
 * @param {any} api chrome, or a fake in tests
 */
export async function runStoryFrames(msg, api) {
  const done = (/** @type {{ok: boolean, error?: string, frames?: string[], signed_out?: boolean}} */ extra) => ({
    type: /** @type {const} */ ('result'),
    id: msg.id,
    ...extra,
  })
  const url = storyUrl(msg.handle)
  if (url === null) return done({ ok: false, error: 'Bad Instagram handle' })
  const started = Date.now()
  /** @type {number | null} */
  let tabId = null
  try {
    const win = await api.windows.getLastFocused({ windowTypes: ['normal'] })
    const tab = await api.tabs.create({ url, active: false, windowId: win.id })
    tabId = tab.id
    await loaded(api, tab.id)
    const [run] = await api.scripting.executeScript({
      target: { tabId: tab.id },
      func: collectStory,
      args: [msg.handle, MAX_FRAMES, stepBudget(started, Date.now())],
    })
    const out = run?.result ?? {}
    if (out.signed_out) return done({ ok: true, frames: [], signed_out: true })
    /** @type {string[]} */
    let frames = []
    for (const u of Array.isArray(out.frames) ? out.frames : []) frames = addFrame(frames, u)
    return done({ ok: true, frames })
  } catch {
    return done({ ok: false, error: "Instagram's story page didn't load" })
  } finally {
    if (tabId !== null) await api.tabs.remove(tabId).catch(() => {})
  }
}
