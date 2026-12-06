# M10 Workspaces Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each box becomes a workspace: save its Chrome tabs, reopen them with its closed windows in one click, close it with a "where I left off" note and a per-tab park mode, all from a new Workspaces page; and windows can be dragged between boxes on the Map.

**Architecture:** A workspace is a box (`nodes` row), as the Workspaces draft says ("Same workspaces as the boxes on the Map"). New tables hold a box's saved tabs and its note. The backend decides what to save, open, park and close; the extension carries out tab work over the existing socket (new `open_tabs` and `park` commands, tab groups in the tab list); app windows reuse the shell's existing `reopen` and `close` messages, sent by the page.

**Tech Stack:** FastAPI + SQLite (migration 8), Chrome MV3 extension (`tabGroups` permission), React + TypeScript, vitest, pytest.

**Spec:** docs/features.md (L1-L4, L10, N4), docs/stack.md ("Keeping exact pages", data model), docs/design.md and docs/design-brief.md (Workspaces page), proposed-designs/canvas/T-Workspaces.dc.html, docs/hardening.md section 0.

## Global Constraints

- Plain code, zero tokens: no router call anywhere in M10 ("Workspace features are plain code and use zero tokens").
- Workspaces save pointers (URLs, file paths, your note), not in-app state.
- Only `http` and `https` tabs are saved or opened; every other scheme (chrome://, file://, javascript:, data:) is skipped.
- Tab titles and URLs go in SQLite only; never in a log, a run-log row, an error message or the clipboard. Checks print counts only.
- No GET route changes state. Every listening socket stays on 127.0.0.1.
- Locked windows are never closed by a bulk action. Chrome windows are never closed through the shell's `close`; their tabs go through the extension.
- Park modes (docs/stack.md): Close (default) frees the tab; Sleep is `chrome.tabs.discard` inside a collapsed tab group; Keep live moves the tab to a minimized parked window.
- Commits: `L1:`, `L2:`, `L3:`, `L4:`, `L10:`, `N4:` by feature, `docs:` for docs, each with a body (AGENTS.md).

## Decisions this plan makes (for review)

1. **Files, folders and apps come from the box's filed windows.** A filed window already keeps its pointer (AXDocument: a file URL, or the front tab's URL), and Open reopens Closed windows with the shell's tested `reopen`. No new path opener, so nothing runs an arbitrary path. A terminal directory is left for later.
2. **Stored windows stay stored on Open.** They are still live; Open reopens Closed ones and the tabs.
3. **The Memory column, memory chart and Recent actions are left out** (no real data yet; L8 isn't built). The right pane shows the saved tab groups and when the workspace was last opened and closed.
4. **Nav:** Map, Today, Workspaces, Inbox, Calendar, Prep, Models (Today stays second, as built).
5. **Sleep needs a tab that isn't active.** Sleeping tabs go into a collapsed "Asleep · <box>" group in the most recently used other Chrome window; with no other window, in a new minimized window whose active tab is `about:blank`.

## Review Focus

1. **Save tabs with the extension disconnected, or no Chrome window.** Expected: 503 "Chrome extension not connected" (or 409 "No Chrome window"), nothing saved. Pinned in Task 2 (`test_snapshot_without_the_extension_changes_nothing`).
2. **Close after I closed the workspace's Chrome window by hand.** Expected: the note is saved, no other window's tabs are touched. Pinned in Task 4 (`test_close_with_its_window_gone_only_saves_the_note`).
3. **Pages that aren't web pages** (chrome://settings, a local PDF, javascript:). Expected: never saved, never opened. Pinned in Task 2 (`test_snapshot_keeps_only_web_pages`) and Task 3 (extension `open_tabs refuses anything but http and https`).
4. **Open twice in a row.** Expected: no duplicate window; the second Open focuses the window the first made. Pinned in Task 3 (`test_open_with_its_window_open_focuses_it`).
5. **Deleting a box that has saved tabs.** Expected: its tabs and note go with it; its windows go to Unsorted as before. Pinned in Task 1 (`test_deleting_a_box_drops_its_workspace`).

---

### Task 1: L1 workspace tables, the list and File front window here

**Files:** Modify `backend/waypoint/db.py` (migration 8). Create `backend/waypoint/workspaces.py` (store and routes). Modify `backend/waypoint/app.py` (router). Test `backend/tests/test_workspaces.py`.

**Interfaces:**
- Migration 8:
  ```sql
  CREATE TABLE workspace_state (node_id INTEGER PRIMARY KEY REFERENCES nodes(id) ON DELETE CASCADE,
    note TEXT, chrome_window_id INTEGER, last_opened_ms INTEGER, last_closed_ms INTEGER);
  CREATE TABLE workspace_items (id INTEGER PRIMARY KEY,
    node_id INTEGER NOT NULL REFERENCES nodes(id) ON DELETE CASCADE,
    kind TEXT NOT NULL DEFAULT 'tab' CHECK(kind IN ('tab','folder','file','app','terminal')),
    url TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', tab_group TEXT, pinned INTEGER NOT NULL DEFAULT 0,
    park_mode TEXT NOT NULL DEFAULT 'close' CHECK(park_mode IN ('close','sleep','live')),
    position INTEGER NOT NULL, UNIQUE(node_id, url));
  ```
- `state_of(open_windows: int, closed_windows: int, tabs: int, window_open: bool) -> 'LIVE' | 'MIXED' | 'ASLEEP' | 'EMPTY'`: EMPTY with nothing filed and no tabs; ASLEEP with nothing open; LIVE with something open and nothing closed or parked (tabs saved but window not open counts as parked); MIXED otherwise.
- `GET /api/workspaces` → `[{id, name, open, closed, todos, tabs, state, note, last_opened_ms, last_closed_ms, window_open}]` in box order (same order as `/api/nodes`). `window_open` is true when `chrome_window_id` is among the tab hub's window ids.
- `GET /api/workspaces/{id}/items` → `[{id, url, title, tab_group, pinned, park_mode, position}]` by position; 404 for an unknown box.
- `PATCH /api/workspaces/{id}/items/{item_id}` body `{park_mode}`; `DELETE /api/workspaces/{id}/items/{item_id}` → 204.
- `POST /api/workspaces/{id}/file-front` → files the most recently focused open window that isn't Waypoint's own (app Hammerspoon) into the box; returns the window; 409 "No window to file" when there is none.

- [ ] **Step 1: Failing tests:** `test_state_of` (each of the four states, including saved tabs with the window closed → ASLEEP when nothing else is open), `test_list_counts_windows_todos_and_tabs`, `test_park_mode_round_trip` (and 422 for `"nap"`), `test_deleting_a_box_drops_its_workspace`, `test_file_front_files_the_last_focused_window` (a Hammerspoon row with a later focus is skipped; 409 with no open window), `test_get_workspaces_changes_nothing` (dump before and after). Expected: FAIL.
- [ ] **Step 2: Implement.** Expected: PASS; `make test` passes.
- [ ] **Step 3: Commit** `L1: workspace tables, list and File front window here`.

### Task 2: L2 save a Chrome window's tabs into a box

**Files:** Modify `extension/manifest.json` (`"tabGroups"`), `extension/tabs.js` (snapshot carries `group_id`; new `groupsOut`), `extension/background.js` (send `groups` with `tabs`), `extension/tabs.test.js`, `backend/waypoint/tabs.py` (`TabIn.group_id: int = -1`, `TabList.groups`, `TabHub.groups()`, `TabHub.window_ids()`), `backend/waypoint/workspaces.py`. Test `backend/tests/test_workspaces.py`, `backend/tests/test_tabs.py`.

**Interfaces:**
- Extension tab message: `{type: "tabs", tabs: [... + group_id], groups: [{id, title, color, collapsed}]}` (`chrome.tabGroups.query({})`; incognito groups are left out with their tabs).
- `POST /api/workspaces/{id}/snapshot` body `{window_id?: int}`: with no `window_id`, the window of the most recently used tab. Replaces the box's tab items with that window's `http`/`https` tabs in strip order (title, group title, pinned); an item whose URL was saved before keeps its park mode. Sets `chrome_window_id`. Returns `{saved: n, skipped: n}`. 503 when the extension isn't connected, 409 "No Chrome window" when there are no tabs.

- [ ] **Step 1: Failing tests:** extension `snapshot carries the tab group` and `groupsOut keeps title, color and collapsed`; backend `test_snapshot_saves_the_front_window`, `test_snapshot_keeps_only_web_pages`, `test_snapshot_keeps_park_modes`, `test_snapshot_without_the_extension_changes_nothing`, `test_tab_list_accepts_groups` (an old extension's message without `groups` still parses). Expected: FAIL.
- [ ] **Step 2: Implement.** Expected: PASS; `make test` passes.
- [ ] **Step 3: Commit** `L2: save a Chrome window's tabs into a box`.

### Task 3: L3 open a workspace

**Files:** Modify `extension/tabs.js` (`runOpenTabs`), `extension/tabs.test.js`, `backend/waypoint/tabs.py` (`request(kind, timeout_s=None, **payload)`), `backend/waypoint/workspaces.py`. Test `backend/tests/test_workspaces.py`.

**Interfaces:**
- Extension command `{type: "open_tabs", id, tabs: [{url, pinned, group}], reuse: [tab_id]}` → `{type: "result", id, ok, window_id}`. Makes one new focused window: tabs in `reuse` (already open somewhere, e.g. asleep or kept live) are ungrouped and moved in, the rest are created; then tabs sharing a `group` are grouped under that title. Refuses (ok false, "Refused: not a web page") when any `url` isn't http or https.
- `POST /api/workspaces/{id}/open` → `{opened: n, reused: n, window_id, note, reopen: [{bundle_id, pointer}]}`. If the box's `chrome_window_id` is open, it asks the extension to focus that window's active tab instead (no new window; `opened` 0). Reuse matches open tabs by exact URL. Sets `last_opened_ms` and `chrome_window_id`. `reopen` lists the box's Closed windows that have a pointer, for the page to send to the shell. With saved tabs and no extension: 503, nothing changes. Timeout for this request: 10 s.

- [ ] **Step 1: Failing tests:** extension `open_tabs makes one window and groups by title`, `open_tabs moves reused tabs instead of opening them again`, `open_tabs refuses anything but http and https`; backend `test_open_sends_saved_tabs_and_lists_closed_windows`, `test_open_reuses_tabs_already_open`, `test_open_with_its_window_open_focuses_it`, `test_open_without_tabs_needs_no_extension` (only `reopen`). Expected: FAIL.
- [ ] **Step 2: Implement.** Expected: PASS; `make test` passes.
- [ ] **Step 3: Commit** `L3: open a workspace's tabs and closed windows`.

### Task 4: L4 and L10 close a workspace with a note and park modes

**Files:** Modify `extension/tabs.js` (`runPark`), `extension/tabs.test.js`, `backend/waypoint/workspaces.py`. Test `backend/tests/test_workspaces.py`.

**Interfaces:**
- Extension command `{type: "park", id, label, tabs: [{tab_id, mode}]}` → `{ok, closed, slept, live}`. close: `tabs.remove`. sleep: see decision 5; group titled `Asleep · <label>`, collapsed, each tab discarded. live: one new window per call holding those tabs, minimized.
- `POST /api/workspaces/{id}/close` body `{note: str ≤ 200}` → `{saved, closed, slept, live, close_wids: [wid]}`. Order: save the box's Chrome window first (Task 2's snapshot, when that window is open), store the note and `last_closed_ms`, park that window's tabs by their items' modes (a tab with no item closes), then return `close_wids`: the box's open windows that are not locked and not Chrome. The page sends the shell `close` for each. With the window gone: only the note is saved.

- [ ] **Step 1: Failing tests:** extension `park closes, sleeps in a collapsed group and keeps live in a minimized window`, `park sleeps into a new window when there is no other`; backend `test_close_saves_first_then_parks_by_mode`, `test_close_spares_locked_windows_and_chrome`, `test_close_with_its_window_gone_only_saves_the_note`, `test_the_note_is_one_line` (newlines folded to spaces; over 200 characters is 422), `test_open_returns_the_note` (Task 3's route shows it). Expected: FAIL.
- [ ] **Step 2: Implement.** Expected: PASS; `make test` passes.
- [ ] **Step 3: Commit** `L4: close a workspace with a note and park modes` (L10's modes ship in the same route; the body names both IDs).

### Task 5: L1-L4, L10 the Workspaces page

**Files:** Create `frontend/src/pages/Workspaces.tsx`, `frontend/src/pages/workspaces.css`, `frontend/src/workspaces/labels.ts` (+ test). Modify `frontend/src/api.ts`, `frontend/src/pages.ts` (+ test), `frontend/src/App.tsx`, `frontend/src/ui.ts` (page event may carry `box: number`), `backend/waypoint/demo.py` (+ test: saved tabs in two boxes, one note, a fake extension answering `open_tabs` and `park`).

**Interfaces:**
- `labels.nextPark(mode) -> mode` (close → sleep → live → close); `labels.parkLabel(mode)` (`CLOSE`, `SLEEP`, `LIVE`); `labels.host(url)` (`docs.python.org`); `labels.groups(items) -> [{name, n}]` (ungrouped last as "No group").
- Page after T-Workspaces: **01 Workspaces** (filter; rows: name, Win, To do, Tabs, State; `+ New workspace` creates a box), **02 <box>** (Open all, Close… (one-line note, Enter closes, Esc cancels), Save tabs, File front window here, the note "Left off: …" with its date), **03 Tabs** (title, host, group, pinned mark, park chip that cycles, ✕), **04 To do** (the box's open to dos; add field takes the to-do line with `#<box>` added), **05 Windows** (app, title, BAR / STORED / CLOSED, lock mark). Right: **06 Groups**, **07 Last** (opened, closed). Open all and Close post `reopen` / `close` to the shell for the returned lists.
- `PAGES`: Map, Today, Workspaces, Inbox, Calendar, Prep, Models. A `page` event with `box` selects that box.

- [ ] **Step 1: Failing tests:** `labels.test.ts` (nextPark cycle, host of a URL with a port and of junk, groups order); `pages.test.ts` (new PAGES); `test_the_demo_has_workspaces`. Expected: FAIL.
- [ ] **Step 2: Implement.** `make test && make lint && make build` exit 0.
- [ ] **Step 3: Demo check** (Orbital and Ice): cycle a park mode and reload (it stays); Close with a note, then Open shows the note; File front window here moves a demo window; 0 console errors; every request to 127.0.0.1:8797.
- [ ] **Step 4: Commit** `L1: Workspaces page`.

### Task 6: N4 drag a window onto a box on the Map

**Files:** Modify `frontend/src/pages/Map.tsx`, `frontend/src/pages/map.css`, `frontend/src/map/boxes.ts` (+ test).

**Interfaces:**
- `dropTarget(box: number | 'unsorted', current: number | null): number | null | undefined`: the new `node_id` (null for Unsorted), or undefined when it's the same box.
- Window rows are draggable (`text/x-waypoint-window` with the row id); a box (and Unsorted) highlights while a row is over it; a drop PATCHes `node_id` and reloads the map. Clicking a row still jumps to the window.

- [ ] **Step 1: Failing test:** `dropTarget` (box to box, to Unsorted, same box). Expected: FAIL.
- [ ] **Step 2: Implement.** `make test && make lint && make build` exit 0.
- [ ] **Step 3: Demo check:** dispatch dragstart, dragover and drop events from a Research row onto Prep; the row shows under Prep and the counts change.
- [ ] **Step 4: Commit** `N4: drag a window onto a box on the Map`.

### Task 7: Live check and docs

- [ ] **Step 1:** Back up `waypoint.db` to `waypoint.pre-m10.db`; `make restart-agent`; reload the extension (`POST /api/tabs/extension/reload`). Migration 8 ran.
- [ ] **Step 2: Hands-off window (ask first; test windows only):** a box "M10 test" with two TextEdit files from the scratchpad filed into it and a test Chrome window of three public pages (example.com, example.org, iana.org), one set to Sleep and one to Keep live. Save tabs, Close with a note, check counts (tabs closed, asleep, live; windows closed), Open, check the note and that no tab opened twice. Delete the box afterwards. Counts only.
- [ ] **Step 3: Docs:** AGENTS.md (Workspaces page, counts-only curl for `/api/workspaces`), decisions.md (decisions 1-5 and the live counts), friction.md, features.md (L1-L4, L10, N4).
- [ ] **Step 4:** `make test && make lint && make build`; commit `docs: M10 commands and decisions`.
