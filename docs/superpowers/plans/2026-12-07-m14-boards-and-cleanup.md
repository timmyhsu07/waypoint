# M14: Workspaces board, closed windows, Month view, to dos in Notes, cleanup

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Do the user's 2026-12-07 list: closed windows stay on the Map and reopen in one click, workspaces reopen their app windows, Gmail Primary only, no sender rules, no free time, a Month view, a draggable Workspaces board, to dos shown as "title -> Due Fri 12.11" and written into Notes, the Internships pipeline gone (zero2sudo kept), and the Gemini hint wrapped.

**Architecture:** Backend changes stay in the module that owns each table (windows.py, workspaces.py, mail.py, triage.py, calendar.py, nodes.py) plus one new module, todo_pages.py, that writes each box's to dos into its Notes page. Frontend logic that can be tested goes in pure modules (map/boxes.ts, calendar/month.ts, workspaces/board.ts, tasks/labels.ts); pages only draw.

**Tech Stack:** FastAPI + SQLite (pytest), React + TS (vitest), Hammerspoon unchanged.

**Spec:** the user's message of 2026-12-07 and their answers (in the conversation; summary in docs/decisions.md 2026-12-07 once Task 12 lands). No separate spec file: rulings are provisional against that message.

## Global Constraints

- One feature ID per commit; title `<ID>: <what>` under 73 chars; body 3-8 lines with a Tested line; no AI attribution.
- Google scopes stay read-only. Never send email. Nothing logs subjects, titles, URLs or to do text.
- Every model call through the router; this milestone adds none.
- Checks print counts only.
- Plain words on screen: OPEN, HIDDEN, CLOSED (not BAR, STORED).
- TS: single quotes, no semicolons, 120 columns; prettier only on new files.
- Due colors: Mono red, Arasaka yellow, Ice pink, Orbital flashing red.

## Review Focus

- A box whose name has characters a note path refuses ("R&D / Lab"): its page gets a safe name and saving a to do never fails because of it. (Task 8 test `test_page_name_is_safe`.)
- Text I wrote on a box page outside Waypoint's to do block survives every rewrite. (Task 8 test `test_my_text_outside_the_block_stays`.)
- A card dragged past the board's top or left edge, or resized below its minimum, stops at the edge or minimum. (Task 9 tests `clamps at the edge`, `keeps a minimum size`.)
- Open all on a box with three Closed windows of one app and no pointer launches the app once. (Task 2 test `test_apps_without_a_pointer_launch_once`.)
- A thread that leaves Primary (moved to Promotions) disappears on the next history sync. (Task 3 test `test_a_thread_moved_out_of_primary_leaves`.)

---

### Task 1: N5 — closed windows stay on the Map; plain mode words; an app window with no pointer finds its row again

**Files:**
- Modify: `backend/waypoint/windows.py` (`_closed_match`), `frontend/src/map/boxes.ts`, `frontend/src/pages/Map.tsx`, `frontend/src/pages/map.css`, `frontend/src/pages/Workspaces.tsx` (MODE_LABEL), `frontend/src/providers/windows.ts` (labels)
- Test: `backend/tests/test_windows.py`, `frontend/src/map/boxes.test.ts`

**Interfaces:**
- Produces: `modeLabel(mode: 'bar' | 'stored' | 'closed'): 'OPEN' | 'HIDDEN' | 'CLOSED'` in `frontend/src/map/boxes.ts`; `BoxView.windows` now holds Closed rows after the open ones; `BoxView.closed: number`.

