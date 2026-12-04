# M3: Categories and Window Modes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** File every window into a category I made, Store, Close, Lock and Move windows from a Cmd-K action panel, and drill into a category with Enter and back out with Esc. Filing survives a restart.

**Architecture:** The `windows` table stops being a pure mirror. It keeps a row's category, lock and reopen pointer when the window closes, so a filed window becomes a Closed entry instead of vanishing. When a matching window comes back, the entry revives. Mode is derived: no window id means Closed; minimized or app hidden means Stored; else On bar. The page sends Store, Close and Reopen to Hammerspoon directly, as M2 does for focus. Hammerspoon tells the page when the inventory changes. The switcher gains a view stack (root, category, Move picker, name prompt, delete confirm) and an action panel.

**Tech Stack:** FastAPI + SQLite (migration 3), Hammerspoon Lua (hs.window, hs.axuielement, hs.urlevent), React 19 + TypeScript, vitest, pytest.

**Spec:**
- docs/dev-plan.md (M3 row)
- docs/features.md (N1, N4, N5, P2, P3)
- docs/plan-windows-switcher.md (interaction model)
- docs/design.md ("Plain words in the interface", "Editing the city and filing windows")
- docs/stack.md (data model)
- Board D, proposed-designs/canvas/Switcher.dc.html, as of the 2026-12-03 plain-words pass: codes, action lists, keys
- docs/decisions.md (2026-12-03)

**Changes from the spec, for review:**
- **Editing categories.** N1's grid positions and moving categories, and N4's tray and drag-to-file, come with the map. Map interactions are scheduled for next week. M3 adds, renames and deletes categories from the switcher, and files windows with Cmd-K → Move to category. There are no x/y columns yet.
- **Close never quits the app** (spec: "quit or closed ... memory freed"). Accessibility can't see an app's windows on other Spaces, so "this was its last window" can't be known safely, and quitting Chrome would close windows I can't see.
- **Store minimizes the window and never hides the app.** One app's windows can sit in different categories. Hidden apps still count as Stored.
- **Category actions.** Store all and Close all (on board D) are N6, and Copy link waits for results that have URLs (M4, M5). Aliases (`rt`) are P7. None are in M3.
- **Restart check.** "Survives a restart" is checked here by restarting Waypoint and by quitting and reopening a filed app. The full Mac restart is checked in M7, which already needs one restart.
- **Starting selection.** Board D lists CATEGORIES first. With a blank query, the selection starts on the second window row, so M2's "hotkey, Enter = the window I was in before" still works.
- **Window tags.** Window rows show the board's mode tags (`BAR`, `STORED`, `CLOSED`, plus ` · LOCK`) in place of M2's `FULL`. The Space hint stays.
- **Pointers.** Hammerspoon reads each window's AXDocument. Chrome gives the front tab's URL; native document apps give `file://` URLs. Electron apps (VS Code, Claude, Discord, Notion) give an empty string, checked on this Mac. For VS Code, the title segment that names a folder in `~/Programming` becomes the pointer. Every other window reopens by launching its app.

## Global Constraints

