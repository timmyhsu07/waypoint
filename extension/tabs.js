// @ts-check
// L2: what the Waypoint extension tells the backend about Chrome's tabs. Pure functions, tested by
// vitest from frontend/ (no build step: Chrome loads this folder as it is).

import { runStoryFrames } from './story.js'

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
 *   url: string, group?: string }} ShowCommand
 * @typedef {{ type: 'result', id: number, ok: boolean, error?: string, created?: boolean }} Result
 * @typedef {{ id?: number, windowId: number, url?: string, pendingUrl?: string, title?: string,
 *   lastAccessed?: number, incognito?: boolean, groupId?: number }} FoundTab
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
  // DEC6: with a group (Open in Gmail: "classwork"), only a tab in that tab group is reused, and a new tab joins it.
  const group = typeof msg.group === 'string' && /^[^\n]{1,40}$/.test(msg.group) ? msg.group : null
  try {
    let tabs = (await api.tabs.query({ url: msg.match })).filter(
      (t) => !t.incognito && typeof t.id === 'number' && (hint === null || (t.title ?? '').includes(hint)),
    )
    /** @type {{ id: number, windowId: number }[]} */
    const groups = group === null ? [] : await api.tabGroups.query({ title: group })
    if (group !== null) tabs = tabs.filter((t) => groups.some((g) => g.id === t.groupId))
    tabs.sort((a, b) => (b.lastAccessed ?? 0) - (a.lastAccessed ?? 0))
    const tab = tabs[0]
    if (tab && typeof tab.id === 'number') {
      const now = tab.url || tab.pendingUrl || ''
      const props = hash !== null && now.startsWith(base) ? { url: now.split('#')[0] + hash, active: true } : { active: true }
      await api.tabs.update(tab.id, props)
      await api.windows.update(tab.windowId, { focused: true })
      return { type: 'result', id: msg.id, ok: true, created: false }
    }
    if (group !== null && groups.length > 0) {
      const { id: groupId, windowId } = groups[0]
      const made = await api.tabs.create({ url: msg.url, windowId, active: true })
      if (typeof made?.id === 'number') await api.tabs.group({ groupId, tabIds: [made.id] })
      await api.windows.update(windowId, { focused: true })
      return { type: 'result', id: msg.id, ok: true, created: true }
    }
    let win
    try {
      win = await api.windows.getLastFocused({ windowTypes: ['normal'] })
    } catch {
      win = undefined
    }
    if (win && typeof win.id === 'number') {
      const made = await api.tabs.create({ url: msg.url, windowId: win.id, active: true })
      if (group !== null && typeof made?.id === 'number') {
        const groupId = await api.tabs.group({ tabIds: [made.id], createProperties: { windowId: win.id } })
        await api.tabGroups.update(groupId, { title: group })
      }
      await api.windows.update(win.id, { focused: true })
    } else {
      const made = await api.windows.create({ url: msg.url, focused: true })
      const tabId = made?.tabs?.[0]?.id
      if (group !== null && typeof tabId === 'number') {
        const groupId = await api.tabs.group({ tabIds: [tabId], createProperties: { windowId: made.id } })
        await api.tabGroups.update(groupId, { title: group })
      }
    }
    return { type: 'result', id: msg.id, ok: true, created: true }
  } catch {
    return { type: 'result', id: msg.id, ok: false, error: 'Chrome could not show it' }
  }
}

/**
 * @typedef {{ url: string, pinned?: boolean, group?: string | null, tab_id?: number }} OpenTab
 * @typedef {{ type: 'open_tabs', id: number, tabs: OpenTab[] }} OpenCommand
 * @typedef {{ windows: { create(props: { url?: string, tabId?: number, focused: boolean }):
 *   Promise<{ id?: number, tabs?: { id?: number }[] }> },
 *   tabs: { create(props: { windowId: number, url: string, active: boolean }): Promise<{ id?: number }>,
 *   move(id: number, props: { windowId: number, index: number }): Promise<unknown>,
 *   update(id: number, props: { pinned: boolean }): Promise<unknown>, ungroup(ids: number[]): Promise<unknown>,
 *   group(opts: { tabIds: number[], createProperties: { windowId: number } }): Promise<number> },
 *   tabGroups: { update(id: number, props: { title: string, collapsed: boolean }): Promise<unknown> } }} OpenApi
 */

