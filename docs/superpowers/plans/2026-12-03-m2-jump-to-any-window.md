# M2 Jump to Any Window Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ctrl-Option-Space on any Space (full-screen apps included) shows Waypoint there; typing filters every window on the Mac; Enter focuses the chosen window (macOS moves to its Space) and Waypoint hides.

**Architecture:** Hammerspoon owns the live `hs.window` objects. It scans the visible Space on window events and Space changes, sweeps every Space once per Hammerspoon launch, and pushes each result to the backend (`PUT /api/windows`), which mirrors the inventory in SQLite. The React switcher loads windows from the backend through a provider interface (P1) and searches them in memory. Enter goes straight from the page to Hammerspoon through the webview's `waypoint` message handler, which hides the HUD and focuses the window.

**Tech Stack:** Hammerspoon Lua (hs.window, hs.window.filter, hs.spaces, hs.application.watcher, hs.http, hs.hotkey), FastAPI + SQLite, React + TypeScript + vitest.

**Spec:** docs/dev-plan.md (Milestones, M2 row), docs/plan-windows-switcher.md (interaction model, window tracking), docs/features.md (N3, N9, N10, P1, K7, O9), docs/raycast-notes.md (provider interface), docs/spikes.md (S1, S2), docs/decisions.md 2026-12-03.

**Changes from the spec, for review:**
- Enter does not go through the backend to a Hammerspoon HTTP helper (spec: "the backend asks the window helper"). The UI now runs inside Hammerspoon's webview (S2), so the page posts `{type: "focus"}` to Hammerspoon directly. M2 opens no port 8788. That leaves no local port a web page could use to drive window actions, and it saves two HTTP hops.
- Scans are full re-reads of the visible Space, pushed whole (debounced), not per-event diffs. A missed event is corrected by the next push.
- A closed window's row is deleted. Modes (On bar, Stored, Closed with a pointer) and node links arrive with N5 and N4, which turn deletion into a mode change.

## Global Constraints

- Hotkey: Ctrl-Option-Space (`{"ctrl", "alt"}, "space"`). macOS also binds it to "Select next source in Input menu" (enabled on this Mac, U.S. + Pinyin). A test showed Hammerspoon gets the key and the input source does not change. Hotkey choice is asked with this plan.
- Budgets (O9): hotkey to visible under 100 ms; search under 20 ms; switch under 300 ms plus the macOS Space animation.
- No polling for window state (N10). Pushes happen on events. The only timer is delivery retry (every 5 s) while the backend is unreachable.
- The full sweep (visits every Space, about 1 s per Space) runs only when Hammerspoon starts as a new process (`hs.processInfo.processID` differs from the stored `waypoint.sweptPid`) and on the "Sweep all Spaces" command. It never runs on a config reload.
- Esc: clears the query, then hides. Footer always says what Enter and Esc do right now (`↵ Focus`, `↵ Run`, `Esc Clear`, `Esc Hide`).
- A window with an empty title shows its app name as the title. Hammerspoon's own windows (bundle id `org.hammerspoon.Hammerspoon`) never appear.
- Keys typed while an input method is composing (Pinyin candidates open) belong to the input method: Enter and Esc then do nothing in Waypoint.
- Backend stays on 127.0.0.1:8787 with M1's Host and Origin guards. No new listening ports.
- One commit per feature ID: N3, N10, P1, N9, K7. No model calls in M2.

## Review Focus

