// O1: while Waypoint.app is minimized, the backend's 3-minute Google sync pauses (backend/waypoint/sync.py).
// The app calls window.waypointMinimized(true) when its window goes to the Dock and again every few minutes while
// it stays there (each call renews a pause that would otherwise run out), and (false) when it comes back, which
// syncs at once if the last sync is over a minute old. A page that unloads while minimized ends the pause first.

import type { ShellMode } from './shell'

export type SendPause = (paused: boolean, keepalive: boolean) => Promise<unknown>

type Win = EventTarget & { waypointMinimized?: (yes: unknown) => void }

/** Installs the hook in Waypoint.app's page only (never the popup or a browser tab); true when it did. */
export function installPause(win: Win, mode: ShellMode, send: SendPause): boolean {
  if (mode !== 'app') return false
  let minimized = false
  const tell = (paused: boolean, keepalive: boolean) => {
    // Dropped on failure: a pause the backend doesn't hear about again runs out by itself.
    send(paused, keepalive).catch(() => undefined)
  }
  win.waypointMinimized = (yes) => {
    minimized = yes === true
    tell(minimized, false)
  }
  win.addEventListener('pagehide', () => {
    if (!minimized) return
    minimized = false
    tell(false, true)
  })
  return true
}
