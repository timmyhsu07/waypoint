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
 * L4, L10: parks a workspace's tabs as it closes. Sleep moves tabs into a collapsed "Asleep · <label>"
 * group in the most recently used other window (a new minimized one when there is none) and discards them;
 * live moves them into one new minimized window; close closes them.
 * @param {ParkCommand} msg
 * @param {any} api
 * @returns {Promise<Result & { closed?: number, slept?: number, live?: number }>}
 */
async function runPark(msg, api) {
  const tabs = Array.isArray(msg.tabs) ? msg.tabs : []
  if (!tabs.every((t) => typeof t?.tab_id === 'number' && MODES.has(t.mode))) {
    return { type: 'result', id: msg.id, ok: false, error: 'Unknown park mode' }
  }
  const by = (/** @type {string} */ mode) => tabs.filter((t) => t.mode === mode).map((t) => t.tab_id)
  const [sleep, live, close] = [by('sleep'), by('live'), by('close')]
  try {
    if (sleep.length) {
      /** @type {Map<number, number>} */
      const recent = new Map()
      for (const t of await api.tabs.query({})) {
        if (t.incognito || t.windowId === msg.window_id) continue
        recent.set(t.windowId, Math.max(recent.get(t.windowId) ?? 0, t.lastAccessed ?? 0))
      }
      const best = [...recent].sort((a, b) => b[1] - a[1])[0]
      const target = best ? best[0] : (await api.windows.create({ url: 'about:blank', focused: false, state: 'minimized' })).id
      for (const id of sleep) await api.tabs.update(id, { pinned: false }) // pinned tabs can't join a group
      await api.tabs.move(sleep, { windowId: target, index: -1 })
      const title = `Asleep · ${msg.label}`
      const [existing] = await api.tabGroups.query({ windowId: target, title })
      const group = existing
        ? await api.tabs.group({ groupId: existing.id, tabIds: sleep })
        : await api.tabs.group({ tabIds: sleep, createProperties: { windowId: target } })
      await api.tabGroups.update(group, { title, collapsed: true })
      for (const id of sleep) await api.tabs.discard(id).catch(() => {})
    }
    if (live.length) {
      const [first, ...rest] = live
      const win = await api.windows.create({ tabId: first, focused: false })
      if (rest.length) await api.tabs.move(rest, { windowId: win.id, index: -1 })
      await api.windows.update(win.id, { state: 'minimized' })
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
    return { type: 'result', id: msg.id, ok: true, closed, slept: sleep.length, live: live.length }
  } catch {
    return { type: 'result', id: msg.id, ok: false, error: 'Chrome could not park them' }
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