- **Words on screen.** Category, never node or district; Unsorted, never Parking lot. Codes `WIN`, `CMD`, `CATEGORY`, `UNSORTED`, `NEW`. Groups in this order: `CATEGORIES`, `WINDOWS`, `COMMANDS`.
- **Window rows.** Title `<App> · <window title>` (the app alone when the window has no title). Sub is the category name, or `Unsorted`. Tag is `BAR`, `STORED` or `CLOSED`, plus ` · LOCK` when locked.
- **Window actions:** Focus `↵` (Reopen `↵` when Closed), Store `S`, Close `C`, Lock `L` (Unlock `L` when locked), Move to category `M`, Forget `F` (Closed only).
- **Category actions:** Open `↵` (drill in), Rename `R`, Delete `D`. Unsorted has Open only.
- **Footer:** `↑↓ Move · ↵ <label> · ⌘K Actions · Esc <Close actions | Back | Clear | Hide>`.
- **Placeholders:** root `Search categories, windows, commands…`; inside a category `Filter this category…`.
- **Panel and status text:** the action panel header is `ACTIONS · <title>`. Status messages read `<Action>: <title>`, `Inside <Category> · Esc to go back`, and `Locked: press L to unlock`. A status message takes the footer's `N MATCHES · x MS` slot for 4 s.
- **Locks.** A locked window refuses Store and Close. The panel shows them disabled, and pressing S or C shows the lock message and does nothing. The page enforces locks: only the page sends Store and Close, and Hammerspoon does not check.
- **Keeping closed windows.** A window that closes by any means stays as Closed, with its last pointer, if it is filed or locked. An unfiled, unlocked window that closes is forgotten (M2 behavior).
- **Revival** happens only for a window id seen for the first time. The match is the same bundle id plus the same pointer, else the same non-empty title that isn't just the app name. The most recently closed row wins. A window id that comes back under another bundle id never inherits the old row's category.
- **Pointer schemes:** only `file`, `http` and `https` are stored or opened.
- **No model calls** (zero tokens) and no polling; Hammerspoon pushes, the page refreshes on a push.
- **O9 budgets hold:** show under 100 ms, search under 20 ms, and a scan of the visible Space under 100 ms with the new attributes.
- **Live checks use test windows only.** TextEdit files in the scratchpad stand in for real windows; never store or close my own windows, especially VS Code, which runs the agent.
- **Hands-off windows.** A check that shows the HUD, synthesizes keys, switches Spaces or goes full screen needs a hands-off window from me first. Batch them into as few windows as possible: Task 3 Steps 3-5, Task 4 Step 5, Task 5 Steps 5-6 and Task 6 Step 1.
- **Commits:** one feature ID per commit, on `prototype`; `main` fast-forwards after the final review.

## Review Focus

1. **Storing a full-screen window** (most of mine are): it leaves full screen, minimizes and its Space goes away, and the HUD stays up. Focus brings it back full screen. Pinned in Task 3, Step 4.
2. **Close on a window with unsaved changes:** the save sheet appears and the window stays open, so its row must stay live, not Closed. Pinned in Task 3, Step 5.
3. **An app quit and reopened, or a Mac restart:** the window comes back with a new id and must return to its category. A window id reused by another app must not inherit a category. Pinned in Task 1 (`test_reopened_window_with_the_same_pointer_returns_to_its_category`, `test_window_id_reused_by_another_app_does_not_inherit_the_category`) and Task 6, Step 1.
4. **Category names** that are blank, duplicate in another case, or a rename onto an existing name are refused with a message. Deleting a category that holds locked and Closed windows moves them all to Unsorted, locks kept. Pinned in Task 2.
5. **Keys while the action panel is open:** letters run actions and never type into the search box, and input methods (Pinyin) stay out of the way. Esc closes only the panel, and Cmd-K with nothing selected does nothing. Pinned in Task 5 (`actions.test.ts`) and Task 5, Step 6.

---

### Task 1: Window modes, locks, filing and Closed entries (N5, N4)

**Files:**
- Modify: `backend/waypoint/db.py` (migration 3), `backend/waypoint/windows.py`, `backend/waypoint/config.py`
- Create: `backend/waypoint/pointers.py`
- Test: `backend/tests/test_windows.py`, `backend/tests/test_pointers.py`, `backend/tests/test_db.py` (create if missing)

