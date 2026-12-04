// @ts-check
// L2: what the Waypoint extension tells the backend about Chrome's tabs. Pure functions, tested by
// vitest from frontend/ (no build step: Chrome loads this folder as it is).

/**
 * @typedef {{ id?: number, windowId: number, index: number, title?: string, url?: string, pendingUrl?: string,
 *   active: boolean, pinned: boolean, audible?: boolean, lastAccessed?: number, incognito?: boolean }} ChromeTab
 * @typedef {{ id: number, window_id: number, index: number, title: string, url: string, active: boolean,
 *   pinned: boolean, audible: boolean, last_accessed: number | null }} TabOut
 */

/**
 * The tab list in the shape the backend's TabIn takes. Incognito tabs never leave Chrome.
 * @param {ChromeTab[]} tabs
 * @returns {TabOut[]}
 */
export function snapshot(tabs) {
  /** @type {TabOut[]} */
  const out = []
  for (const t of tabs) {
    if (t.incognito || typeof t.id !== 'number') continue
    out.push({
      id: t.id,
      window_id: t.windowId,
      index: t.index,
      title: t.title ?? '',
      url: t.url || t.pendingUrl || '',
      active: t.active,
      pinned: t.pinned,
      audible: Boolean(t.audible),
      last_accessed: t.lastAccessed ?? null,
    })
  }
  return out
}

const RELEVANT = ['title', 'url', 'pinned', 'audible']

/**
 * Whether a tabs.onUpdated change alters what the switcher shows (loading status and favicons don't).
 * @param {Record<string, unknown>} changeInfo
 */
export function relevantChange(changeInfo) {
  return RELEVANT.some((k) => k in changeInfo)
}

/**
 * @typedef {{ type: string, id: number, tab_id: number }} Command
 * @typedef {{ type: 'result', id: number, ok: boolean, error?: string }} Result
 * @typedef {{ tabs: { get(id: number): Promise<{ id?: number, windowId: number }>,
 *   update(id: number, props: { active: boolean }): Promise<unknown>, remove(id: number): Promise<unknown> },
 *   windows: { update(id: number, props: { focused: boolean }): Promise<unknown> } }} Api
 */

/**
 * L3: runs a command the backend relayed from the switcher. Focus makes the tab active and its window
 * focused (Hammerspoon then activates Chrome, which moves macOS to that window's Space).
 * @param {Command} msg
 * @param {Api} api chrome, or a stand-in in tests
 * @returns {Promise<Result>}
 */
export async function runCommand(msg, api) {
  const done = (/** @type {boolean} */ ok, /** @type {string=} */ error) =>
    /** @type {Result} */ (error ? { type: 'result', id: msg.id, ok, error } : { type: 'result', id: msg.id, ok })
  if (msg.type !== 'focus' && msg.type !== 'close') return done(false, 'Unknown command')
  try {
    if (msg.type === 'close') {
      await api.tabs.remove(msg.tab_id)
    } else {
      const tab = await api.tabs.get(msg.tab_id)
      await api.tabs.update(msg.tab_id, { active: true })
      await api.windows.update(tab.windowId, { focused: true })
    }
    return done(true)
  } catch {
    return done(false, 'Tab is gone')
  }
}