- [ ] Step 1: tests. Python `test_a_reopened_app_window_without_a_pointer_takes_its_closed_row`: file a Claude window (bundle `com.anthropic.claudefordesktop`, title "Claude", no document) in box 1, scan without it (Closed), scan a new wid with the same bundle and title "Claude" → one row, `node_id == 1`, `wid` the new one. And `test_a_window_with_a_pointer_never_takes_a_pointerless_row` (Chrome window with document https://a/ next to a Closed Chrome row without pointer → a new row). Vitest: `boxViews` lists open windows (latest first) then Closed ones (newest closed first) with `closed` counted; `modeLabel` maps bar→OPEN, stored→HIDDEN, closed→CLOSED.
- [ ] Step 2: run, see them fail (`cd backend && uv run pytest -q tests/test_windows.py`, `cd frontend && npx vitest run src/map`).
- [ ] Step 3: `_closed_match`: after the pointer and title checks, when `pointer is None`, the newest Closed row with the same bundle_id and `pointer IS NULL`. boxes.ts: keep Closed rows, open first. Map: a Closed row is drawn dim with CLOSED and its click posts `{type:'reopen', bundle_id, pointer}`; the header counts `n win` from open ones only; hidden rows say HIDDEN. Workspaces and the switcher use `modeLabel`.
- [ ] Step 4: tests pass; `make test` green.
- [ ] Step 5: commit `N5: closed windows stay on the Map and reopen in one click`.

### Task 2: L3 — Open all reopens every Closed window; L1 — plain words for "File front window here"

**Files:**
- Modify: `backend/waypoint/workspaces.py` (`to_reopen`), `frontend/src/workspaces/labels.ts` (`afterOpen` unchanged in shape), `frontend/src/pages/Workspaces.tsx` (button text)
- Test: `backend/tests/test_workspaces.py`

**Interfaces:**
- Produces: `to_reopen(conn, node_id) -> list[{"bundle_id", "pointer"}]`: every Closed window of the box with a bundle id; those with a pointer each once per (bundle, pointer); those without one once per bundle, and not when the same bundle already has an open window in that box.

- [ ] Step 1: tests `test_open_reopens_apps_without_a_pointer` (Claude Closed, no pointer → listed with pointer None), `test_apps_without_a_pointer_launch_once` (three Closed rows, one bundle, no pointer → one entry), `test_an_app_already_open_in_the_box_is_not_launched_again`.
- [ ] Step 2: fail. Step 3: implement. Step 4: pass, `make test`.
- [ ] Step 5: commit `L3: Open all also reopens app windows that have no pointer`.
- [ ] Step 6: button "File front window here" becomes "Add last window" with the title "Adds the window you used just before Waypoint to this workspace"; empty-state text to match. Commit `L1: plain words for adding the last window to a workspace` (Tested: `make test`, the vitest suite is unchanged).

### Task 3: O1 — Gmail syncs only the Primary inbox

**Files:**
- Modify: `backend/waypoint/mail.py` (`thread_row`, `_full_sync`), `backend/waypoint/db.py` (migration 13)
- Test: `backend/tests/test_mail.py`

**Interfaces:**
- Produces: `PRIMARY = "CATEGORY_PERSONAL"`; a thread is listed when one of its INBOX messages carries PRIMARY; the full sync lists `labelIds=["INBOX", "CATEGORY_PERSONAL"]`. Migration 13 deletes `google_state.history_id`, so the next sync is a full one that drops every non-Primary thread.

- [ ] Step 1: tests `test_only_primary_threads_are_listed` (thread_row of a Promotions-only inbox thread → None; with CATEGORY_PERSONAL → a row), `test_full_sync_asks_for_primary` (the fake API sees both label ids), `test_a_thread_moved_out_of_primary_leaves` (history touches a stored thread whose labels are now CATEGORY_PROMOTIONS → deleted), `test_migration_13_forces_a_full_sync`.
- [ ] Step 2: fail. Step 3: implement (GoogleApi.get passes a list param as repeated keys; check, else join). Step 4: pass, `make test`.
- [ ] Step 5: commit `O1: sync only the Gmail Primary inbox`.

### Task 4: O2 — no sender rules

**Files:**
- Modify: `backend/waypoint/triage.py` (`rule_for`, `apply_rules`, `correct`, routes, status), `backend/waypoint/db.py` (migration 14 drops `mail_rules`; threads a rule labeled are untriaged again, so the built-in rules and the model label them), `frontend/src/api.ts`, `frontend/src/pages/Inbox.tsx`, `frontend/src/mail/triage.ts`
- Test: `backend/tests/test_triage.py`, `frontend/src/mail/triage.test.ts`

**Interfaces:**
- Produces: `rule_for(row) -> (label, by) | None` (replied last, Gmail Promotions/Social, no-reply); `correct(...)` returns `{"triage", "triage_by": "me"}` and touches only that thread; `GET /api/mail/triage` has no `rules` key; `/api/mail/rules` is gone (404).

- [ ] Step 1: tests: a correction labels only its thread (a second thread from the same sender keeps its label); `/api/mail/rules` 404; migration 14 removes the table and clears `rule` labels.
- [ ] Step 2: fail. Step 3: implement; the Inbox loses the Rules chip and list; 1, 2, 3 say "Marked Needs reply". Step 4: pass, `make test`, `make lint`.
- [ ] Step 5: commit `O2: drop sender rules; a correction labels only its thread`.

### Task 5: B1 — no free time

**Files:**
- Modify: `backend/waypoint/calendar.py` (drop `free_blocks`, `is_busy` if unused, `free` key), `backend/waypoint/today.py`, `frontend/src/api.ts` (`FreeBlock`, `CalDay.free`), `frontend/src/calendar/{week,layout}.ts`, `frontend/src/pages/{Calendar,Today,DayColumn}.tsx`, `frontend/src/panels/stats.ts`, CSS
- Test: `backend/tests/test_calendar.py`, `backend/tests/test_today.py`, `frontend/src/calendar/*.test.ts`, `frontend/src/panels/stats.test.ts`

**Interfaces:**
- Produces: a day is `{date, events}`; Stats' first stat is `Events left` (today's timed events not ended yet).