**Interfaces:**
- Consumes: M2's `sync_windows`, `remove_app`, router `/api/windows`.
- Produces:
  - Migration 3, exactly:
    ```sql
    CREATE TABLE nodes (id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE COLLATE NOCASE, created_ms INTEGER NOT NULL);
    CREATE TABLE windows3 (
      id INTEGER PRIMARY KEY, wid INTEGER UNIQUE, app TEXT NOT NULL, bundle_id TEXT, pid INTEGER,
      title TEXT NOT NULL DEFAULT '', space INTEGER, space_index INTEGER,
      fullscreen INTEGER NOT NULL DEFAULT 0, minimized INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0,
      pointer TEXT, node_id INTEGER REFERENCES nodes(id) ON DELETE SET NULL, locked INTEGER NOT NULL DEFAULT 0,
      focused_ms INTEGER, seen_ms INTEGER NOT NULL, closed_ms INTEGER);
    INSERT INTO windows3 (id, wid, app, bundle_id, pid, title, space, space_index, fullscreen, focused_ms, seen_ms)
      SELECT id, wid, app, bundle_id, pid, title, space, space_index, fullscreen, focused_ms, seen_ms FROM windows;
    DROP TABLE windows;
    ALTER TABLE windows3 RENAME TO windows;
    CREATE INDEX windows_space ON windows(space);
    CREATE INDEX windows_focus ON windows(focused_ms);
    CREATE INDEX windows_node ON windows(node_id);
    ```
  - `Settings.projects_dir: Path`, defaulting to `$HOME/Programming` and overridden by `WAYPOINT_PROJECTS_DIR`.
  - `pointer_for(bundle_id: str | None, title: str, document: str | None, projects_dir: Path | None) -> str | None` in `pointers.py`.
  - `WindowIn` gains `minimized: bool = False`, `hidden: bool = False` and `document: str | None = None` (clipped to 2000 characters).
  - `sync_windows(conn, windows, spaces, now_ms, live_spaces=None, projects_dir=None) -> tuple[int, int]` returns `(upserted, left)`. `left` counts rows that left the live set, whether closed or forgotten.
  - `remove_app(conn, pid, now_ms=None) -> int`.
  - `list_windows(conn) -> list[dict]` replaces `list_open`. Each row has `id, wid, app, bundle_id, title, space, space_index, fullscreen, mode, locked, node_id, pointer, focused_ms, closed_ms`, where `mode` is `"bar" | "stored" | "closed"` and booleans are bools. Live rows come first, most recently focused first; Closed rows follow, newest first.
  - `PATCH /api/windows/{id}` with body `{node_id?: int | null, locked?: bool}` (only fields sent are changed) returns the row. Unknown id → 404; unknown `node_id` → 422 `no such category`.
  - `DELETE /api/windows/{id}` returns 204 for a Closed row and 409 `open windows can't be forgotten` for a live one.

- [ ] **Step 1: Write the failing tests.** In `test_pointers.py`, use `tmp_path` as `projects_dir`:
  - `test_document_with_a_file_or_web_scheme_is_the_pointer`: `pointer_for("com.apple.TextEdit", "a.txt", "file:///tmp/a.txt", None) == "file:///tmp/a.txt"`, and the same for an `https://` document.
  - `test_other_schemes_and_empty_documents_are_ignored`: `"javascript:alert(1)"`, `"vscode://x"` and `""` each give `None`.
  - `test_vscode_title_names_a_project_folder`: with `(tmp_path / "RealTorch").mkdir()`, `pointer_for("com.microsoft.VSCode", "context.py — RealTorch", "", tmp_path) == (tmp_path / "RealTorch").as_uri()`.
  - `test_vscode_title_without_a_project_folder_has_no_pointer`.

  In `test_windows.py`, use helper `w(wid, space, **kw)` as in M2. File rows with `conn.execute("UPDATE windows SET node_id=? ...")` after inserting a node row.
  - `test_filed_window_that_closes_stays_closed_in_its_category`: after the next sync without it, the row has `mode == "closed"`, `wid is None`, and the same `node_id` and `pointer`.
  - `test_locked_unsorted_window_that_closes_stays_closed`.
  - `test_unfiled_window_that_closes_is_forgotten`.
  - `test_quitting_an_app_closes_its_filed_windows_and_forgets_the_rest`.
  - `test_filed_window_on_a_closed_space_becomes_closed` (the `live_spaces` drop).
  - `test_minimized_or_hidden_window_is_stored`: `minimized=True` → `"stored"`; `hidden=True` → `"stored"`; neither → `"bar"`.
  - `test_reopened_window_with_the_same_pointer_returns_to_its_category`: a Closed row (bundle `com.apple.TextEdit`, pointer `file:///tmp/a.txt`, node N) plus new wid 9 with that document. Expected: one row, `wid == 9`, `mode == "bar"`, `node_id == N`.
  - `test_reopened_window_with_the_same_title_returns_to_its_category` (no pointers).
  - `test_title_equal_to_the_app_name_never_revives`.
  - `test_revive_prefers_the_most_recently_closed_match`.
  - `test_existing_window_never_takes_over_a_closed_row`: a live Unsorted window whose title changes to a Closed row's title leaves that row Closed.
  - `test_window_id_reused_by_another_app_does_not_inherit_the_category`: wid 5 is filed for bundle A, then a sync brings wid 5 with bundle B. Expected: A's row Closed in its category, and B's row with `node_id is None`.
  - `test_patch_files_moves_and_locks_a_window`: file into N, lock, move to Unsorted with `node_id: null`. Also unknown node → 422 and unknown id → 404.
  - `test_only_closed_windows_can_be_forgotten`: 409 for a live row, then 204 once it is Closed, and the row is gone.

  In `test_db.py`:
  - `test_migration_3_keeps_window_rows`: build a version-2 DB holding one `windows` row, run `migrate`. Expected: version 3, the row is kept, `node_id is None`, `locked == 0`.

  Rename M2's `list_open` calls in the existing tests to `list_windows`, and update `test_put_then_get_windows`'s expected row to the new fields. If `test_db.py` hard-codes the schema version, it moves to 3.

