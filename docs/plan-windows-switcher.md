# Plan: windows, the switcher, and the app shell

Written 2026-12-02. Feature IDs: N9, N10, K7 in docs/features.md.

## Can Waypoint be the switcher?
Yes, as its own hotkey switcher next to macOS, not a replacement for Cmd-Tab or Mission Control.

1. Press the hotkey (e.g. Option-Space). The Waypoint window appears on the current Space, search box focused.
2. Type a few letters. Fuzzy search runs in the frontend over nodes, windows, Chrome tabs, tasks and emails held in memory. Target under 20 ms.
3. Enter on a window: the backend asks the window helper to focus that window. macOS raises it and moves you to the Space it lives on, the same as clicking it in Mission Control.
4. Enter on a Chrome tab: the extension activates the tab and focuses its Chrome window.
5. Enter on a node: Open (N6) raises all of its windows.
6. Waypoint hides itself after the jump. The hotkey again brings it back. Esc hides it without switching.

Cmd-Tab and Mission Control keep working. Taking over Cmd-Tab is possible (AltTab does it with an event tap) but not worth it for v1.

## Interaction model (decided: built in-house, Raycast-style)
Prototype: board D on the design canvas, https://claude.ai/artifact/Kmn5GQMT17FzHfbhEFhMsF#artboard-Switcher (source: proposed-designs/canvas/Switcher.dc.html).

| Key | At the root | Inside a node | Action panel open |
|---|---|---|---|
| Type | Filter everything; aliases match exactly (`rt` = RealTorch) | Filter this node's items | |
| Up / Down | Move selection | Move selection | Move selection |
| Enter | Node: drill in. Window or tab: focus it, hide Waypoint. Task, mail, command: open or run | Same | Run the selected action |
| Cmd-K | Open the action panel for the selection | Same | Close it |
| Single letter | | | Run that action (S Store, C Close, L Lock, M Move) |
| Esc | Clear the query, then hide | Back one level | Close the panel |

- Empty root shows nodes, On-bar windows and commands. Typing searches every provider (P1).
- No match: fallback rows "Add task: …", "Add event: …", "Search Gmail for …" (P5).
- Results grouped by kind; windows show their mode tag (BAR, STORED, CLOSED, LOCK).
- Footer always says what Enter and Esc will do right now.

## How windows are tracked (N3, N10)
- Hammerspoon runs on the Mac with the Accessibility permission. Its `hs.window.filter` sends an event to the backend whenever a window opens, closes, gets focus or changes title. No polling, so the inventory is current and costs nothing while idle.
- Each window gets a row: app, title, macOS window id while open, node, mode (On bar, Stored, Closed), lock.
- Actions through Hammerspoon: focus (`win:focus()`), store (`win:minimize()` or `app:hide()`), close (`win:close()` after saving a pointer), reopen from a pointer (`open -a <App> <path>` or `open <url>`).
- Limits: macOS has no public API to create Spaces or move windows between them (N7 stays optional). Full-screen apps live on their own Space. A few apps expose poor window titles; those show by app name.

## The app shell (K7): an app you open and close
Phase 1, this weekend:
- Backend (FastAPI) runs as a launchd agent, so it is always up and the UI opens instantly.
- Frontend is a Hammerspoon webview on every Space (S2 replaced the Chrome app window, which could only live on the desktop Space).
- Hammerspoon owns the global hotkey: show or hide that window, focus the search box.
Phase 2, once v1 is used daily:
- Wrap the same React frontend in an app (Tauri in this plan; built in Swift in M11, see below): a real `.app` with its own window, menu bar icon, global shortcut plugin, and the Python backend shipped as a sidecar. Tauri uses the system WebKit view, so it uses far less memory than Electron, which matters for an app meant to save memory.
- Optional later: move the window helper from Hammerspoon into the app to drop the Hammerspoon dependency.
Not chosen: Electron (memory), full Swift rewrite (slowest to build, though fastest at runtime).

Decided 2026-12-06 (M9 decision, built in M11): the hotkey shows only the switcher, and Waypoint is an app.
| | Switcher popup (Ctrl-Option-Space) | Waypoint.app |
|---|---|---|
| What | Search, jump, Cmd-K actions, add a to do | Every page: Map, Today, Inbox, Calendar, Prep, Notes, Models, Workspaces |
| Window | Non-activating panel on the current Space, every Space and full-screen app included | Normal window: Dock icon, Cmd-Tab, resize, minimize, close |
| Built with | Hammerspoon webview (as now, made smaller) | Swift window (AppKit + WKWebView) loading 127.0.0.1:8787; Tauri until the user chose Swift on 2026-12-06 |
| Hides | After a jump, or Esc | Only when I close or minimize it |
| Opens the other | Open Waypoint (Cmd-O), or Enter on a page row: opens the app on that page, reopening or unminimizing it | The switcher stays on the hotkey |

## How to build experimental apps like this
1. Spike the riskiest pieces first, each as a throwaway script in `spikes/`, before any real code: hotkey shows a window; list all windows with titles; focus a window on another Space; focus a Chrome tab from outside Chrome; speech to text with whisper.cpp. If a spike fails, the design changes before it costs anything.
2. Build thin vertical slices: one feature end to end (data, backend, UI) before the next. First slice: window inventory to switcher to focus.
3. Use it daily from day one and keep a `docs/friction.md` list of everything annoying. That list drives the next week.
4. Keep everything reversible: features behind flags in `settings`, SQLite backed up nightly, notes in git.
5. With coding agents: plan mode for anything multi-file, one feature ID per session, `/clear` between features, tests for parsers and sync code.
6. Personal builds run unsigned on your own Mac; macOS will ask for Accessibility and Automation permissions the first time.
