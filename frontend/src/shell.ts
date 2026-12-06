// Messages to the Hammerspoon webview that hosts this page (hammerspoon/waypoint/shell.lua).
// Outside the shell (a normal browser tab in dev) they do nothing.

export type ShellMessage =
  | { type: "hide" }
  | { type: "ready" }
  | { type: "focus"; wid: number; space: number | null }
  | { type: "store"; wid: number }
  | { type: "close"; wid: number }
  | { type: "reopen"; bundle_id: string | null; pointer: string | null }
  | { type: "sweep" }
  /** Hide without giving focus back, then activate the app (Chrome, after a tab was focused). */
  | { type: "activate"; bundle_id: string }
  /** Put text on the pasteboard; the HUD stays up. */
  | { type: "copy"; text: string }
  /** Open an http, https or mailto link in the default browser (links in mail); the shell refuses others. */
  | { type: "open_url"; url: string };

declare global {
  interface Window {
    webkit?: {
      messageHandlers?: { waypoint?: { postMessage(msg: unknown): void } };
    };
    /** Called by the shell after each show. */
    waypointShown?: () => void;
    /** O9: ms from the last waypointShown call to the second animation frame after it (painted). */
    waypointPaintMs?: number;
    /** O9: the wall clock (ms) at that frame, so a timing script can measure from its own show(). */
    waypointPaintedAt?: number;
    /** Called by the shell when the window list changed while the HUD is up. */
    waypointChanged?: () => void;
  }
}

export function inShell(): boolean {
  return Boolean(window.webkit?.messageHandlers?.waypoint);
}

export function post(msg: ShellMessage): void {
  window.webkit?.messageHandlers?.waypoint?.postMessage(msg);
}

/** Open a link in the default browser: through the shell, or a new tab outside it (dev, the demo). */
export function openUrl(url: string): void {
  if (inShell()) post({ type: "open_url", url });
  else window.open(url, "_blank", "noopener");
}