- [ ] **Step 2: Run the tests and watch them fail.**
  Run: `cd backend && uv run pytest -q tests/test_windows.py tests/test_pointers.py tests/test_db.py`
  Expected: FAIL (no `pointers` module, no `list_windows`, missing columns).

- [ ] **Step 3: Implement migration 3, `pointer_for`, `Settings.projects_dir`, the new sync rules, PATCH and DELETE.**
  - Each incoming window's pointer is `pointer_for(bundle_id, title, document, projects_dir)`.
  - `sync_windows` runs these steps in one transaction:
    1. Close or forget rows whose wid comes back under another bundle id.
    2. For each window whose wid has no row yet, revive a matching Closed row (set its wid and live fields) or insert a new row.
    3. Upsert the rest. The upsert never touches `node_id`, `locked` or `closed_ms`, and sets `pointer` only when the new pointer is not null.
    4. For rows that left (the M2 scoped and full rules, plus `live_spaces`), set `wid = NULL, closed_ms = now, space = NULL, minimized = 0, hidden = 0, fullscreen = 0` if they are filed or locked; delete them otherwise.
  - `remove_app` applies the same close-or-forget rule.
  - `put_windows` passes `request.app.state.settings.projects_dir`.

- [ ] **Step 4: Run the backend suite.**
  Run: `cd backend && uv run pytest -q && uv run ruff check .`
  Expected: all pass, `All checks passed!`.

- [ ] **Step 5: Commit, in two commits.**
  1. `N5: windows keep their category, lock and pointer when they close` (migration, pointers, sync rules, tests).
  2. `N4: file windows into categories; new windows land in Unsorted` (PATCH and DELETE, their tests).

### Task 2: Categories API (N1)

**Files:**
- Create: `backend/waypoint/nodes.py`, `backend/tests/test_nodes.py`
- Modify: `backend/waypoint/app.py` (`app.include_router(nodes.router)` next to the windows router)

**Interfaces:**
- Consumes: the `nodes` table and `windows.node_id` (Task 1).
- Produces:
  - `NodeIn {name: str}`: the name is stripped, 1-60 characters, else 422.
  - `GET /api/nodes` returns `[{id, name, windows}]` sorted by name, case ignored. `windows` counts rows in the category in any mode.
  - `POST /api/nodes` returns 201 `{id, name, windows: 0}`. A duplicate in any case → 409 `A category named <existing name> already exists`.
  - `PATCH /api/nodes/{id} {name}` returns 200 `{id, name, windows}`, or 404, or 409 for another category's name. Changing only the case of its own name is allowed.
  - `DELETE /api/nodes/{id}` returns 200 `{moved: n}`: its windows go to Unsorted through the foreign key (`PRAGMA foreign_keys=ON` is set in `connect`). Locks and modes are kept. Unknown id → 404.

- [ ] **Step 1: Write the failing tests** in `test_nodes.py`:
  - `test_create_list_rename_and_delete_a_category`
  - `test_blank_name_is_refused`: `"   "` → 422.
  - `test_duplicate_name_is_refused_in_any_case`: `"RealTorch"`, then `"realtorch"` → 409.
  - `test_rename_onto_another_category_is_refused`
  - `test_rename_changing_only_case_is_allowed`
  - `test_delete_moves_its_windows_to_unsorted_and_keeps_locks`: one locked live window and one Closed window. Expected: `{"moved": 2}`, both rows have `node_id is None`, the locked row is still locked, and the Closed row is still Closed.
  - `test_categories_count_their_windows`
