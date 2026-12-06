# M11 Waypoint app and switcher popup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Waypoint becomes a normal Mac app window holding every page, and Ctrl-Option-Space shows only the switcher, which opens the app on a page.

**Architecture:** A thin Swift (AppKit + WKWebView) Waypoint.app loads `http://127.0.0.1:8787/?shell=app`; the Hammerspoon webview loads `?shell=switcher` at palette size. The React app reads `shell` from the query and renders either the switcher alone or the full frame. The popup opens the app with `waypoint://open?page=<page>&id=<id>`; the app sends window actions (focus, store, close, reopen, sweep) to Hammerspoon as a distributed notification, which Hammerspoon carries out only for windows the backend lists.

**Tech Stack:** Swift 6.3 with `swiftc` (command line tools only; SwiftPM can't link here), React + TypeScript (vitest), Hammerspoon Lua, FastAPI (one constant).

**Spec:** docs/decisions.md "M9 decision (2026-12-06)" and docs/packaging.md "Stage 2a"; acceptance in docs/dev-plan.md row M11. Changed 2026-12-06 by the user: Swift instead of Tauri (Rust isn't installed; Swift is).

## Global Constraints

- App: bundle id `com.timhsu.waypoint.app`, name Waypoint, executable `Waypoint`, URL scheme `waypoint`, macOS 14 or later, ad-hoc signed (no certificate exists yet; it needs no Accessibility grant).
- Deep link: `waypoint://open?page=<page>&id=<id>`. Pages: map, today, workspaces, inbox, calendar, prep, models. id matches `^[A-Za-z0-9._-]{1,100}$`. No page: show the app as it is. Unknown page: Map. A bad id is dropped.
- The app window loads only `http://127.0.0.1:8787` (or `http://localhost:5173` when `defaults write com.timhsu.waypoint.app url http://localhost:5173/`). Links leave only as http, https or mailto, in the default browser.
- App window: 1280 x 860 by default, at least 900 x 600, frame remembered under the autosave name `Waypoint`. Close (red button, Cmd-W) hides; Cmd-Q quits; the Dock icon shows it again.
- Popup: 760 x 480, centered on the screen under the mouse, still non-activating on every Space.
- Notification name `com.timhsu.waypoint.shell`, object a JSON string of validated fields only.
- Never log window titles, pointers, URLs, mail or tab titles (AGENTS.md).
- One feature ID per commit (K7 for the app and shell, N3 for the window skip); commit bodies per AGENTS.md.

## Review Focus

- A deep link that launches the app (cold start): the target page must win once the page reports ready, not be lost or replaced by the day rule.
- The backend down when the app opens: a fallback page, then a reload once it answers (on activation, or every 15 s while failed), delivering any pending target.
- The app window hidden by Close or minimized when the popup opens it: shown, unminimized and focused.
- Two registered copies of Waypoint.app (build folder and /Applications): links must open the installed one; `make install-app` unregisters the build copy.
- A forged notification (a wid Waypoint doesn't list, a locked window, a pointer of no Closed row): refused by Hammerspoon's row check.

---

### Task 1: The shell modes and the page rules (frontend, pure)

**Files:**
- Modify: `frontend/src/shell.ts`, `frontend/src/pages.ts`, `frontend/src/ui.ts` (comment only)
- Test: `frontend/src/pages.test.ts`, new `frontend/src/shell.test.ts`

**Interfaces:**
- Produces: `shellMode(search?: string): 'switcher' | 'app' | 'browser'`; ShellMessage `{ type: 'open_app'; page?: PageId; id?: string }`; `appTarget(ev: PageEvent): { page: PageId; id?: string }`; `targetEvent(t: { page?: unknown; id?: unknown } | null | undefined): PageEvent | null`; `onAppShow(s: { page: PageId; lastDay: string | null; today: string; target: PageEvent | null }): PageId`, where `PageEvent = Extract<UiEvent, { type: 'page' }>`.

- [ ] **Step 1: Write the failing tests**

```ts
test('shellMode reads ?shell=', () => {
  expect(shellMode('?shell=switcher')).toBe('switcher')
  expect(shellMode('?shell=app')).toBe('app')
  expect(shellMode('')).toBe('browser')
  expect(shellMode('?shell=evil')).toBe('browser')
})
test('appTarget: a page event as deep link fields', () => {
  expect(appTarget({ type: 'page', page: 'inbox', thread: 't1' })).toEqual({ page: 'inbox', id: 't1' })
  expect(appTarget({ type: 'page', page: 'prep', prefill: 'two-sum' })).toEqual({ page: 'prep', id: 'two-sum' })
  expect(appTarget({ type: 'page', page: 'workspaces', box: 4 })).toEqual({ page: 'workspaces', id: '4' })
  expect(appTarget({ type: 'page', page: 'today' })).toEqual({ page: 'today' })
})
test('targetEvent: only known pages, ids checked per page', () => {
  expect(targetEvent(null)).toBeNull()
  expect(targetEvent({})).toBeNull()
  expect(targetEvent({ page: 'inbox', id: '18c2f' })).toEqual({ type: 'page', page: 'inbox', thread: '18c2f' })
  expect(targetEvent({ page: 'prep', id: 'two-sum' })).toEqual({ type: 'page', page: 'prep', prefill: 'two-sum' })
  expect(targetEvent({ page: 'workspaces', id: '4' })).toEqual({ type: 'page', page: 'workspaces', box: 4 })
  expect(targetEvent({ page: 'workspaces', id: 'x' })).toEqual({ type: 'page', page: 'workspaces' })
  expect(targetEvent({ page: 'inbox', id: 'a"b' })).toEqual({ type: 'page', page: 'inbox' })
  expect(targetEvent({ page: 'calendar', id: '9' })).toEqual({ type: 'page', page: 'calendar' })
  expect(targetEvent({ page: 'nope' })).toEqual({ type: 'page', page: 'map' })
})
test('onAppShow: a link wins, then the first show of a day lands on Today', () => {
  const t = { type: 'page', page: 'inbox' } as const
  expect(onAppShow({ page: 'prep', lastDay: '2026-12-05', today: '2026-12-06', target: t })).toBe('inbox')
  expect(onAppShow({ page: 'prep', lastDay: '2026-12-05', today: '2026-12-06', target: null })).toBe('today')
  expect(onAppShow({ page: 'prep', lastDay: null, today: '2026-12-06', target: null })).toBe('today')
  expect(onAppShow({ page: 'prep', lastDay: '2026-12-06', today: '2026-12-06', target: null })).toBe('prep')
})
```

- [ ] **Step 2: Run them and watch them fail**

Run: `cd frontend && npx vitest run src/pages.test.ts src/shell.test.ts`
Expected: FAIL, the new functions aren't exported.

- [ ] **Step 3: Implement in `shell.ts` and `pages.ts`**

Ids: inbox thread `^[A-Za-z0-9_-]{1,64}$`, prep slug `^[a-z0-9-]{1,100}$`, workspaces box `^\d{1,9}$` (as a number); other pages take no id.

- [ ] **Step 4: Run them and watch them pass**

Run: `cd frontend && npx vitest run src/pages.test.ts src/shell.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit** (with Task 2, one K7 commit for the frontend).

### Task 2: The switcher alone, and the app mode (frontend)

**Files:**
- Create: `frontend/src/SwitcherApp.tsx`
- Modify: `frontend/src/main.tsx`, `frontend/src/App.tsx`, `frontend/src/Palette.tsx`, `frontend/src/providers/commands.ts`, `frontend/src/palette.css`, `frontend/src/ui.ts` (an `open-app` event)
- Test: `frontend/src/providers/commands.test.ts` (or the existing commands test file)

**Interfaces:**
- Consumes: Task 1's functions.
- Produces: `commandsProvider` deps gain `openApp?: () => void`; with it, an "Open Waypoint" command (key `cmd:open-app`, Enter runs `openApp`). `Palette` gains `switcher?: boolean`. UiEvent gains `{ type: 'open-app' }`.

- [ ] **Step 1: Write the failing test**: with `openApp` given, the empty root lists "Open Waypoint" among the commands and its first action calls `openApp`; without it, no such row.
- [ ] **Step 2: Run it, watch it fail** (`cd frontend && npx vitest run src/providers`). Expected: FAIL, no row.
- [ ] **Step 3: Implement**
  - `main.tsx`: `shellMode() === 'switcher'` renders `<SwitcherApp />`, otherwise `<App />`.
  - `SwitcherApp`: loads and applies the saved colorway; renders `<Palette open switcher onClose={() => post({ type: 'hide' })} />`; on UiEvents, `page` posts `{ type: 'open_app', ...appTarget(ev) }`, `open-app` posts `{ type: 'open_app' }`, `theme` applies and saves the theme, `sync` and `connect` run and report with `done` or `fail`; Cmd-O posts `{ type: 'open_app' }`; `window.waypointShown` keeps the O9 paint timing and emits `palette` (root, fresh lists).
  - `Palette`: with `switcher`, passes `openApp: () => emit({ type: 'open-app' })` to the commands, and its backdrop gets the class `solo` (no hatching, the palette fills the webview).
  - `App` in app mode: the palette starts closed; Esc on a page only leaves a field (never `hide`); `window.waypointShown(target?)` runs `targetEvent` and `onAppShow` (no palette), emits the target's page event if any, bumps `shown` and syncs if stale. Browser mode keeps today's behavior.
- [ ] **Step 4: Run and pass**: `make test` then `make lint`. Expected: all pass, lint clean. Then `make build`, and check in the demo (`?shell=switcher`, `?shell=app`) with /browse: the switcher alone fills the window; Enter on Today posts nothing visible (no shell) and doesn't throw; the app mode shows a page with the palette closed.
- [ ] **Step 5: Commit** `K7: switcher-only popup and app mode in the UI`.

### Task 3: Waypoint.app in Swift

**Files:**
- Create: `app/Sources/Link.swift` (pure rules), `app/Sources/main.swift` (AppDelegate, window, web view, menus), `app/Tests/LinkTests.swift` (an `@main` runner), `app/Info.plist`, `app/icon.swift` (draws the 1024 px icon), `app/build.sh` (build, test, install)
- Modify: `Makefile` (`app`, `app-test`, `install-app`; `test` also runs `app-test`), `.gitignore` (`app/build/`)

**Interfaces:**
- Produces, in `Link.swift`: `enum Link` with `static let pages: [String]`, `static func target(_ url: URL) -> Target?` (`struct Target: Equatable { page: String?; id: String? }`), `static func shownScript(_ t: Target?) -> String`, `static func base(override: String?) -> URL`, `static func allowed(_ url: URL, base: URL) -> Bool`, `static func external(_ url: URL) -> Bool`, `static func classify(_ body: Any) -> PageMessage` with `enum PageMessage: Equatable { case ready, ignore, copy(String), openURL(URL), activate(String), relay(String) }`.

- [ ] **Step 1: Write the failing tests** in `LinkTests.swift` (a `check(_:_:)` helper; exit 1 on any failure; prints `N passed`):
  - `target`: `waypoint://open?page=inbox&id=18c2f` gives (inbox, 18c2f); `waypoint://open` gives (nil, nil); `?page=nope` gives (map, nil); `?page=inbox&id=a%22b` gives (inbox, nil); `https://open?page=inbox` and `waypoint://other?page=inbox` give nil.
  - `shownScript(nil)` is `window.waypointShown && window.waypointShown()`; with a target it passes a JSON object with sorted keys, e.g. `{"id":"x","page":"inbox"}`.
  - `base(nil)` is `http://127.0.0.1:8787/?shell=app`; `base("http://localhost:5173/")` is `http://localhost:5173/?shell=app`; `base("http://evil.com/")` is the default.
  - `allowed`: same origin yes (any path or query), `about:blank` yes, another port or host no. `external`: http, https, mailto yes; file, javascript, waypoint no.
  - `classify`: `{type: ready}` gives `.ready`; `hide` gives `.ignore`; `copy` with text gives `.copy`; `open_url` https gives `.openURL`, javascript gives `.ignore`; `activate` Chrome gives `.activate`, any other bundle `.ignore`; `focus` with wid 7 and space 3 gives `.relay('{"space":3,"type":"focus","wid":7}')`; `close` with no wid `.ignore`; `reopen` keeps only `bundle_id` and `pointer` strings; `sweep` gives `.relay('{"type":"sweep"}')`; unknown types and non-dictionaries `.ignore`.
- [ ] **Step 2: Run them and watch them fail**: `make app-test`. Expected: compile error, `Link` missing.
- [ ] **Step 3: Implement `Link.swift`**, then `main.swift`:
  - `NSApplication` with a delegate; a titled, closable, miniaturizable, resizable window (dark appearance, background `#0a0a0a`), `setFrameAutosaveName("Waypoint")`, default size centered, min size; a `WKWebView` with the `waypoint` message handler loading `Link.base(UserDefaults url)`.
  - Menus: Waypoint (About, Hide, Hide Others, Show All, Quit), Edit (Undo, Redo, Cut, Copy, Paste, Select All; WKWebView needs them for Cmd-C/V), View (Reload Cmd-R), Window (Minimize, Zoom, Close Cmd-W).
  - `windowShouldClose` hides and returns false; `applicationShouldHandleReopen` shows; `applicationShouldTerminateAfterLastWindowClosed` is false.
  - `application(_:open:)`: the first `Link.target` becomes the pending target; show, unminimize, `NSApp.activate()`, `makeKeyAndOrderFront`; if the window is already key, deliver now.
  - Deliver (`evaluateJavaScript(Link.shownScript(pending))`, then clear) on `windowDidBecomeKey` and on the page's `ready`, only once the page has said `ready`.
  - Navigation: allow `Link.allowed`; a link-activated `Link.external` URL opens with `NSWorkspace`; everything else is cancelled; `createWebViewWith` opens external links and returns nil.
  - Load failure: a fallback page (the same words as the popup's), `ready` cleared; reload on becoming key and every 15 s while failed.
  - Messages: `classify`; `copy` to the pasteboard, `openURL` with `NSWorkspace`, `activate` the running Chrome, `relay` posts `com.timhsu.waypoint.shell` with the JSON as object (`deliverImmediately`). Never logs any of them.
  - `Info.plist`: the ids above, `CFBundleURLTypes` for `waypoint`, `NSAppTransportSecurity.NSAllowsLocalNetworking`, `LSMinimumSystemVersion` 14.0, `CFBundleIconFile` Waypoint.
  - `icon.swift`: the Orbital colors: `#0a0a0a` rounded square, `#3a3020` grid, a `#f0b32a` 90-degree route and a `#47ffa9` waypoint marker; `build.sh` makes the iconset with `sips` and `iconutil`.
  - `build.sh app`: compile `swiftc -O` into `app/build/Waypoint.app/Contents/MacOS/Waypoint`, copy the plist and icon, `codesign --force --sign -`. `build.sh test`: `swiftc -Onone -parse-as-library Link.swift LinkTests.swift` and run it. `build.sh install`: build, quit a running Waypoint.app, copy to `/Applications/Waypoint.app`, `lsregister -f` it and `lsregister -u` the build copy.
- [ ] **Step 4: Run and pass**: `make app-test` (Expected: `N passed`, exit 0), `make app` (Expected: `codesign -v app/build/Waypoint.app` passes, `plutil -lint app/Info.plist` OK), `make test`.
- [ ] **Step 5: Commit** `K7: Waypoint.app, a Swift window over the UI`.

### Task 4: Hammerspoon: the small popup, opening the app, the app's window actions

**Files:**
- Create: `hammerspoon/waypoint/app.lua`
- Modify: `hammerspoon/waypoint/shell.lua`, `hammerspoon/init.lua`, `hammerspoon/waypoint/windows.lua`, `backend/waypoint/workspaces.py`
- Test: `backend/tests/test_workspaces.py` (File front window skips Waypoint.app)

**Interfaces:**
- Produces: `waypoint.app.link(page, id) -> string`, `waypoint.app.open(page, id) -> boolean`, `waypoint.app.start()`; shell message `{type = "open_app", page, id}`.

- [ ] **Step 1: Write the failing backend test**: with a Waypoint.app window (`app` "Waypoint", bundle `com.timhsu.waypoint.app`) focused last, File front window here files the window focused before it.
- [ ] **Step 2: Run it, watch it fail**: `cd backend && uv run pytest -q tests/test_workspaces.py -k waypoint_app`. Expected: FAIL (it files the app's window).
- [ ] **Step 3: Implement**
  - `workspaces.py`: `WAYPOINT_APPS = ("Hammerspoon", "Waypoint")`, `WAYPOINT_BUNDLES` adds `com.timhsu.waypoint.app`.
  - `windows.lua`: the scan and window events skip Waypoint.app (bundle `com.timhsu.waypoint.app`, app name Waypoint): the Open Waypoint row stands for it.
  - `app.lua`: `link` builds `waypoint://open` plus `page` (from the fixed list) and `id` (the id pattern), query-encoded; `open` calls `hs.urlevent.openURLWithBundle(link, "com.timhsu.waypoint.app")` and shows "Waypoint.app isn't installed: make install-app" if that fails. `start` listens with `hs.distributednotifications` for `com.timhsu.waypoint.shell`, decodes the object, then fetches `/api/windows` (async) and acts only when a row matches: focus (a row with that wid), store and close (that wid, not locked), reopen (a row with that bundle id and pointer and no wid), sweep (no row). Refusals log only the action name.
  - `shell.lua`: loads `M.url .. "?shell=switcher"`; `frameOn` is 760 x 480 centered; `open_app` hides without restoring focus, then `waypoint.app.open(body.page, body.id)`; header comments updated.
  - `init.lua`: requires and starts `waypoint.app`.
- [ ] **Step 4: Run and pass**: `make test`, `make lint`. Reload Hammerspoon (`hs -c 'hs.timer.doAfter(0.2, hs.reload)'`) and check from the console log that it loaded without errors (counts only).
- [ ] **Step 5: Commit** `K7: the hotkey shows only the switcher; it opens Waypoint.app` (backend constant with it, since it's the same change), then `N3: leave Waypoint.app out of the window list` if the skip stands alone.

### Task 5: Docs and the live check

**Files:** `AGENTS.md`, `docs/decisions.md`, `docs/packaging.md`, `docs/features.md`, `docs/dev-plan.md`, `docs/hardening.md`, `docs/friction.md`

- [ ] **Step 1**: AGENTS.md: `make app`, `make app-test`, `make install-app`; the popup is the switcher; Waypoint.app opens on a page with `open 'waypoint://open?page=today'`; the dev URL default. decisions.md: M11 changes (Swift not Tauri; ad-hoc signing until Z11; distributed notification with the row check, and its accepted risk next to hs.ipc; the window skip; the morning digest moves to the app). packaging.md stage 2a in Swift. hardening.md: the new channel in the accepted risks. features.md K7 note.
- [ ] **Step 2**: With the user's OK and a hands-off window: `make install-app`; open the app from the popup (Open Waypoint, Cmd-O, Enter on Today and on a page command), close it with Cmd-W and reopen from the popup, minimize and reopen, Cmd-Q and check the hotkey and backend still answer, restart the app and check the size was kept; jump to a test window from the app's palette (the relay); O9 `waypoint.perf.show` inside the budget (under 100 ms). Counts only, test windows only.
- [ ] **Step 3**: Record the numbers in decisions.md; commit `docs: M11 commands, decisions and live check`.