- [ ] Step 1: tests: a day has exactly `{date, events}`; layout places only events; Stats shows Events left. Step 2: fail. Step 3: implement (Calendar's right column keeps Next event and Event; Today's 06 Free time goes and later sections renumber). Step 4: `make test`, `make lint`, `npx tsc -b`.
- [ ] Step 5: commit `B1: drop free time from the Calendar, Today and Stats`.

### Task 6: B7 — Calendar Week or Month

**Files:**
- Modify: `backend/waypoint/calendar.py` (`week(..., days=7)`, route `days: int = Query(7, ge=1, le=42)`), `frontend/src/api.ts` (`getWeek(start, days?)`), `frontend/src/pages/Calendar.tsx`, `frontend/src/pages/calendar.css`
- Create: `frontend/src/calendar/month.ts`, `frontend/src/calendar/month.test.ts`, `frontend/src/pages/MonthGrid.tsx`
- Test: `backend/tests/test_calendar.py`

**Interfaces:**
- Produces: `monthStart(d: Date, offset: number): string` (YYYY-MM-01); `monthGrid(month: string): string[]` (Mondays from the week holding the 1st to the week holding the last day: 35 or 42 dates); `chips(day: CalDay, max: number): { shown: CalEvent[]; more: number }` (all-day first, then timed by start; cancelled dropped); `monthLabel(month: string): string` ("December 2026").

- [ ] Step 1: tests: `/api/calendar/week?start=…&days=42` returns 42 days; 43 is 422; `monthGrid('2026-12')` has 35 dates from 2026-11-30; `monthGrid('2026-08')` has 42; `chips` with 5 events and max 3 → 3 shown, more 2.
- [ ] Step 2: fail. Step 3: implement. Calendar: Week | Month chips (W, M keys); ← → move a week or a month; This week / This month. Month cells: day number (today inverted), up to 3 chips (all-day as a filled bar, timed as `09:00 Title`), `+N more`; a click on a chip or `+N more` shows that day's events in the right column (Day section); a click on the day number opens that week. Days outside the month are dim.
- [ ] Step 4: pass, `make test`, `npx tsc -b`. Step 5: commit `B7: the Calendar opens by week or by month`.

### Task 7: D1 — a to do reads "title -> Due Fri 12.11", due colored by theme

**Files:**
- Modify: `frontend/src/tasks/labels.ts`, `frontend/src/tasks/parse.ts`, `frontend/src/theme.css`, `frontend/src/themes.ts` (REQUIRED_VARS adds `due`), `frontend/src/frame.css` (`.due`, Orbital flash), `frontend/src/pages/{Today,Workspaces,Notes}.tsx`
- Create: `frontend/src/tasks/DueLine.tsx`
- Test: `frontend/src/tasks/labels.test.ts`, `frontend/src/tasks/parse.test.ts`, `frontend/src/theme.test.ts`