1. Typing Pinyin in the search box: Enter commits the candidate into the box, Esc cancels the composition, and Waypoint neither jumps nor hides. Pinned in Task 4 (`isComposing` guard test) and Task 5 Step 4 (live check with the Pinyin source).
2. An app that hangs (beachball) during a scan: the hotkey still opens Waypoint at once. Hammerspoon's Accessibility timeout is cut to 0.5 s. Pinned in Task 2 Step 6 (SIGSTOP Calculator, time a scan).
3. A window in the list closed while I was on another Space (stale row): Enter lands on its Space without an error, and the row disappears after that Space's rescan. Pinned in Task 2 Step 5 (focus fallback) and Task 1 (`test_sync_scoped_to_spaces_removes_missing_windows`).
4. Clicking outside the HUD: Waypoint hides and leaves focus where I clicked. Pinned in Task 5 Step 3.
5. Hammerspoon config reload: windows on other Spaces stay listed (no sweep on reload, and a visible-Space push never removes other Spaces' rows). Pinned in Task 1 (`test_sync_scoped_to_spaces_keeps_other_spaces`) and Task 2 Step 4.

---

### Task 1: N3 window inventory in the backend

**Files:**
- Create: `backend/waypoint/deps.py` (move `get_conn` and `Conn` out of `app.py`), `backend/waypoint/windows.py`, `backend/tests/test_windows.py`
- Modify: `backend/waypoint/db.py` (migration 2), `backend/waypoint/app.py` (import `Conn` from deps, include `windows.router`)

**Interfaces:**
- Consumes: `connect`, `migrate`, `MIGRATIONS` (M1); the `conn` and `settings` fixtures; M1's `client` fixture pattern.
- Produces:
  - Migration 2 (exact):

```sql
CREATE TABLE windows (
  id INTEGER PRIMARY KEY,
  wid INTEGER NOT NULL UNIQUE,
  app TEXT NOT NULL,
  bundle_id TEXT,
  pid INTEGER,
  title TEXT NOT NULL DEFAULT '',
  space INTEGER NOT NULL,
  space_index INTEGER,
  fullscreen INTEGER NOT NULL DEFAULT 0,
  focused_ms INTEGER,
  seen_ms INTEGER NOT NULL
);
CREATE INDEX windows_space ON windows(space);
CREATE INDEX windows_focus ON windows(focused_ms);
```

  - `class WindowIn(BaseModel)`: `wid: int` (> 0), `app: str` (clipped to 200 chars), `bundle_id: str | None = None`, `pid: int | None = None`, `title: str = ""` (clipped to 500 chars), `space: int`, `space_index: int | None = None`, `fullscreen: bool = False`, `focused_ms: int | None = None`. Clipping happens in a `mode="before"` validator, so a long title never fails the whole push.
  - `class WindowsIn(BaseModel)`: `windows: list[WindowIn]`, `spaces: list[int] | None = None`. Both list fields accept an empty JSON object `{}` as `[]`, because Lua encodes an empty table that way.
  - `sync_windows(conn, windows: list[WindowIn], spaces: list[int] | None, now_ms: int) -> tuple[int, int]` returns `(upserted, removed)`. It upserts every window by `wid`; `focused_ms` keeps the stored value when the new one is null. When `spaces` is a list, it deletes rows whose `space` is in that list and whose `wid` is not in `windows`. When `spaces` is None (a full sweep), it deletes every row whose `wid` is not in `windows`. Runs in one transaction.
  - `remove_app(conn, pid: int) -> int`: deletes the app's windows on every Space.
  - `list_open(conn) -> list[dict]`: rows as `{wid, app, bundle_id, title, space, space_index, fullscreen (bool), focused_ms}`, ordered `focused_ms IS NULL, focused_ms DESC, app, title`.
  - `router = APIRouter(prefix="/api/windows")`:
    - `GET ""` → `list_open`.
    - `PUT ""` with `WindowsIn` → `{"upserted": n, "removed": m}`.
    - `POST "/quit"` with `{"pid": int}` → `{"removed": n}`.

- [ ] **Step 1: Write the failing tests** in `backend/tests/test_windows.py`, after moving the `client` fixture from `test_app.py` to `conftest.py` so both files share it. A helper `w(wid, space, **kw)` builds a `WindowIn` with `app="App"`.

```python
def test_sync_scoped_to_spaces_keeps_other_spaces(conn):
    sync_windows(conn, [w(1, space=10), w(2, space=20)], None, now_ms=1)
    sync_windows(conn, [w(1, space=10)], [10], now_ms=2)          # a rescan of Space 10 only
    assert {r["wid"] for r in list_open(conn)} == {1, 2}

def test_sync_scoped_to_spaces_removes_missing_windows(conn):
    sync_windows(conn, [w(1, space=10), w(3, space=10)], [10], now_ms=1)
    assert sync_windows(conn, [w(1, space=10)], [10], now_ms=2) == (1, 1)
    assert [r["wid"] for r in list_open(conn)] == [1]

def test_full_sweep_replaces_everything(conn):
    sync_windows(conn, [w(1, space=10), w(2, space=20)], None, now_ms=1)
    sync_windows(conn, [w(5, space=30)], None, now_ms=2)
    assert [r["wid"] for r in list_open(conn)] == [5]

def test_window_moved_to_another_space_survives_old_space_rescan(conn):
    sync_windows(conn, [w(1, space=10)], [10], now_ms=1)
    sync_windows(conn, [w(1, space=20)], [20], now_ms=2)           # seen on Space 20 now
    sync_windows(conn, [], [10], now_ms=3)                         # Space 10 is empty
    assert [(r["wid"], r["space"]) for r in list_open(conn)] == [(1, 20)]

def test_remove_app_drops_its_windows_on_every_space(conn):
    sync_windows(conn, [w(1, space=10, pid=7), w(2, space=20, pid=7), w(3, space=10, pid=8)], None, now_ms=1)
    assert remove_app(conn, 7) == 2
    assert [r["wid"] for r in list_open(conn)] == [3]

def test_list_open_orders_by_recent_focus_unknown_last(conn):
    sync_windows(conn, [w(1, space=10, focused_ms=100), w(2, space=10), w(3, space=10, focused_ms=300)], None, now_ms=1)
    assert [r["wid"] for r in list_open(conn)] == [3, 1, 2]

def test_focus_time_is_kept_when_a_push_omits_it(conn):
    sync_windows(conn, [w(1, space=10, focused_ms=100)], [10], now_ms=1)
    sync_windows(conn, [w(1, space=10, title="renamed")], [10], now_ms=2)
    row = list_open(conn)[0]
    assert (row["title"], row["focused_ms"]) == ("renamed", 100)

def test_long_title_is_clipped_not_refused():
    assert len(WindowIn(wid=1, app="A", title="x" * 5000, space=1).title) == 500

def test_put_then_get_windows(client):
    body = {"windows": [{"wid": 9, "app": "Code", "title": "waypoint", "space": 4, "space_index": 2, "fullscreen": True}],
            "spaces": [4]}
    assert client.put("/api/windows", json=body).json() == {"upserted": 1, "removed": 0}
    assert client.get("/api/windows").json() == [{"wid": 9, "app": "Code", "bundle_id": None, "title": "waypoint",
                                                  "space": 4, "space_index": 2, "fullscreen": True, "focused_ms": None}]

def test_empty_object_means_no_windows(client):
    client.put("/api/windows", json={"windows": [{"wid": 9, "app": "Code", "space": 4}], "spaces": [4]})
    assert client.put("/api/windows", json={"windows": {}, "spaces": [4]}).json() == {"upserted": 0, "removed": 1}

def test_quit_endpoint_removes_the_apps_windows(client):
    client.put("/api/windows", json={"windows": [{"wid": 9, "app": "Calculator", "pid": 77, "space": 4}]})
    assert client.post("/api/windows/quit", json={"pid": 77}).json() == {"removed": 1}
```

- [ ] **Step 2: Run** `cd backend && uv run pytest tests/test_windows.py`. Expected: FAIL (import errors).
- [ ] **Step 3: Implement** migration 2, `deps.py`, `windows.py` and the router per the Interfaces block.
- [ ] **Step 4: Run** `uv run pytest && uv run ruff check .`. Expected: all pass (M1's 31 plus the new tests), no lint errors.
- [ ] **Step 5: Commit** `N3: window inventory store and API`.

### Task 2: N10 window events from Hammerspoon

**Files:**
- Create: `hammerspoon/waypoint/backend.lua`, `hammerspoon/waypoint/windows.lua`
- Modify: `hammerspoon/init.lua` (require and start them, before the shell)

**Interfaces:**
- Consumes: `PUT /api/windows`, `POST /api/windows/quit` (Task 1).
- Produces (Lua, globals `waypoint.backend` and `waypoint.windows`):
  - `backend.send(method, path, body)`: async JSON request to `http://127.0.0.1:8787` with `hs.http.doAsyncRequest`. On a connection failure or a 5xx, the body is kept in `backend.pending[method .. " " .. path]` (a newer body for the same key replaces it), and one 5 s timer re-sends everything pending. A 2xx clears that key. A 4xx is logged and dropped. `backend.pendingCount() -> int`.
  - `windows.start()`:
    - sets `hs.window.timeout(0.5)` when that function exists;
    - subscribes an `hs.window.filter.new()` to `windowCreated`, `windowDestroyed`, `windowFocused`, `windowTitleChanged`, `windowMinimized` and `windowUnminimized`, each scheduling `push()` after 150 ms (debounced). `windowFocused` also records `focusedMs[wid]`;
    - starts an `hs.spaces.watcher` (push after 300 ms) and an `hs.application.watcher` (on `terminated`: drop that pid's cached objects, then `backend.send("POST", "/api/windows/quit", {pid = pid})`);
    - pushes once;
    - calls `sweep()` when `hs.processInfo.processID ~= hs.settings.get("waypoint.sweptPid")`.
  - `windows.scan() -> spaces, list`:
    - `spaces` = values of `hs.spaces.activeSpaces()` (visible Space per screen).
    - `list` = every `isStandard()` window with an id, from `hs.application.runningApplications()` with `kind() == 1`, excluding Hammerspoon.
    - Each item is `{wid, app, bundle_id, pid, title (≤ 300 chars), space, space_index, fullscreen, focused_ms}`. `space` = first of `hs.spaces.windowSpaces(win)` that is visible, else the screen's visible Space. `space_index` = 1-based position of `space` in `hs.spaces.spacesForScreen(hs.spaces.spaceDisplay(space))`. `fullscreen` = `hs.spaces.spaceType(space) == "fullscreen"`.
    - Caches each `hs.window` in `windows.objects[wid]`.
  - `windows.push()`: `scan()`, then `backend.send("PUT", "/api/windows", {windows = list, spaces = spaces})`.
  - `windows.sweep(done)`: for every Space on every screen, `hs.spaces.gotoSpace(id)`, wait 0.6 s, `scan()` and collect. The waits are an `hs.timer.doAfter` chain, so the main thread is never blocked. Then:
    - return to the starting Space and refocus the window that was focused at the start;
    - `backend.send("PUT", "/api/windows", {windows = all})` (no `spaces` key: full replace);
    - store `waypoint.sweptPid`;
    - call `done(count)` when `done` is given.
    A second `sweep()` while one runs is ignored.
  - `windows.focus(wid, space) -> ms`:
    - With a cached object: unminimize if minimized, unhide its app if hidden, `win:focus()` inside `pcall`.
    - Without a cached object, or when the call fails: `hs.spaces.gotoSpace(space)`; after 0.7 s, `push()` and focus `wid` if the new scan found it.
    - Returns the elapsed ms of the synchronous part and logs it.

- [ ] **Step 1: Implement** both files and the init.lua lines per the Interfaces block. Lua has no test harness here; Steps 2-6 check it on the Mac, with the backend running (`make run`). Reload with `hs -c 'hs.timer.doAfter(0.2, hs.reload)'`.
- [ ] **Step 2: Visible Space.** After a reload, `curl -s 127.0.0.1:8787/api/windows`. Expected: the windows of the current Space with app, title, space, space_index; no Hammerspoon window.
- [ ] **Step 3: Events.**
  - `open -a Calculator`. Within 0.5 s its window is in `/api/windows`.
  - `osascript -e 'quit app "Calculator"'`. It is gone within 0.5 s.
  - `open /tmp` (a Finder window), then close it with `hs -c` (`hs.window.find("tmp"):close()`). It appears, then disappears.
- [ ] **Step 4: Sweep and reload safety.**
  - `hs -c 'waypoint.windows.sweep(function(n) print("swept", n) end)'` flips through every Space (about 6 s) and returns to the starting Space with its window focused. Expected: `/api/windows` now lists windows on several Space ids, more than Step 2 found.
  - Then reload Hammerspoon. Expected: no sweep (same process id), and the other Spaces' windows are still listed.
- [ ] **Step 5: Focus.**
  - `hs -c 'return waypoint.windows.focus(<wid of a window on another Space>, <its space>)'`. Expected: under 300 ms returned, then that window is focused (`hs.window.focusedWindow():id()`) on its Space.
  - Repeat after a reload, when the object is not cached. Expected: the gotoSpace fallback lands on the Space and focuses the window.
  - Then focus a wid that no longer exists, on a real Space. Expected: lands on that Space, no Lua error, and the row is gone from `/api/windows` after the rescan.
- [ ] **Step 6: Hung app.**
  - `open -a Calculator`, then `kill -STOP $(pgrep -x Calculator)`.
  - Time `hs -c 'local t=hs.timer.absoluteTime(); waypoint.windows.scan(); return (hs.timer.absoluteTime()-t)/1e6'`. Expected: under about 1,000 ms (not the default 6 s).
  - Then `kill -CONT` and quit Calculator.
- [ ] **Step 7: Commit** `N10: push window changes from Hammerspoon`.

### Task 3: P1 provider interface and fuzzy search

**Files:**
- Create: `frontend/src/search/fuzzy.ts`, `frontend/src/search/fuzzy.test.ts`, `frontend/src/providers/types.ts`, `frontend/src/providers/registry.ts`, `frontend/src/providers/registry.test.ts`

**Interfaces:**
- Produces:
  - `score(query: string, text: string): number`. Case-insensitive. An empty or blank query returns 1. Otherwise split the query on whitespace; every token must match (AND), or the result is 0. Each token scores:
    - 3 if a word of `text` starts with it (a word starts at the beginning or after a non-alphanumeric character);
    - else 2 if `text` contains it;
    - else 1 if its characters appear in order;
    - else the whole score is 0.
    The result is the sum.
  - `type Item = { key: string; kind: 'window' | 'command'; title: string; sub?: string; tag?: string; hint?: string }`.
  - `type Action = { id: string; label: string; run: () => void }`.
  - `interface Provider { readonly id: string; readonly label: string; refresh(): Promise<void>; search(query: string): Item[]; actions(item: Item): Action[] }`. `search` is synchronous over data already in memory and returns items best first. `actions(item)[0]` is what Enter does.
  - `type Group = { provider: Provider; items: Item[] }`; `searchAll(providers: Provider[], query: string): Group[]`. Groups come in provider order, and a group with no items is left out.
  - `refreshAll(providers: Provider[], timeoutMs: number): Promise<Record<string, 'ok' | 'error' | 'timeout'>>`. It resolves when each provider has refreshed, failed or passed `timeoutMs`. A failed or slow provider keeps its previous data.

- [ ] **Step 1: Write the failing tests:**

```ts
// fuzzy.test.ts
test('word prefix beats substring beats in-order letters', () => {
  expect(score('code', 'Visual Studio Code')).toBe(3)
  expect(score('udio', 'Visual Studio Code')).toBe(2)
  expect(score('vsc', 'Visual Studio Code')).toBe(1)
  expect(score('xyz', 'Visual Studio Code')).toBe(0)
})
test('every token must match', () => {
  expect(score('chr way', 'Google Chrome — Waypoint docs')).toBe(6)
  expect(score('chr zzz', 'Google Chrome — Waypoint docs')).toBe(0)
})
test('case and blank query', () => {
  expect(score('CODE', 'visual studio code')).toBe(3)
  expect(score('  ', 'anything')).toBe(1)
})
// registry.test.ts: fake providers built from literal item lists
test('groups follow provider order and empty groups are dropped', ...)  // windows(2 hits), commands(0 hits) → one group, 'windows'
test('a provider that never answers times out without blocking the rest', async () => {
  const t0 = performance.now()
  const result = await refreshAll([fast, never], 50)
  expect(result).toEqual({ fast: 'ok', never: 'timeout' })
  expect(performance.now() - t0).toBeLessThan(150)
})
test('a provider that throws is reported and keeps its old items', ...)
test('search over 2,000 windows stays under 20 ms', () => {
  // 2,000 items titled like 'Google Chrome — Issue 1234 · waypoint' / 'Visual Studio Code — app.py'
  // median of 20 runs of searchAll([provider], 'chr iss') < 20
})
```

- [ ] **Step 2: Run** `cd frontend && npm test`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** `fuzzy.ts`, `types.ts`, `registry.ts` per the Interfaces block.
- [ ] **Step 4: Run** `npm test && npm run build`. Expected: all pass, build ok.
- [ ] **Step 5: Commit** `P1: provider interface and fuzzy search`.

### Task 4: N9 switcher over windows

**Files:**
- Create: `frontend/src/providers/windows.ts`, `frontend/src/providers/windows.test.ts`, `frontend/src/providers/commands.ts`, `frontend/src/switcher.ts`, `frontend/src/switcher.test.ts`, `frontend/src/Switcher.tsx`
- Modify: `frontend/src/api.ts` (`WindowRow`, `getWindows`), `frontend/src/shell.ts` (message union), `frontend/src/App.tsx`, `frontend/src/App.css`

**Interfaces:**
- Consumes: `GET /api/windows` (Task 1); `Provider`, `searchAll`, `refreshAll`, `score` (Task 3).
- Produces:
  - `type WindowRow = { wid: number; app: string; bundle_id: string | null; title: string; space: number; space_index: number | null; fullscreen: boolean; focused_ms: number | null }`; `getWindows(): Promise<WindowRow[]>`.
  - `ShellMessage` gains `{ type: 'focus'; wid: number; space: number }` and `{ type: 'sweep' }`.
  - `windowsProvider(deps: { fetchWindows: () => Promise<WindowRow[]>; post: (m: ShellMessage) => void }): Provider` (id `windows`, label `WINDOWS`).
    - Item: key `win:<wid>`, kind `window`, title = window title or the app name when the title is empty, sub = app name (only when the title is not empty), tag `FULL` on full-screen Spaces, hint `S<space_index>`.
    - `search('')` returns rows in backend order (most recent first). Otherwise it ranks by `score(query, title + ' ' + app)`, ties broken by `focused_ms` (newest first, unknown last).
    - Its only action is `{id: 'focus', label: 'Focus'}`, which posts `{type: 'focus', wid, space}`.
  - `commandsProvider(deps: { post }): Provider` (id `commands`, label `COMMANDS`): one item, `Sweep all Spaces` (sub `find windows on every Space; flips through them`), action `{id: 'run', label: 'Run'}` posting `{type: 'sweep'}`.
  - `switcher.ts` (pure):
    - `initialSelection(query: string, count: number): number`: 1 when the query is empty and count ≥ 2 (row 0 is the window I came from, as in Cmd-Tab), else 0.
    - `moveSelection(selected: number, delta: 1 | -1, count: number): number` clamps to `[0, count - 1]`.
    - `escape(query: string): { query: string; hide: boolean }`.
    - `isComposing(e: { isComposing?: boolean; keyCode?: number }): boolean` is true when `isComposing` or `keyCode === 229`.
  - `Switcher.tsx` renders the canvas switcher rows (`.row`, `.row.on`, `.code` with `WIN` or `CMD`, `.tag`, mono hint), with group headers, the selected row kept in view, and click to run.
  - App wiring:
    - On load and on each `waypointShown`: `refreshAll(providers, 300)`, then recompute results; reset the selection with `initialSelection`.
    - Typing recomputes with `searchAll` and times it with `performance.now()`.
    - Keys (skipped while composing):
      - Up and Down move the selection.
      - Enter runs `actions(item)[0]`, then clears the query.
      - Esc: when the query is not empty, it clears it; when the query is empty, it posts `hide`.
    - Footer status shows `<n> MATCHES · <ms> MS` (or `BACKEND DOWN`). The key hints read `↵ <first action label>` and `Esc Clear` or `Esc Hide`.
    - M1's body readout goes away; its health check feeds the footer status.

- [ ] **Step 1: Write the failing tests:**

```ts
// windows.test.ts — rows as literals; post is a recording function
const rows = [
  { wid: 1, app: 'Code', bundle_id: null, title: 'waypoint — app.py', space: 4, space_index: 2, fullscreen: true, focused_ms: 300 },
  { wid: 2, app: 'Google Chrome', bundle_id: null, title: 'Waypoint docs', space: 3, space_index: 1, fullscreen: false, focused_ms: 200 },
  { wid: 3, app: 'Finder', bundle_id: null, title: '', space: 3, space_index: 1, fullscreen: false, focused_ms: null },
]
test('empty query keeps most-recent-first order', ...)          // ['win:1', 'win:2', 'win:3']
test('ranking: word-prefix match first, then recency', ...)      // search('way') → ['win:1', 'win:2'] (both 3; 300 > 200)
test('untitled window shows the app name', ...)                 // item win:3 → title 'Finder', sub undefined
test('full-screen tag and Space hint', ...)                      // win:1 → tag 'FULL', hint 'S2'
test('Enter posts focus with wid and space', ...)                // actions(win:2)[0].run() → post({type:'focus', wid:2, space:3}); label 'Focus'
// switcher.test.ts
test('empty query starts on the second row', () => {
  expect(initialSelection('', 5)).toBe(1); expect(initialSelection('', 1)).toBe(0); expect(initialSelection('co', 5)).toBe(0)
})
test('selection clamps at both ends', () => { expect(moveSelection(0, -1, 3)).toBe(0); expect(moveSelection(2, 1, 3)).toBe(2) })
test('Esc clears the query first, then hides', () => {
  expect(escape('chr')).toEqual({ query: '', hide: false }); expect(escape('')).toEqual({ query: '', hide: true })
})
test('keys during IME composition are ignored', () => {
  expect(isComposing({ isComposing: true })).toBe(true); expect(isComposing({ keyCode: 229 })).toBe(true)
  expect(isComposing({ isComposing: false, keyCode: 13 })).toBe(false)
})
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** per the Interfaces block. Keyboard handling lives in one `keydown` handler on the window, guarded by `isComposing`.
- [ ] **Step 4: Run** `npm test && npm run build && npm run lint`. Expected: all pass.
- [ ] **Step 5: Live look:** with the backend and Hammerspoon running, `hs -c 'waypoint.shell.reload(); waypoint.shell.show()'` and take a screenshot. Expected: WINDOWS group listing real windows (title, app, FULL, S-hint), COMMANDS group, footer `<n> MATCHES · <ms> MS`, selection on row 2. Screenshots in Tokyo and Scarlet.
- [ ] **Step 6: Commit** `N9: switcher over windows`.

### Task 5: K7 phase 1 hotkey, jump and hide

**Files:**
- Modify: `hammerspoon/waypoint/shell.lua`, `hammerspoon/init.lua`

**Interfaces:**
- Consumes: `windows.focus`, `windows.sweep` (Task 2); messages `focus` and `sweep` (Task 4).
- Produces:
  - `shell.hide(opts)`: re-activates the previous app unless `opts.restore == false`.
  - Messages: `focus` → `shell.hide{restore = false}`, then `waypoint.windows.focus(body.wid, body.space)`; `sweep` → `shell.hide{restore = false}`, then `waypoint.windows.sweep()`.
  - `wv:windowCallback`: on `focusChange` to false while visible → `shell.hide{restore = false}` (click-away).
  - `init.lua`: `waypoint.hotkey = hs.hotkey.bind({"ctrl", "alt"}, "space", ...)`, which toggles the shell and stores `shell.lastToggleMs` (callback start to `show()` return).

- [ ] **Step 1: Implement** per the Interfaces block, then reload Hammerspoon.
- [ ] **Step 2: Hotkey on two kinds of Space.** On the desktop Space and on a full-screen Space: `hs -c 'hs.timer.doAfter(0.1, function() hs.eventtap.keyStroke({"ctrl","alt"}, "space") end)'`, then read `waypoint.shell.visible()`, `hs.spaces.focusedSpace()` and `waypoint.shell.lastToggleMs`. Expected: visible, same Space as before, under 100 ms.
- [ ] **Step 3: Jump.**
  - Type part of a window title on another Space with `hs.eventtap.keyStrokes`.
  - Read the footer status through `evaluateJavaScript`. Expected: `<n> MATCHES` with ms under 20.
  - Press Enter. Expected: the HUD is hidden, and `hs.window.focusedWindow():id()` is that window's wid on its Space.
  - Click-away check: show, then `hs.window.focus` some other window. Expected: hidden, and focus stays on that window.
- [ ] **Step 4: Pinyin.**
  - Switch the input source with `hs.keycodes.currentSourceID("com.apple.inputmethod.SCIM.ITABC")`, show, type `ni`, press Enter. Expected: the box holds the committed text, Waypoint is still visible, and no window was focused.
  - Press Esc twice. Expected: the query clears, then the HUD hides.
  - Restore `com.apple.keylayout.US`.
- [ ] **Step 5: Commit** `K7: hotkey opens Waypoint on any Space and jumps to windows`.

### Task 6: M2 check and docs

**Files:**
- Modify: `AGENTS.md` (Commands: hotkey, `waypoint.windows.sweep()`), `docs/decisions.md` (the two changes from the spec, the sweep rule, the hotkey and input-source finding), `docs/friction.md`

- [ ] **Step 1: Done-when:**
  - `make test` passes.
  - The hotkey shows Waypoint on the desktop Space and on a full-screen Space in under 100 ms.
  - Searching takes under 20 ms (footer and vitest budget).
  - Enter focuses the chosen window on its Space and Waypoint hides.
  - Record the measured numbers in the ledger.
- [ ] **Step 2: Commit** `docs: M2 commands and decisions`. Fast-forward `main` after the final review.
