// Messages to the window that hosts this page: the switcher popup (Hammerspoon's webview,
// hammerspoon/waypoint/shell.lua) or Waypoint.app (app/Sources/main.swift), which hands window actions on to
// Hammerspoon. Outside both (a normal browser tab in dev, the demo) they do nothing.

import type { PageId } from './pages'
import type { PopupLook } from './popup/looks'

/** M11: which window hosts the page, from `?shell=`: the switcher popup alone, Waypoint.app, or a browser tab. */
export type ShellMode = 'switcher' | 'app' | 'browser'

export function shellMode(search: string = window.location.search): ShellMode {
  const v = new URLSearchParams(search).get('shell')
  return v === 'switcher' || v === 'app' ? v : 'browser'
}

export type ShellMessage =
  | { type: 'hide' }
  | { type: 'ready' }
  | { type: 'focus'; wid: number; space: number | null }
  | { type: 'store'; wid: number }
  | { type: 'close'; wid: number }
  // N6: quits the window's app; Hammerspoon allows it only for ChatGPT and Claude.
  | { type: 'quit'; wid: number }
  | { type: 'reopen'; bundle_id: string | null; pointer: string | null }
  | { type: 'sweep' }
  /** O14: Now playing's buttons, run by hammerspoon/waypoint/spotify.lua. */
  | { type: 'spotify'; action: 'toggle' | 'next' | 'prev' | 'open' | 'refresh' }
  /** O10: when the footer timer ends, so Hammerspoon can notify; null cancels. */
  | { type: 'timer'; ends_ms: number | null }
  /** Hide without giving focus back, then activate the app (Chrome, after a tab was focused). */
  | { type: 'activate'; bundle_id: string }
  /** Put text on the pasteboard; the HUD stays up. */
  | { type: 'copy'; text: string }
  /** Open an http, https or mailto link in the default browser (links in mail); the shell refuses others. */
  | { type: 'open_url'; url: string }
  /** 0.18: the whole page's zoom, in percent (50 to 200). Waypoint.app only. */
  | { type: 'zoom'; percent: number }
  /** 0.21: which look the popup has; Hammerspoon gives the window that look's size. */
  | { type: 'look'; look: PopupLook }
  /** The popup: hide, then open Waypoint.app, on a page if one is given (waypoint://open?page=&id=). */
  | { type: 'open_app'; page?: PageId; id?: string }

declare global {
  interface Window {
    webkit?: { messageHandlers?: { waypoint?: { postMessage(msg: unknown): void } } }
    /** Called by the shell after each show; Waypoint.app passes the deep link's page and id, if any. */
    waypointShown?: (target?: { page?: unknown; id?: unknown }) => void
    /** 0.21: called by the shell when the popup hides. */
    waypointHidden?: () => void
    /** O9: ms from the last waypointShown call to the second animation frame after it (painted). */
    waypointPaintMs?: number
    /** O9: the wall clock (ms) at that frame, so a timing script can measure from its own show(). */
    waypointPaintedAt?: number
    /** Called by the shell when the window list changed while the HUD is up. */
    waypointChanged?: () => void
    /** Waypoint.app's View menu: 1 zooms in, -1 out, 0 back to 100%. */
    waypointZoom?: (dir: 1 | -1 | 0) => void
  }
}

export function inShell(): boolean {
  return Boolean(window.webkit?.messageHandlers?.waypoint)
}

export function post(msg: ShellMessage): void {
  window.webkit?.messageHandlers?.waypoint?.postMessage(msg)
}

/** Open a link in the default browser: through the shell, or a new tab outside it (dev, the demo). */
export function openUrl(url: string): void {
  if (inShell()) post({ type: 'open_url', url })
  else window.open(url, '_blank', 'noopener')
}