- [ ] **Step 2: Run them and watch them fail.**
  Run: `cd backend && uv run pytest -q tests/test_nodes.py`
  Expected: FAIL (404s, since the router doesn't exist).
- [ ] **Step 3: Implement `nodes.py`.** Catch `sqlite3.IntegrityError` for the UNIQUE NOCASE conflict and return 409, naming the existing category's spelling.
- [ ] **Step 4: Run the backend suite.**
  Run: `cd backend && uv run pytest -q && uv run ruff check .`
  Expected: all pass.
- [ ] **Step 5: Commit** `N1: add, rename and delete categories`.

### Task 3: Store, Close and Reopen from Hammerspoon; live updates (N5)

**Files:**
- Modify: `hammerspoon/waypoint/windows.lua`, `hammerspoon/waypoint/shell.lua`, `hammerspoon/waypoint/backend.lua`

**Interfaces:**
- Consumes: `WindowIn.minimized`, `hidden` and `document` (Task 1).
- Produces:
  - **Scan item fields.** Each scan item gains `minimized` (`win:isMinimized()`), `hidden` (`app:isHidden()`, read once per app) and `document`. `document` is `hs.axuielement.windowElement(win):attributeValue("AXDocument")`, kept only when it is a non-empty string, clipped to 2000 characters with `utf8.offset`.
  - **`windows.store(wid) -> boolean`:** false when the cached window isn't alive. For a full-screen window: record the wid in `hs.settings "waypoint.restoreFullscreen"` (a set of wid strings), call `win:setFullScreen(false)`, poll every 0.1 s for up to 3 s until it's no longer full screen, then call `win:minimize()`. For any other window: call `win:minimize()`. Either way, schedule a push.
  - **`windows.close(wid) -> boolean`:** `win:close()`, then schedule a push.
  - **`windows.reopen(bundleId, pointer)`:** a pointer with a `file`, `http` or `https` scheme goes to `hs.urlevent.openURLWithBundle(pointer, bundleId)`. Any other scheme is refused and logged. With no pointer, call `hs.application.launchOrFocusByBundleID(bundleId)`.
  - **`windows.focus`:** after unminimizing, a wid in the restore set gets `win:setFullScreen(true)` and leaves the set.
  - **`backend.send(method, path, body, key, onOk)`:** `onOk` runs on a 2xx reply.
  - **`shell.changed()`:** when the HUD is visible, calls `window.waypointChanged && window.waypointChanged()`. `windows.push` passes it as `onOk`.
  - **Shell messages.**
    - `{type: "store", wid}` and `{type: "close", wid}`: the HUD stays up, and the work is deferred with `hs.timer.doAfter(0, ...)` as for focus.
    - `{type: "reopen", bundle_id, pointer}`: `hide({restore = false})`, then reopen.

- [ ] **Step 1: Implement** per the Interfaces block, then reload Hammerspoon with `hs.timer.doAfter(0.2, hs.reload)`.
- [ ] **Step 2: Fields and scan cost.**
  - Create `m3-a.txt` and `m3-b.txt` in the scratchpad and open them with `open -a TextEdit`.
  - Expected: `curl -s 127.0.0.1:8787/api/windows` shows both with `pointer` `file:///…/m3-a.txt` and `mode` `"bar"`.
  - Expected: `waypoint.windows.lastScanMs` is under 100 ms on the desktop Space.
- [ ] **Step 3: Store and Focus a normal window.**
  - Show the HUD, then `waypoint.windows.store(<m3-a wid>)`. Expected: m3-a minimized, its row `"stored"` within 1 s, the HUD still visible, and the page list updated without reopening it (`waypointChanged`).
  - `waypoint.windows.focus(<wid>, nil)`. Expected: unminimized, focused, `"bar"`.
- [ ] **Step 4 (hands-off window): Store a full-screen window.**
  - Call `setFullScreen(true)` on m3-b, then store it. Expected: it leaves full screen, minimizes, its Space disappears from `hs.spaces.allSpaces()`, and the HUD stays.
  - Focus it. Expected: unminimized and full screen again on a new Space, and its wid leaves the restore set.
- [ ] **Step 5: Close with unsaved changes, then saved.**
  - Type into m3-a, then `waypoint.windows.close(<wid>)`. Expected: TextEdit's save sheet appears, the window stays, and the row stays `"bar"`.
  - Dismiss the sheet with Esc, save with ⌘S, and file m3-a into a test category via `PATCH`. Close it again. Expected: the row is `"closed"`, `wid` null, pointer kept, category kept.
  - `waypoint.windows.reopen("com.apple.TextEdit", <pointer>)`. Expected: the window is back and the same row revives (`"bar"`, same category).
  - Delete the test category afterwards.
- [ ] **Step 6: Commit** `N5: Store, Close and Reopen windows from the switcher's shell`.

### Task 4: Categories in the switcher and push/pop navigation (N4, P3)

**Files:**
- Modify: `frontend/src/api.ts`, `frontend/src/shell.ts`, `frontend/src/providers/types.ts`, `frontend/src/providers/registry.ts`, `frontend/src/providers/windows.ts`, `frontend/src/providers/commands.ts`, `frontend/src/keys.ts`, `frontend/src/Switcher.tsx`, `frontend/src/App.tsx`, `frontend/src/App.css`
- Create: `frontend/src/nav.ts`, `frontend/src/providers/nodes.ts`
- Test: `frontend/src/nav.test.ts`, `frontend/src/providers/nodes.test.ts`, `frontend/src/providers/windows.test.ts`, `frontend/src/keys.test.ts`

**Interfaces:**
- Consumes: `GET /api/windows` rows (Task 1), `GET /api/nodes` (Task 2), and `window.waypointChanged` (Task 3).
- Produces:
  - `api.ts`:
    - `WindowRow` adds `id`, `mode: 'bar' | 'stored' | 'closed'`, `locked`, `node_id: number | null`, `pointer: string | null` and `closed_ms`; `wid` and `space` become nullable.
    - `NodeRow = {id: number; name: string; windows: number}`.
    - Functions: `getNodes()`, `createNode(name)`, `renameNode(id, name)`, `deleteNode(id)`, `patchWindow(id, {node_id?, locked?})`, `forgetWindow(id)`. Each throws an `Error` whose message is the server's `detail` on a 4xx.
  - `types.ts`:
    - `Item = {key; kind: 'window' | 'node' | 'command'; code: string; title; sub?; tag?; hint?}`.
    - `Action = {id; label; key: string; disabled?: string; run: () => void | Promise<void>}`, where `key` is `'↵'` for the first action and a capital letter otherwise.
    - `Scope = {node: number | 'unsorted'}`.
    - `Provider.search(query: string, scope: Scope | null): Item[]`.
    - `registry.ts`: `searchAll(providers, query, scope: Scope | null): Group[]`.
  - `shell.ts`: `ShellMessage` adds `{type: 'store'; wid}`, `{type: 'close'; wid}` and `{type: 'reopen'; bundle_id: string | null; pointer: string | null}`.
  - `nav.ts`:
    - `type View = {kind: 'root'} | {kind: 'node'; node: number | 'unsorted'; title: string} | {kind: 'move'; windowId: number; title: string} | {kind: 'prompt'; purpose: 'new-node' | 'rename'; nodeId?: number; title: string} | {kind: 'confirm'; nodeId: number; title: string; windows: number}`.
    - `push(stack, view)`, `pop(stack)` (never below the root), `top(stack)`, `scopeOf(view): Scope | null`.
    - `escape({stack, query, panelOpen}): 'close-panel' | 'back' | 'clear' | 'hide'`, checked in that order.
    - `escLabel(...)`: `'Close actions' | 'Back' | 'Clear' | 'Hide'`.
    - `placeholder(view)`: the strings in Global Constraints. A move view shows `Move <title> to which category?`, a new-node prompt `Name the new category`, and a rename prompt `New name for <title>`.
  - `nodes.ts`: `nodesProvider({fetchNodes, open: (v: View) => void})` returns `Provider & {names(): Map<number, string>}`, label `CATEGORIES`.
    - It lists every category (code `CATEGORY`, sub `<n> windows`) and Unsorted (code `UNSORTED`, key `node:unsorted`, sub `<n> windows not in a category yet`).
    - It returns `[]` inside a category.
    - Its first action is Open `↵`, which opens `{kind: 'node', ...}`.
  - `windows.ts`: `windowsProvider({fetchWindows, post, nodeNames: () => Map<number, string>})`; rows follow Global Constraints, with the sub from `nodeNames()`.
    - Root with a blank query: live `bar` rows only.
    - Root with a query: rows in every mode.
    - Inside a category: that category's rows in every mode, or `node_id === null` for Unsorted.
    - Ranking: score, then live before Closed, then `focused_ms`.
    - The first action is Focus, or Reopen for Closed rows (posts `{type: 'reopen', bundle_id, pointer}`).
  - `commands.ts` returns `[]` inside a category.
  - `keys.ts`:
    - `initialSelection(query, windowsStart, windowCount)` returns `windowsStart + 1` for a blank query with at least 2 windows, else 0.
    - `keepSelection(prevKey, keys: string[], fallback)` returns the index of `prevKey`, else `fallback`.
  - **App behavior.**
    - Enter on a category pushes its view and clears the query.
    - Focus or Reopen resets to the root and clears the query.
    - `waypointChanged` refreshes and keeps the selection with `keepSelection`.
    - The header shows breadcrumbs (`WAYPOINT › REALTORCH`), and the status line shows `Inside <Category> · Esc to go back`.

- [ ] **Step 1: Write the failing tests.**
  - `nav.test.ts`:
    - `escape follows panel, back, clear, hide`, covering all four, and that `pop` never removes the root.
    - `placeholders and Esc labels per view`.
  - `nodes.test.ts`:
    - `lists categories then Unsorted with counts`.
    - `nothing inside a category`.
    - `Open pushes the category view`.
  - `windows.test.ts`, updating M2's tests to the new title and sub format:
    - `root blank query shows only On bar windows`.
    - `a query finds stored and closed windows too`.
    - `category scope lists its windows in every mode`.
    - `Unsorted scope lists unfiled windows`.
    - `tags show mode and lock`.
    - `closed rows reopen by pointer`.
  - `keys.test.ts`:
    - `blank query starts on the second window row`, with `initialSelection('', 6, 9) === 7`.
    - `keepSelection keeps the same item after a refresh`.
- [ ] **Step 2: Run them and watch them fail.**
  Run: `cd frontend && npx vitest run`
  Expected: FAIL (no `nav` and `nodes` modules; old signatures).
- [ ] **Step 3: Implement** the modules, then wire App and Switcher.
  - Codes come from `Item.code`, and `.code` gets `min-width: 64px` (board D).
  - Group order: `[nodes, windows, commands]`.
- [ ] **Step 4: Run the UI suite, build and lint.**
  Run: `cd frontend && npm test && npm run build && npx oxlint`
  Expected: all pass. The M2 search budget test (2,000 items, median under 20 ms) still passes.
- [ ] **Step 5: Live look.**
  - With two categories created through `curl`, open the HUD. Expected: CATEGORIES, WINDOWS, COMMANDS, and the selection on the second window.
  - Enter on a category. Expected: breadcrumb and placeholder change, and only its windows show.
  - Esc. Expected: back at the root. Esc twice more: the query clears, then the HUD hides.
- [ ] **Step 6: Commit, in two commits.**
  1. `N4: categories and Unsorted in the switcher`
  2. `P3: Enter drills into a category, Esc backs out`

### Task 5: Cmd-K action panel, Move picker and category prompts (P2, N1)

**Files:**
- Create: `frontend/src/actions.ts`, `frontend/src/actions.test.ts`, `frontend/src/ActionPanel.tsx`
- Modify: `frontend/src/providers/windows.ts`, `frontend/src/providers/nodes.ts`, `frontend/src/providers/commands.ts`, `frontend/src/App.tsx`, `frontend/src/App.css`

**Interfaces:**
- Consumes: `View`, `Action`, the `api.ts` functions (Task 4), and the store, close and reopen messages (Task 3).
- Produces:
  - `ActionDeps = {post: (m: ShellMessage) => void; patchWindow; forgetWindow; open: (v: View) => void; done: (status: string) => void}`. `done` shows the status and refreshes.
  - `windowActions(row, deps): Action[]`, exactly in Global Constraints order:
    - `bar`: Focus, Store, Close, Lock or Unlock, Move to category.
    - `stored`: Focus, Close, Lock or Unlock, Move to category.
    - `closed`: Reopen, Lock or Unlock, Move to category, Forget.
    - When locked, Store, Close and Forget carry `disabled: 'Locked: press L to unlock'`.
  - `nodeActions(node, deps): Action[]`: Open, Rename, Delete. Unsorted gets Open only.
  - `panelKey(actions, key: string): {run: Action} | {refused: string} | null`. Letters match `Action.key` ignoring case, and a disabled match returns `refused`.
  - `<ActionPanel title actions selected onRun onRefuse />`: header `ACTIONS · <title>`. While it is open, keyboard focus sits on the panel, not the search box, and closing it gives focus back to the box.
  - **Views (`nav.ts`):**
    - `move` lists every category plus Unsorted, plus `New category: <query>` (code `NEW`) when the query matches no category name exactly. Enter files the window, pops the view, and shows status `Moved: <title> → <category>`. From `New category: …`, Enter creates the category first.
    - `prompt` (`new-node` from the `New category` command, or `rename` from R): Enter sends the query as the name. A 409 or 422 shows the server's message and stays in the prompt.
    - `confirm` (D) shows one row, `Delete <name>: its <n> windows move to Unsorted`. Enter deletes and returns to the root, and the status reads `Deleted: <name> · <n> windows moved to Unsorted`.
  - **Store and Close** post `{type: 'store' | 'close', wid}` and show `Store: <title>` or `Close: <title>`. Lock and Move call `patchWindow`; Forget calls `forgetWindow`. All refresh afterwards.
  - **Keys:** Cmd-K or Ctrl-K toggles the panel for the selected row; with nothing selected it does nothing. Typing closes the panel.

- [ ] **Step 1: Write the failing tests** in `actions.test.ts`:
  - `On bar window actions and keys`: labels and keys `↵ S C L M`.
  - `stored window has no Store`.
  - `closed window reopens and can be forgotten`.
  - `locked window refuses Store and Close`: `panelKey(actions, 's')` returns `{refused: 'Locked: press L to unlock'}`, and `run` is not called.
  - `L shows Unlock on a locked window`.
  - `letters match in any case and unknown letters do nothing`: `'m'` runs Move and `'x'` returns `null`.
  - `Unsorted can only be opened`.
- [ ] **Step 2: Run them and watch them fail.**
  Run: `cd frontend && npx vitest run src/actions.test.ts`
  Expected: FAIL (no module).
- [ ] **Step 3: Implement** `actions.ts`, `ActionPanel.tsx`, the views and the `New category` command, then wire the keys in App. Keys typed while an input method is composing are still ignored (M2's `isComposing`).
- [ ] **Step 4: Run the UI suite, build and lint.**
  Run: `cd frontend && npm test && npm run build && npx oxlint`
  Expected: all pass.
- [ ] **Step 5: Live run on a test window.** Open m3-a.txt, then:
  - Cmd-K → S: STORED.
  - Enter: back, BAR.
  - Cmd-K → L: `BAR · LOCK`. Then S and C: the status says `Locked: press L to unlock` and nothing happens. Then L again: unlocked.
  - Cmd-K → M, pick a category: the sub shows it.
  - Cmd-K → C: CLOSED in that category. Enter: reopened, BAR.
  - `New category`: create one, rename it with R, delete it with D (confirm text shows the count).
- [ ] **Step 6: Keys in the panel.**
  - With the panel open, type `s` on an unlocked test window. Expected: it stores, and the search box is unchanged.
  - Switch to Pinyin (`com.apple.inputmethod.SCIM.ITABC`), open the panel and press `l`. Expected: Lock toggles and no composition starts. Restore U.S.
  - Cmd-K on an empty result list. Expected: no panel.
- [ ] **Step 7: Commit, in two commits.**
  1. `P2: Cmd-K action panel with single-key actions and locks`
  2. `N1: create, rename and delete categories from the switcher`

### Task 6: M3 check and docs

**Files:**
- Modify: `AGENTS.md` (Commands: `curl -s 127.0.0.1:8787/api/nodes`), `docs/decisions.md` (changes from the spec above, the Store, Close and revive rules, pointer sources, the starting selection with categories first), `docs/friction.md`

- [ ] **Step 1: Done-when, on the real Mac.**
  - Create RealTorch, Research, Internships, Waypoint and Classes with `New category`.
  - File the windows whose titles name a category: the RealTorch Chrome and VS Code windows into RealTorch, the Waypoint VS Code window into Waypoint, and the "Internship 2027" Chrome window into Internships. Leave the rest in Unsorted for me to file.
  - Enter drills into each category and lists its windows; Esc backs out.
  - Cmd-K Store, Close, Lock and Move work on a test window, and a locked window refuses Store and Close.
  - **Restarts.** Restart the backend (`make run`) and relaunch Hammerspoon (`hs.relaunch()`): every wid → category pair from `GET /api/windows` matches the pair saved before. Quit TextEdit and reopen a filed m3 file: it returns to its category.
  - **Budgets.** Show is under 100 ms and search under 20 ms (footer and vitest). Record the numbers in the ledger.
  - `make test` passes.
- [ ] **Step 2: Commit** `docs: M3 commands and decisions`. Fast-forward `main` after the final review.
