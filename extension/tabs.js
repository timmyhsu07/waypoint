// @ts-check
// L2: what the Waypoint extension tells the backend about Chrome's tabs. Pure functions, tested by
// vitest from frontend/ (no build step: Chrome loads this folder as it is).

/**
 * @typedef {{ id?: number, windowId: number, index: number, title?: string, url?: string, pendingUrl?: string,
 *   active: boolean, pinned: boolean, audible?: boolean, lastAccessed?: number, incognito?: boolean,
 *   groupId?: number }} ChromeTab
 * @typedef {{ id: number, window_id: number, index: number, title: string, url: string, active: boolean,
 *   pinned: boolean, audible: boolean, last_accessed: number | null, group_id: number }} TabOut
 * @typedef {{ id: number, windowId?: number, title?: string, color?: string, collapsed?: boolean }} ChromeGroup
 * @typedef {{ id: number, title: string, color: string, collapsed: boolean }} GroupOut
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
      group_id: t.groupId ?? -1,
    })
  }
  return out
}

/**
 * L2: the tab groups of the tabs snapshot reported, so incognito groups stay in Chrome with their tabs.
 * @param {ChromeGroup[]} groups
 * @param {TabOut[]} tabs
 * @returns {GroupOut[]}
 */
export function groupsOut(groups, tabs) {
  const used = new Set(tabs.map((t) => t.group_id))
  return groups
    .filter((g) => used.has(g.id))
    .map((g) => ({ id: g.id, title: g.title ?? '', color: g.color ?? '', collapsed: Boolean(g.collapsed) }))
}

const RELEVANT = ['title', 'url', 'pinned', 'audible', 'groupId']

/**
 * Whether a tabs.onUpdated change alters what the switcher shows (loading status and favicons don't).
 * @param {Record<string, unknown>} changeInfo
 */
export function relevantChange(changeInfo) {
  return RELEVANT.some((k) => k in changeInfo)
}

/**
 * @typedef {{ type: string, id: number, tab_id: number }} Command
 * @typedef {{ type: 'show', id: number, match: string, title_hint: string | null, hash: string | null,
 *   url: string }} ShowCommand
 * @typedef {{ type: 'result', id: number, ok: boolean, error?: string, created?: boolean }} Result
 * @typedef {{ id?: number, windowId: number, url?: string, pendingUrl?: string, title?: string,
 *   lastAccessed?: number, incognito?: boolean }} FoundTab
 * @typedef {{ tabs: { get(id: number): Promise<{ id?: number, windowId: number }>,
 *   update(id: number, props: { active: boolean, url?: string }): Promise<unknown>,
 *   remove(id: number): Promise<unknown>, query(q: { url: string }): Promise<FoundTab[]>,
 *   create(props: { url: string, windowId: number, active: boolean }): Promise<unknown> },
 *   windows: { update(id: number, props: { focused: boolean }): Promise<unknown>,
 *   getLastFocused(opts: { windowTypes: string[] }): Promise<{ id?: number }>,
 *   create(props: { url: string, focused: boolean }): Promise<unknown> } }} Api
 */

/** The pages show may open, by match pattern: Gmail (C6) and Google Calendar (B4), nothing else. */
const SHOW_BASES = /** @type {Record<string, string>} */ ({
  'https://mail.google.com/*': 'https://mail.google.com/',
  'https://calendar.google.com/*': 'https://calendar.google.com/',
})
const REFUSED = 'Refused: not a Google page'

/**
 * C6, B4: shows a Google page. Among the tabs matching msg.match (the ones whose title has msg.title_hint,
 * when given), the most recently used one gets msg.hash on its own URL (same path, so the same account),
 * becomes active and its window focused. With no such tab, msg.url opens in the last focused window.
 * @param {ShowCommand} msg
 * @param {Api} api
 * @returns {Promise<Result>}
 */
async function runShow(msg, api) {
  const base = SHOW_BASES[msg.match]
  const hint = typeof msg.title_hint === 'string' ? msg.title_hint : null
  const hash = typeof msg.hash === 'string' ? msg.hash : null
  if (!base || typeof msg.url !== 'string' || !msg.url.startsWith(base) || (hash !== null && !hash.startsWith('#'))) {
    return { type: 'result', id: msg.id, ok: false, error: REFUSED }
  }
  try {
    const tabs = (await api.tabs.query({ url: msg.match })).filter(
      (t) => !t.incognito && typeof t.id === 'number' && (hint === null || (t.title ?? '').includes(hint)),
    )
    tabs.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))
    const tab = tabs[0]
    if (tab && typeof tab.id === 'number') {
      const now = tab.url || tab.pendingUrl || ''
      const props = hash !== null && now.startsWith(base) ? { url: now.split('#')[0] + hash, active: true } : { active: true }
      await api.tabs.update(tab.id, props)
      await api.windows.update(tab.windowId, { focused: true })
      return { type: 'result', id: msg.id, ok: true, created: false }
    }
    let win
    try {
      win = await api.windows.getLastFocused({ windowTypes: ['normal'] })
    } catch {
      win = undefined
    }
    if (win && typeof win.id === 'number') {
      await api.tabs.create({ url: msg.url, windowId: win.id, active: true })
      await api.windows.update(win.id, { focused: true })
    } else {
      await api.windows.create({ url: msg.url, focused: true })
    }
    return { type: 'result', id: msg.id, ok: true, created: true }
  } catch {
    return { type: 'result', id: msg.id, ok: false, error: 'Chrome could not show it' }
  }
}

/**
 * L3: runs a command the backend relayed from the switcher. Focus makes the tab active and its window
 * focused (Hammerspoon then activates Chrome, which moves macOS to that window's Space). Show finds or opens
 * a Gmail or Google Calendar tab (runShow).
 * @param {Command | ShowCommand} msg
 * @param {Api} api chrome, or a stand-in in tests
 * @returns {Promise<Result>}
 */
export async function runCommand(msg, api) {
  if (msg.type === 'show') return runShow(/** @type {ShowCommand} */ (msg), api)
  const cmd = /** @type {Command} */ (msg)
  const done = (/** @type {boolean} */ ok, /** @type {string=} */ error) =>
    /** @type {Result} */ (error ? { type: 'result', id: cmd.id, ok, error } : { type: 'result', id: cmd.id, ok })
  if (cmd.type !== 'focus' && cmd.type !== 'close') return done(false, 'Unknown command')
  try {
    if (cmd.type === 'close') {
      await api.tabs.remove(cmd.tab_id)
    } else {
      const tab = await api.tabs.get(cmd.tab_id)
      await api.tabs.update(cmd.tab_id, { active: true })
      await api.windows.update(tab.windowId, { focused: true })
    }
    return done(true)
  } catch {
    return done(false, 'Tab is gone')
  }
}
