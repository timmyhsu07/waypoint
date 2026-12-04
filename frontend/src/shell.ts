// Messages to the Hammerspoon webview that hosts this page (hammerspoon/waypoint/shell.lua).
// Outside the shell (a normal browser tab in dev) they do nothing.

export type ShellMessage =
  | { type: 'hide' }
  | { type: 'ready' }
  | { type: 'focus'; wid: number; space: number }
  | { type: 'sweep' }

declare global {
  interface Window {
    webkit?: { messageHandlers?: { waypoint?: { postMessage(msg: unknown): void } } }
    /** Called by the shell after each show. */
    waypointShown?: () => void
  }
}

export function inShell(): boolean {
  return Boolean(window.webkit?.messageHandlers?.waypoint)
}

export function post(msg: ShellMessage): void {
  window.webkit?.messageHandlers?.waypoint?.postMessage(msg)
}