**Interfaces:**
- Produces: `dueText(due: string): string` → `Due Fri 12.11`; `taskMeta` no longer carries the due day (box and length only); `DueLine({ title, due })` draws `title -> Due Fri 12.11` with the date in `.due`; parse accepts `due fri` and `-> fri` at the end (the word is dropped from the title).
- Theme `--due`: mono `#ff3b3b`, ice `#ff7ac8`, arasaka `#ffd400`, orbital `#ff4747` with `.th-orbital .due { animation: due-flash 1s steps(2, start) infinite }` (off under prefers-reduced-motion).

- [ ] Step 1: tests: `dueText('2026-12-11') === 'Due Fri 12.11'`; `taskMeta` without due; `parseTask('Pset 8 due fri')` → title `Pset 8`, due next Friday; `'Pset 8 -> 12.11'` same with Dec 11; every theme defines `--due` and mono's is red, arasaka's yellow, ice's pink.
- [ ] Step 2: fail. Step 3: implement; Today, Workspaces and Notes' This week draw `DueLine`; the add field's placeholder reads `Pset 8 fri` and its preview `→ Pset 8 -> Due Fri 12.11 · INT`.
- [ ] Step 4: `make test`, `npx tsc -b`. Step 5: commit `D1: a to do reads "title -> Due Fri 12.11" in the theme's due color`.

### Task 8: I4 — each box's to dos are written into its Notes page

**Files:**
- Create: `backend/waypoint/todo_pages.py`, `backend/tests/test_todo_pages.py`
- Modify: `backend/waypoint/tasks.py` (after create, update, delete), `backend/waypoint/nodes.py` (after create, rename), `backend/waypoint/app.py` (sync all at startup, notes on), `backend/waypoint/demo.py`

