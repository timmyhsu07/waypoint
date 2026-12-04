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