/** @param {unknown} url */
export function isWeb(url) {
  return typeof url === 'string' && /^https?:\/\//i.test(url)
}

/**
 * L3: opens a workspace's tabs in one new focused window, in order. A tab with a tab_id (already open, e.g.
 * asleep or kept live) is ungrouped and moved in instead of opened again; if it has gone since, it opens.
 * Then tabs sharing a group title are grouped under it. Only http and https pages, or nothing at all.
 * @param {OpenCommand} msg
 * @param {OpenApi} api
 * @returns {Promise<Result & { window_id?: number }>}
 */
async function runOpenTabs(msg, api) {
  const tabs = Array.isArray(msg.tabs) ? msg.tabs : []
  if (!tabs.length) return { type: 'result', id: msg.id, ok: false, error: 'Nothing to open' }
  if (!tabs.every((t) => isWeb(t?.url))) return { type: 'result', id: msg.id, ok: false, error: 'Refused: not a web page' }
  try {
    const reused = tabs.map((t) => t.tab_id).filter((id) => typeof id === 'number')
    if (reused.length) await api.tabs.ungroup(reused).catch(() => {})
    const [first, ...rest] = tabs
    let win
    if (typeof first.tab_id === 'number') {
      win = await api.windows.create({ tabId: first.tab_id, focused: true }).catch(() => undefined)
    }
    win ??= await api.windows.create({ url: first.url, focused: true })
    const windowId = /** @type {number} */ (win.id)
    const ids = [win.tabs?.[0]?.id]
    for (const t of rest) {
      let id
      if (typeof t.tab_id === 'number') {
        try {
          await api.tabs.move(t.tab_id, { windowId, index: -1 })
          id = t.tab_id
        } catch {
          id = undefined
        }
      }
      if (id === undefined) id = (await api.tabs.create({ windowId, url: t.url, active: false })).id
      ids.push(id)
    }
    /** @type {Map<string, number[]>} */
    const groups = new Map()
    for (const [i, t] of tabs.entries()) {
      const id = ids[i]
      if (typeof id !== 'number') continue
      if (t.pinned) await api.tabs.update(id, { pinned: true })
      else if (t.group) groups.set(t.group, [...(groups.get(t.group) ?? []), id])
    }
    for (const [title, tabIds] of groups) {
      const group = await api.tabs.group({ tabIds, createProperties: { windowId } })
      await api.tabGroups.update(group, { title, collapsed: false })
    }
    return { type: 'result', id: msg.id, ok: true, window_id: windowId }
  } catch {
    return { type: 'result', id: msg.id, ok: false, error: 'Chrome could not open them' }
  }
}

/**
 * @typedef {{ tab_id: number, mode: 'close' | 'sleep' | 'live' }} ParkTab
 * @typedef {{ type: 'park', id: number, label: string, window_id: number, tabs: ParkTab[] }} ParkCommand
 */
const MODES = new Set(['close', 'sleep', 'live'])

/**
 * L4, L10, L11: parks a workspace's Chrome window as the box closes, one window on its own. Sleep tabs are
 * unloaded where they are (history and scroll kept; Chrome won't unload the active one), live tabs stay loaded,
 * close tabs close, and the window is minimized. When every tab closes, the window is closed whole, so Chrome
 * keeps one copy of it, and its id comes back as restore_id for Open all to restore (history, scroll and forms).
 * @param {ParkCommand} msg
 * @param {any} api
 * @returns {Promise<Result & { closed?: number, slept?: number, live?: number, kept?: boolean, restore_id?: string }>}
 */