**Interfaces:**
- Produces: `page_path(name: str) -> str` (`boxes/<safe name>.md`, letters, digits, space, `_ . -` kept, others `-`, trimmed to 60, `box` if empty; no box → `boxes/Unsorted.md`); `due_text(due: str) -> str` (same as the frontend's `dueText`); `block(tasks: list[dict]) -> str`; `merge(text: str, title: str, block: str) -> str`; `sync_box(conn, notes: Notes, node_id: int | None) -> bool` (True when the page changed); `sync_all(conn, notes) -> int`.
- Block format, between `<!-- waypoint:todos -->` and `<!-- /waypoint:todos -->`: open to dos by due (none last) then those done in the last 7 days, each `- [ ] Pset 8 -> Due Fri 12.11` or `- [x] …`; a new page starts `# <Box>` and a line saying Waypoint keeps the list between the markers.

- [ ] Step 1: tests `test_block_lists_open_then_recent_done`, `test_page_name_is_safe`, `test_my_text_outside_the_block_stays`, `test_a_new_page_gets_a_title`, `test_creating_a_task_writes_its_box_page` (through the API), `test_renaming_a_box_moves_its_page`, `test_unchanged_page_is_not_rewritten`.
- [ ] Step 2: fail. Step 3: implement (writes through `Notes.write` with the page's current version, so an edit in progress gets "changed outside"); errors are logged without names. Step 4: pass, `make test`.
- [ ] Step 5: commit `I4: each box's to dos are written into its Notes page`.

### Task 9: N1 — the Workspaces page is a board of draggable, resizable boxes

**Files:**
- Modify: `backend/waypoint/db.py` (migration 15: `nodes` gains `x, y, w, h` INTEGER NULL), `backend/waypoint/nodes.py` (`PUT /api/nodes/{id}/place`), `backend/waypoint/workspaces.py` (list carries x, y, w, h), `frontend/src/api.ts`, `frontend/src/pages/Workspaces.tsx`, `frontend/src/pages/workspaces.css`
- Create: `frontend/src/workspaces/board.ts`, `frontend/src/workspaces/board.test.ts`, `frontend/src/pages/WorkspaceCard.tsx`, `frontend/src/pages/WorkspacePanel.tsx`
- Test: `backend/tests/test_nodes.py`, `backend/tests/test_workspaces.py`

**Interfaces:**
- Produces (backend): `PlaceIn {x: 0..20000, y: 0..20000, w: 250..2000, h: 175..2000}`; `PUT /api/nodes/{id}/place` → the node with its place; 404 for no box.
- Produces (frontend): `GRID = 25`, `MIN = {w: 250, h: 175}`, `SIZE = {w: 350, h: 300}`; `snap(n: number): number`; `placeAll(boxes: {id: number; x: number|null; y: number|null; w: number|null; h: number|null}[], width: number): Map<number, Rect>` (placed ones as saved; the rest into the first free 25-px spot, row by row, 25 px apart); `moved(r: Rect, dx: number, dy: number): Rect` and `resized(r: Rect, dx: number, dy: number): Rect` (snapped, clamped to x, y ≥ 0 and the minimum size); `boardSize(rects: Rect[], view: {w, h}): {w, h}` (content plus 400 px, at least the view).
- Page: the board (flex 1) with `+ New workspace` and the cards; a card's header drags it, its corner resizes it, each saved on release; a card shows the state, its windows (OPEN, HIDDEN, CLOSED; a click focuses or reopens), its to dos (`DueLine`) and its own add field; a click selects it. The right panel (320 px) holds the selected workspace: Open all, Close… (note), Save tabs, Add last window, Rename, Delete (asks once more), Left off, Tabs with park modes, Last opened/closed. The Map stays auto-arranged.

- [ ] Step 1: tests: place saved and listed; out-of-range 422; vitest `snap`, `placeAll` (no overlap, saved kept), `moved` clamps at the edge, `resized` keeps a minimum size, `boardSize`.
- [ ] Step 2: fail. Step 3: implement. Step 4: `make test`, `make lint`, `npx tsc -b`.
- [ ] Step 5: commit `N1: Workspaces is a board of boxes you drag and resize`.

### Task 10: G7 — the Internships workspace keeps Check zero2sudo, not the pipeline; G3 — Today drops the AP section

**Files:**
- Create: `frontend/src/pages/StoryCheck.tsx`
- Modify: `frontend/src/pages/WorkspacePanel.tsx`, `frontend/src/pages/Today.tsx`, `backend/waypoint/today.py` (AP keys go), tests
- Delete: `frontend/src/pages/Pipeline.tsx` and the pipeline-only parts of `frontend/src/internships/labels.ts`

**Interfaces:**
- Produces: `StoryCheck({ shown })`: Check zero2sudo, the last check's line, Suggested with Skip; Add is off with the note "Adding to your spreadsheet waits for its link (G2)".

- [ ] Step 1: tests: `/api/today` has no `applications` key; the internships labels tests keep only what StoryCheck uses. Step 2: fail. Step 3: implement. Step 4: `make test`, `npx tsc -b`.
- [ ] Step 5: commits `G7: the Internships workspace keeps Check zero2sudo, not the pipeline` and `G3: Today drops the internship deadlines section`.

### Task 11: K13 — the Gemini hint wraps; visual check of every changed page

- [ ] Step 1: `make build`; demo on 8797; /browse screenshots of Map, Workspaces (drag one card, resize one), Calendar Week and Month, Today, Inbox, Models, Notes (a box page) in Mono and Orbital.
- [ ] Step 2: fix what the screenshots show (the Gemini note wraps inside its row). Commit `K13: the Gemini setup hint wraps inside its row` (Tested: screenshot).

### Task 12: docs

- [ ] features.md (N1, N5 built; B7, I4 new and built; B1 free time cut; O2 rules cut; G1 pipeline cut; G2 note: found roles go to the sheet once linked), decisions.md 2026-12-07, AGENTS.md (Workspaces board, Primary only, Month view, box pages), plan-email-calendar.md. Commit `docs: M14 board, closed windows, Month view and box pages`.

---

## Added 2026-12-07 (the user's second message). Tasks 11 and 12 run after these.

Also asked: "delete any emails that aren't from the primary inbox": Task 3's migration 13 does it in Waypoint (the next full sync drops them from SQLite); nothing is deleted in Gmail, whose scope stays read-only.

### Task 13: K7 — Notes sits next to Workspaces in the nav
- [ ] `PAGES` order: Map, Today, Workspaces, Notes, Inbox, Calendar, Prep, Models (test in `pages.test.ts` first). Commit `K7: Notes sits next to Workspaces in the nav`.

### Task 14: K11 — the Tokens panel says what its bars mean, with room to breathe
- [ ] Same ASCII style. Labels: "Tokens per day" over the chart, "By job · <range>" over the job bars, each job's bar is its share of the range with a `%` beside the tokens, the picked day's jobs one per line, the cap line spelled out ("Daily cap 300K · busiest day 8% of it · API $0.000"). More space: 10-12 px between parts, 20 px rows. Tests in `tokens.test.ts` for the new `jobBars` (share %) and `capLine` wording. Commit `K11: the Tokens panel labels its bars and spaces them out`.

### Task 15: O12 — Stats shows to dos as done/total
- [ ] `Done` reads `2/5` with `today` under it: done today over done today plus open ones due today or earlier. `/api/today` already has `done_today` and the open list with due dates; test in `stats.test.ts`. Commit `O12: Stats shows to dos done today out of today's`.

### Task 16: K8 — account states in neon teal
- [ ] `--teal: #2ff3e0` (all themes, a fixed neon). READY in teal with a soft glow; the other states (NO KEY, NOT RUNNING, NOT SET UP, cooldowns) in teal at 60%. Commit `K8: account states in neon teal`.

### Task 17: B1 — 12-hour times
- [ ] `clock()` gives `9:05 AM` (tests in `time.test.ts` or `views.test.ts` first); the Calendar and Today hour lines read `8 AM`…`10 PM`; event times `9:00–10:30 AM`; the footer and mail times follow. Commit `B1: 12-hour times in the Calendar, Today and the footer`.

### Task 18: P10 (new) — guided search in the bottom bar
- [ ] The Map's Search panel (08) and its Control toggle go. The footer gets a search field: focus or ⌘K opens the palette docked above the footer. Step 1 lists the tabs to search (Workspaces, Windows, Chrome tabs, To dos, Inbox, Calendar, Notes, Prep, Commands), each with what it searches; typing filters them, Enter or Tab picks one and it shows as `[Inbox ▸]` before the field. Step 2 searches only that tab; Backspace on an empty field drops the tab. Typing without a tab searches everything, with "Search in <tab>" rows first. New providers: `calendar` (events 2 weeks back to 6 ahead, Enter opens that week with the event picked) and `notes` (page names, Enter opens the page). Pure logic in `search/guided.ts` (`GUIDE_TABS`, `tabsFor(query)`, `providersFor(tab)`), tested first. Commit `P10: guided search in the bottom bar: pick a tab, then search it`.

### Task 19: O11 — click the wordmark to hide or show it; no LED
- [ ] `Wordmark = 'full' | 'w'`; a stored `led` or `ascii` reads as `full`; a click toggles; hidden shows only the W (the logo's first 6 columns) and the header cell shrinks. Control [+] offers Full / W only. Tests in `control.test.ts`. Commit `O11: click the wordmark to hide it to its W; no LED look`.

### Task 20: K7 — closing Waypoint minimizes it; O1 — sync pauses while it is minimized
- [ ] Swift: the close button leaves full screen first when needed, then minimizes to the Dock (no black Space left behind); restoring goes back to full screen if it was. Link rule tested in `LinkTests.swift`. Commit `K7: closing Waypoint minimizes it to the Dock`.
- [ ] Backend: `POST /api/google/sync/pause {paused: bool}` (memory only; a restart clears it); the 3-minute loop skips while paused; resuming syncs at once if the last sync is over a minute old; `/api/google/status` shows `paused`. The app's page (`?shell=app` only, never the popup) pauses on visibilitychange→hidden and resumes on visible and on pagehide. Tests in `test_sync.py` and a vitest for the shell rule. Commit `O1: sync pauses while Waypoint is minimized`.
