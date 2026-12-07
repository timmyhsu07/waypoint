// L1-L4, L10: labels for the Workspaces page. Pure, so they can be tested without a page.

import type { CloseResult, OpenResult, ParkMode } from '../api'
import type { ShellMessage } from '../shell'
import { plural } from './fieldKeys'

const CYCLE: ParkMode[] = ['close', 'sleep', 'live']

/** A tab's park chip cycles Close → Sleep → Keep live → Close. */
export function nextPark(mode: ParkMode): ParkMode {
  return CYCLE[(CYCLE.indexOf(mode) + 1) % CYCLE.length]
}

export function parkLabel(mode: ParkMode): string {
  return mode.toUpperCase()
}

const HINTS: Record<ParkMode, string> = {
  close: 'closed; Open all brings it back',
  sleep: 'unloaded, stays in its window',
  live: 'stays loaded, in its window',
}

/** L10, L11: what a park mode does to a tab when its box closes. */
export function parkHint(mode: ParkMode): string {
  return HINTS[mode]
}

/** Where a page is: its host and port, without a leading www.; '' for something that isn't a URL. */
export function host(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return ''
  }
}

const CHROME = 'com.google.Chrome'

/** L3: what the page sends the shell after Open: reopen each Closed window, then bring Chrome forward when it
 * opened or focused the box's tabs (otherwise its window stays behind Waypoint). */
export function afterOpen(r: OpenResult): ShellMessage[] {
  const out: ShellMessage[] = r.reopen.map((w) => ({ type: 'reopen', bundle_id: w.bundle_id, pointer: w.pointer }))
  if (r.window_id !== null) out.push({ type: 'activate', bundle_id: CHROME })
  return out
}

/**
 * L4, N6: after Close, the shell closes the box's other windows the backend listed (not locked, not Chrome), then
 * quits the apps it listed (ChatGPT and Claude, by one window of each).
 */
export function afterClose(r: CloseResult): ShellMessage[] {
  return [
    ...r.close_wids.map((wid): ShellMessage => ({ type: 'close', wid })),
    ...r.quit_wids.map((wid): ShellMessage => ({ type: 'quit', wid })),
  ]
}

/** L3, N6: the line Open all leaves: how the Chrome window came back, then the windows and apps it opened. */
export function openSummary(r: OpenResult): string {
  const tabs = r.opened + r.reused
  const parts: string[] = []
  if (r.restored) parts.push(`Chrome window restored, ${plural(tabs, 'tab')}`)
  else if (tabs > 0) parts.push(`Opened ${plural(tabs, 'tab')}`)
  else if (r.window_id !== null) parts.push('Chrome window back')
  const windows = r.reopen.filter((w) => w.pointer !== null).length
  const apps = r.reopen.length - windows
  if (windows > 0) parts.push(`${parts.length ? 'reopened' : 'Reopened'} ${plural(windows, 'window')}`)
  if (apps > 0) parts.push(`${parts.length ? 'launched' : 'Launched'} ${plural(apps, 'app')}`)
  const did = parts.join(', ') || 'Nothing to open'
  return r.note ? `${did} · Left off: ${r.note}` : did
}

/** L4, L11, N6: the line Close leaves: the tabs by mode, where the Chrome window went, the windows and apps. */
export function closeSummary(name: string, r: CloseResult): string {
  const tabs = [
    r.closed ? `${r.closed} closed` : '',
    r.slept ? `${r.slept} asleep` : '',
    r.live ? `${r.live} kept live` : '',
  ].filter((s) => s !== '')
  const parts = [
    tabs.length ? `Tabs: ${tabs.join(', ')}` : '',
    r.kept ? 'Chrome window minimized' : r.closed ? 'Chrome window closed' : '',
    r.close_wids.length ? `${plural(r.close_wids.length, 'window')} closed` : '',
    r.quit_wids.length ? `${plural(r.quit_wids.length, 'app')} quit` : '',
  ].filter((s) => s !== '')
  return [`Closed ${name}`, ...parts].join(' · ')
}