async function runPark(msg, api) {
  const tabs = Array.isArray(msg.tabs) ? msg.tabs : []
  if (!tabs.every((t) => typeof t?.tab_id === 'number' && MODES.has(t.mode)) || typeof msg.window_id !== 'number') {
    return { type: 'result', id: msg.id, ok: false, error: 'Unknown park mode' }
  }
  const by = (/** @type {string} */ mode) => tabs.filter((t) => t.mode === mode).map((t) => t.tab_id)
  const [sleep, live, close] = [by('sleep'), by('live'), by('close')]
  const done = { type: 'result', id: msg.id, ok: true }
  try {
    // The whole window closes only when every tab in it now is one to close (a tab opened since the backend's
    // list would sleep by default).
    const allClose = tabs.length > 0 && !sleep.length && !live.length
    const inWindow = allClose ? await api.tabs.query({ windowId: msg.window_id }) : []
    const closing = new Set(close)
    if (inWindow.length && inWindow.every((/** @type {{ id?: number }} */ t) => closing.has(t.id ?? -1))) {
      await api.windows.remove(msg.window_id)
      /** @type {string | undefined} */
      let restore
      try {
        const [last] = await api.sessions.getRecentlyClosed({ maxResults: 1 })
        if (typeof last?.window?.sessionId === 'string') restore = last.window.sessionId
      } catch {
        restore = undefined
      }
      const out = { ...done, closed: close.length, slept: 0, live: 0, kept: false }
      return restore ? { ...out, restore_id: restore } : out
    }
    let closed = 0
    for (const id of close) {
      try {
        await api.tabs.remove(id)
        closed += 1
      } catch {
        // already gone
      }
    }
    for (const id of sleep) await api.tabs.discard(id).catch(() => {})
    if (tabs.length) await api.windows.update(msg.window_id, { state: 'minimized' })
    return { ...done, closed, slept: sleep.length, live: live.length, kept: tabs.length > 0 }
  } catch {
    return { type: 'result', id: msg.id, ok: false, error: 'Chrome could not park them' }
  }
}

/**
 * L3: brings a box's sleeping (minimized) window back and focuses it.
 * @param {{ id: number, window_id: unknown }} msg
 * @param {any} api
 * @returns {Promise<Result>}
 */
async function runShowWindow(msg, api) {
  if (typeof msg.window_id !== 'number') return { type: 'result', id: msg.id, ok: false, error: 'No such window' }
  try {
    await api.windows.update(msg.window_id, { state: 'normal', focused: true })
    return { type: 'result', id: msg.id, ok: true }
  } catch {
    return { type: 'result', id: msg.id, ok: false, error: 'Window is gone' }
  }
}

/**
 * L11: asks Chrome for its copy of a window it closed (park's restore_id): tabs with their history and scroll.
 * @param {{ id: number, session_id: unknown }} msg
 * @param {any} api
 * @returns {Promise<Result & { window_id?: number }>}
 */
async function runRestore(msg, api) {
  if (typeof msg.session_id !== 'string') return { type: 'result', id: msg.id, ok: false, error: 'No such copy' }
  try {
    const session = await api.sessions.restore(msg.session_id)
    const windowId = session?.window?.id
    if (typeof windowId !== 'number') return { type: 'result', id: msg.id, ok: false, error: 'Chrome has no copy' }
    return { type: 'result', id: msg.id, ok: true, window_id: windowId }
  } catch {
    return { type: 'result', id: msg.id, ok: false, error: 'Chrome has no copy' }
  }
}

/**
 * L3: runs a command the backend relayed from the switcher. Focus makes the tab active and its window
 * focused (Hammerspoon then activates Chrome, which moves macOS to that window's Space). Show finds or opens
 * a Gmail or Google Calendar tab (runShow).
 * @param {Command | ShowCommand | OpenCommand | ParkCommand} msg
 * @param {any} api chrome, or a stand-in in tests
 * @returns {Promise<Result>}
 */
export async function runCommand(msg, api) {
  if (msg.type === 'show') return runShow(/** @type {ShowCommand} */ (msg), api)
  if (msg.type === 'open_tabs') return runOpenTabs(/** @type {OpenCommand} */ (msg), api)
  if (msg.type === 'park') return runPark(/** @type {ParkCommand} */ (msg), api)
  if (msg.type === 'show_window') return runShowWindow(/** @type {any} */ (msg), api)
  if (msg.type === 'restore') return runRestore(/** @type {any} */ (msg), api)
  if (msg.type === 'story_frames') return runStoryFrames(/** @type {any} */ (msg), api)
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
