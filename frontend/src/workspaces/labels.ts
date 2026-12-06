// L1-L4, L10: labels for the Workspaces page. Pure, so they can be tested without a page.

import type { CloseResult, OpenResult, ParkMode } from '../api'
import type { ShellMessage } from '../shell'

const CYCLE: ParkMode[] = ['close', 'sleep', 'live']

/** A tab's park chip cycles Close → Sleep → Keep live → Close. */
export function nextPark(mode: ParkMode): ParkMode {
  return CYCLE[(CYCLE.indexOf(mode) + 1) % CYCLE.length]
}

export function parkLabel(mode: ParkMode): string {
  return mode.toUpperCase()
}

/** Where a page is: its host and port, without a leading www.; '' for something that isn't a URL. */
export function host(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return ''
  }
}

/** Saved tabs counted by group, in the order the groups first appear; ungrouped tabs last as "No group". */
export function groups(items: { tab_group: string | null }[]): { name: string; n: number }[] {
  const counts = new Map<string, number>()
  let loose = 0
  for (const i of items) {
    if (i.tab_group === null) loose += 1
    else counts.set(i.tab_group, (counts.get(i.tab_group) ?? 0) + 1)
  }
  const out = [...counts].map(([name, n]) => ({ name, n }))
  return loose ? [...out, { name: 'No group', n: loose }] : out
}

const CHROME = 'com.google.Chrome'

/** L3: what the page sends the shell after Open: reopen each Closed window, then bring Chrome forward when it
 * opened or focused the box's tabs (otherwise its window stays behind Waypoint). */
export function afterOpen(r: OpenResult): ShellMessage[] {
  const out: ShellMessage[] = r.reopen.map((w) => ({ type: 'reopen', bundle_id: w.bundle_id, pointer: w.pointer }))
  if (r.window_id !== null) out.push({ type: 'activate', bundle_id: CHROME })
  return out
}

/** L4: after Close, the shell closes the box's other windows the backend listed (not locked, not Chrome). */
export function afterClose(r: CloseResult): ShellMessage[] {
  return r.close_wids.map((wid) => ({ type: 'close', wid }))
}
