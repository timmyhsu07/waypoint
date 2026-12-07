# M13 Control [+] and Notes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Control [+] menu with the Map's six right panels and every setting it lists, the footer timer, and the Notes page, all working on real data.

**Architecture:** Settings live in the existing `settings` table through `PUT /api/settings/{key}`; pure TypeScript modules decide every value the UI shows (tested with vitest) and thin React components draw them. New backend pieces: a notes store over markdown files in `<data dir>/notes` (its own local git repo), three read endpoints for the panels, and an in-memory Spotify state that Hammerspoon pushes. Spotify controls and the timer's notification go from Waypoint.app to Hammerspoon over the M11 channel (the distributed notification `com.timhsu.waypoint.shell`), so no port opens.

**Tech Stack:** FastAPI + SQLite (uv, pytest), React + TypeScript (vitest, oxlint), Swift (`app/`, swiftc), Hammerspoon Lua, git CLI.

**Spec:** docs/features.md (I1, I2, K11, O6, O10, O11, O12, O14); docs/design-brief.md (Header, Right panels, Footer, section 7 theme table, section 9 Notes row); docs/decisions.md 2026-12-05 "Final themes" and 2026-12-06 "Spotify on the Map"; drafts proposed-designs/canvas/Terminal.dc.html (menu, panels, footer, theme blocks) and T-Notes.dc.html. The user opted out of questions on 2026-12-06 ("fix everything and just dive in"); the calls this plan makes go to decisions.md as rulings.

## Global Constraints

- Every listening socket binds 127.0.0.1; no new port (Spotify and the timer use the M11 notification channel).
- No GET or HEAD route changes state (this week's page is created by `POST /api/notes/week`).
- Never log or print note text, page names, track names, to do titles; checks print counts only.
- Spotify state is kept in memory only, never in SQLite or a log.
- Notes live in `<data dir>/notes` (the data dir already refuses cloud-synced folders); a local git repo, no remote.
- Zero model calls in this milestone.
- No new npm or Python dependency. The markdown preview is built by hand as React elements, never `innerHTML`.
- Settings keys match `^[a-z][a-z0-9_]{0,39}$`, values at most 10,000 bytes (existing `PUT /api/settings/{key}`).
- Themes: Mono (default), Ice, Arasaka, Orbital, in that order; colors copied verbatim from the `.th-*` blocks of proposed-designs/canvas/Terminal.dc.html.
- Setting defaults (draft `SETDEF` and `panels`): wordmark ASCII, timer shown, scanlines on, glow on; panels Stats, Tokens, Search, Now playing on, Status and Log off.
- Right column 310 px, shown only when at least one panel is on. Panel numbers: 06 Stats, 07 Tokens, 08 Search, 09 Now playing, 10 Status, 11 Log.
- Timer default 25 minutes. Spotify progress bar 22 cells of `█` and `░`.
- House style: TS single quotes, no semicolons, 120 columns (prettier only on new files with `--no-semi --single-quote --print-width 120 --trailing-comma all`); Python ruff, line length 110.
- One feature ID per commit; title `<ID>: <what>` under 73 characters; body 3-8 lines with a `Tested:` line; no AI attribution.

## Review Focus

1. A note changed outside Waypoint (VS Code, git) while open: the save is refused, the page says so and offers Reload; nothing is overwritten. Pinned in Task 8 (`test_save_refuses_a_stale_base`).
2. A page path with `..`, a leading `/`, a backslash, a symlink leaving the folder, or no `.md`: refused, nothing read or written outside the notes folder. Pinned in Task 8 (`test_paths_outside_the_folder_are_refused`, `test_a_symlink_out_of_the_folder_is_refused`).
3. A colorway saved before this milestone (`scarlet`, `tokyo`) or garbage: Scarlet becomes Arasaka, anything else unknown becomes Mono, never a blank page. Pinned in Task 1 (`themeFrom maps old names`).
4. A partial or broken `panels` setting (old JSON, missing keys, strings): each missing or bad key takes its default. Pinned in Task 2 (`lookFrom fills a partial panels setting`).
5. A timer that was running when the app quit: on load it resumes from its end time, or shows done if that passed; never a negative time. Pinned in Task 7 (`timerFrom ends a timer that passed while closed`).
6. No git on PATH, or a commit that fails: notes still save and the page says "not in git". Pinned in Task 8 (`test_saves_work_without_git`).

---

### Task 1: The final four themes (O12)

**Files:**
- Modify: `frontend/src/themes.ts`, `frontend/src/theme.css` (replace the four `.th-*` blocks), `frontend/src/theme.test.ts`, `frontend/src/providers/commands.test.ts:40`, `frontend/src/App.tsx`, `frontend/src/SwitcherApp.tsx`

**Interfaces:**
- Produces: `THEMES = [{id:'mono',label:'Mono'},{id:'ice',label:'Ice'},{id:'arasaka',label:'Arasaka'},{id:'orbital',label:'Orbital'}]`, `DEFAULT_THEME = 'mono'`, `themeFrom(v: unknown): ThemeId`; `REQUIRED_VARS` unchanged.

- [ ] **Step 1: Failing tests** in `theme.test.ts`: `the four themes are Mono, Ice, Arasaka, Orbital` (labels in order); `mono is the default`; `themeFrom maps old names` (`'scarlet'`→`'arasaka'`, `'tokyo'`→`'mono'`, `42`→`'mono'`, `'ice'`→`'ice'`); `every theme block defines every required var` (existing test, now over the new ids); `mono matches the design brief` (`--bg #0a0a0a`, `--accent #ffffff`, `--rule #5a5a5a`); `arasaka matches the design brief` (`--rule #e34c52`, `--inv-bg #e34c52`). Update `commands.test.ts` to expect `['Theme: Mono', 'Theme: Ice', 'Theme: Arasaka', 'Theme: Orbital']`.
- [ ] **Step 2:** `cd frontend && npx vitest run src/theme.test.ts src/providers/commands.test.ts` → FAIL (labels, default, `themeFrom` missing).
- [ ] **Step 3:** Copy the `.th-mono`, `.th-ice`, `.th-arasaka`, `.th-orbital` blocks verbatim from Terminal.dc.html into `theme.css` (keep the file's header comment, now naming Terminal.dc.html). In `themes.ts` add `themeFrom`; App and SwitcherApp read the saved colorway with `themeFrom(s.colorway)` instead of `isThemeId`.
- [ ] **Step 4:** Same vitest command → PASS; `npm run build` clean.
- [ ] **Step 5: Commit** `O12: the final four themes, Mono by default`.

### Task 2: Control [+] and its settings (O12, O11)

**Files:**
- Create: `frontend/src/control.ts`, `frontend/src/control.test.ts`, `frontend/src/Control.tsx`, `frontend/src/useLook.ts`
- Modify: `frontend/src/Frame.tsx`, `frontend/src/frame.css`, `frontend/src/App.tsx`

**Interfaces:**
- Consumes: `ThemeId`, `themeFrom`, `DEFAULT_THEME` (Task 1).
- Produces:
  - `type PanelId = 'stats' | 'tokens' | 'search' | 'music' | 'status' | 'log'`; `PANELS: { id: PanelId; ix: string; label: string }[]` in order 06-11 (`music` labeled `Now playing`).
  - `type Panels = Record<PanelId, boolean>`; `type Wordmark = 'ascii' | 'led'`.
  - `type Look = { theme: ThemeId; wordmark: Wordmark; timerShown: boolean; scanlines: boolean; glow: boolean; panels: Panels }`; `DEFAULT_LOOK`.
  - `LOOK_KEYS: Record<keyof Look, string>` = `{theme:'colorway', wordmark:'wordmark', timerShown:'timer_shown', scanlines:'scanlines', glow:'glow', panels:'panels'}`.
  - `lookFrom(settings: Record<string, unknown>): Look`, `anyPanel(p: Panels): boolean`, `allPanels(on: boolean): Panels`, `rootClass(look: Look): string` (`'th-mono fx-glow'` style).
  - `useLook(): { look: Look; change: (patch: Partial<Look>) => void; reset: () => void }` — loads `getSettings()` once, `change` sets state and `putSetting` for each changed key, `reset` puts every default.
  - `Frame` gains props `look: Look`, `onLook: (patch: Partial<Look>) => void`, `onReset: () => void`, `timer?: ReactNode` (Task 7 fills it).

- [ ] **Step 1: Failing tests** in `control.test.ts`: `defaults match the draft` (`DEFAULT_LOOK` equals theme mono, wordmark ascii, timerShown/scanlines/glow true, panels stats/tokens/search/music true and status/log false); `lookFrom reads every key` (all six keys set to non-defaults come back); `lookFrom fills a partial panels setting` (`{panels: {log: true, stats: 'yes'}}` → log true, stats true (default), others default); `lookFrom ignores garbage` (`{wordmark: 'neon', glow: 1}` → defaults); `anyPanel is false only when every panel is off`; `allPanels sets every panel`; `rootClass adds fx-glow only when glow is on`.
- [ ] **Step 2:** `npx vitest run src/control.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement `control.ts` and `useLook.ts`. `Control.tsx` draws the draft's dropdown (`.ctlbtn` button `Control [+]`/`[-]` at the header's far right after a `.vsep`; `.ctl` panel: `// panels on the right` with show all / hide all, six `.crow` rows with the draft's SVG icons and `[X]`/`[ ]`; `// settings`: Theme `[MONO] [ICE] [ARASAKA] [ORBITAL]`, Wordmark `[ASCII] [LED]`, Timer `[SHOWN]`/`[HIDDEN]`, Scanlines and Glow `[ON]`/`[OFF]`, footer `saved on this Mac · reset`). Esc or a click outside closes it. Copy `.ctlbtn`, `.ctl`, `.crow`, `.opt`, `.srow`, `.cm`, `.note`, `.ic` rules from the draft into `frame.css`. `Frame` puts `rootClass(look)` on the root, renders `.scan` only when `look.scanlines`, and shows the LED wordmark (`<button class="big" style="font-size:50px;text-transform:uppercase">Waypoint</button>`) when `wordmark === 'led'`; a click on either wordmark flips it (O11). App replaces its own theme state with `useLook()`; the palette's theme command calls `change({ theme })`.
- [ ] **Step 4:** `npx vitest run` → all PASS; `npm run build` clean.
- [ ] **Step 5: Commits** `O12: Control [+] with panel switches and settings` (control.ts, Control.tsx, useLook.ts, Frame scanlines/glow, App), then `O11: click the wordmark to switch ASCII and LED` (the wordmark part of Frame, its test `wordmark flips between ascii and led` on a `nextWordmark(w)` helper in control.ts).

### Task 3: The Map's right column: Stats, Search, Log (O12)

**Files:**
- Create: `backend/waypoint/status.py`, `backend/tests/test_status.py`, `frontend/src/panels/stats.ts`, `frontend/src/panels/search.ts`, `frontend/src/panels/log.ts` (+ `.test.ts` each), `frontend/src/panels/RightColumn.tsx`, `frontend/src/panels/panels.css`
- Modify: `backend/waypoint/app.py` (include `status.router`), `frontend/src/api.ts`, `frontend/src/pages/Map.tsx`, `frontend/src/App.tsx`

**Interfaces:**
- Consumes: `Look.panels`, `PANELS`, `onLook` (Task 2).
- Produces:
  - Backend `GET /api/runs?limit=6` (`limit` 1-20) → `{runs: [{ts, job, feature_id, model, tokens, result, error, ok}]}`, newest first, every row of `runs` (syncs included). `result` and `error` are the run log's own texts (already safe to log).
  - `RightColumn` props: `{ panels: Panels; onHide: (id: PanelId) => void; active: boolean; shown: number; onOpenBox: (view: View) => void }`; each panel section uses `SectionHead` with `ix`, title, meta and a `✕` that calls `onHide`.
  - `statRows(today: Today, tokensToday: number, now: Date): { k: string; v: string; u: string }[]` → `Free time` (`span(freeMinutes(freeLeft(...)))`, unit `left`), `Done` (`done_today`, `today`), `Inbox` (`needs_reply`, `reply`), `Tokens` (`(tokens/1000).toFixed(1)`, `K`).
  - `searchHits(q: string, data: { nodes: NodeRow[]; tasks: Task[]; windows: WindowRow[] }): Hit[]`, `Hit = { kind: 'BOX' | 'TO DO' | 'WIN'; key: string; label: string; node?: number; wid?: number; space?: number | null }`, at most 8, fuzzy `score` from `search/fuzzy`.
  - `logRows(runs: RunLogRow[], tz?): { t: string; a: string; m: string }[]` (time HH:MM, job word in caps — `sync_gmail`→`SYNC` with m `GMAIL · <result>`, `triage`→`TRIAGE`, others the job name — and the error or result).
  - `api.ts`: `getRuns(limit = 6): Promise<RunLogRow[]>`.

- [ ] **Step 1: Failing tests.** `test_status.py`: `test_runs_newest_first_and_capped` (log 8 runs with `log_run`, `GET /api/runs?limit=6` → 6 rows, newest first); `test_runs_limit_is_bounded` (`limit=0` and `limit=21` → 422). Vitest: `statRows reads free time, done, replies and tokens`; `searchHits finds boxes, to dos and windows` and `searchHits is empty for an empty query`; `logRows names syncs and model calls` (`sync_gmail` ok → `SYNC` / `GMAIL · 3 threads changed`; a failed `triage` → `TRIAGE` / its error).
- [ ] **Step 2:** `cd backend && uv run pytest -q tests/test_status.py`; `cd frontend && npx vitest run src/panels` → FAIL.
- [ ] **Step 3:** Implement. The Map page becomes a row: the map area then `RightColumn` (flex `0 0 310px`, `overflow-y: auto`), rendered only when `anyPanel(look.panels)`; App passes `look.panels` and `onHide={(id) => change({ panels: { ...look.panels, [id]: false } })}`. Search: Enter on the input picks the first hit (box → `onOpenBox`, to do → Today page, window → `post({type:'focus', ...})`) or, with no hit, adds the query as a to do through `parseTask` + `createTask`; Esc clears. Log reloads on each show and every 30 s while the Map is shown. Tokens, Now playing and Status render placeholders until Tasks 4-6.
- [ ] **Step 4:** Both commands → PASS; `make test` green.
- [ ] **Step 5: Commit** `O12: the Map's right column with Stats, Search and Log`.

### Task 4: Tokens panel (K11)

**Files:**
- Modify: `backend/waypoint/runlog.py`, `backend/waypoint/llm/accounts.py`, `backend/tests/test_runlog.py`, `backend/tests/test_accounts.py`, `frontend/src/api.ts`, `frontend/src/panels/RightColumn.tsx`
- Create: `frontend/src/panels/tokens.ts`, `frontend/src/panels/tokens.test.ts`, `frontend/src/panels/Tokens.tsx`

**Interfaces:**
- Produces:
  - `usage_by_day(conn, days: list[date]) -> list[dict]` in runlog.py: per local day `{date: 'YYYY-MM-DD', tokens: int, api_usd: float, jobs: {job: tokens}}` (tokens = in + out + cache read + cache write, model calls only: `call_id IS NOT NULL`).
  - `GET /api/models/usage?days=14` (`days` ∈ {7, 14, 30}, else 422) → `{days: [...oldest first, today last], cap: daily_token_cap, api_daily_usd_cap}`.
  - `tokenChart(days: UsageDay[], rows = 6): { top: number; cols: { cells: string[]; aria: string }[] }` — each column 6 rows of eighth blocks (`' ▁▂▃▄▅▆▇█'`), `top` the max rounded up to a whole K; `dayLine(d: UsageDay): string` (`MON 12.01 · 4.2K tokens · Pro $0.00` or `API $0.012`); `jobBars(days: UsageDay[], width = 14): { name: string; bar: string; v: string }[]` sorted by tokens; `capLine(days, cap, apiCap): string` (`Cap 300K/day · peak 12% · API $0.000`).
  - `api.ts`: `getUsage(days: 7 | 14 | 30): Promise<Usage>`.

- [ ] **Step 1: Failing tests.** pytest `test_usage_groups_by_local_day_and_job` (runs on two days, two jobs; syncs without `call_id` left out); `test_usage_days_must_be_7_14_or_30`. Vitest: `tokenChart scales to the busiest day` (a day at `top` fills all 6 rows with `█`; a zero day is all spaces); `dayLine says Pro or API`; `jobBars sorts by tokens`; `capLine gives the peak share of the cap`.
- [ ] **Step 2:** Run both → FAIL.
- [ ] **Step 3:** Implement; the panel has `[7D] [14D] [30D]` (default 14), the chart (today's column in `--today`, the picked one `.sel`), click a day for its line, per-job bars over the range, the cap line. Reloads on each show.
- [ ] **Step 4:** PASS; `make test` green.
- [ ] **Step 5: Commit** `K11: Tokens panel with tokens per day, by job and against the cap`.

### Task 5: Status panel (O6)

**Files:**
- Modify: `backend/waypoint/status.py`, `backend/waypoint/windows.py` (`put_windows` sets `request.app.state.windows_pushed_ms`), `backend/waypoint/app.py` (`app.state.windows_pushed_ms = None`), `backend/tests/test_status.py`, `frontend/src/api.ts`, `frontend/src/panels/RightColumn.tsx`
- Create: `frontend/src/panels/status.ts`, `frontend/src/panels/status.test.ts`

**Interfaces:**
- Produces:
  - `GET /api/status` → `{google: {connected, last_sync, last_error, syncing}, windows: {count, pushed_ms}, extension: {connected}, model: {ok: bool, text: str}}`. `model` reads `llm.status()`: ok when Claude Pro is connected with no cooldown; text `Claude Pro` / its cooldown's `text` / `No model` when none connected.
  - `statusRows(s: Status, now: number): { id: 'gmail' | 'calendar' | 'windows' | 'chrome' | 'model'; label: string; val: string; down: boolean }[]` — Gmail and Calendar `SYNC 2M` from `last_sync` (or `NOT CONNECTED`, or the error, down), Windows `<count> · 1M` from `pushed_ms` (down when over 10 minutes or never), Chrome `CONNECTED`/`OFF` (down), Model ok text or cooldown (down). `statusMeta(rows): string` → `all ok` or `<n> down`.
  - A row click: Gmail → Inbox, Calendar → Calendar, Windows → `post({type:'sweep'})`, Chrome → nothing, Model → Models.

- [ ] **Step 1: Failing tests.** pytest `test_status_reports_each_part` (fresh app: google not connected, windows count 0 and `pushed_ms` None, extension off, model fields present); `test_a_window_push_sets_pushed_ms` (PUT `/api/windows` then GET `/api/status` → `pushed_ms` not None). Vitest: `statusRows says how old each sync is`, `statusRows marks stale windows down`, `statusMeta counts what is down`.
- [ ] **Step 2:** → FAIL. **Step 3:** Implement; the panel reloads on each show and every 30 s while shown. **Step 4:** → PASS, `make test` green.
- [ ] **Step 5: Commit** `O6: Status panel for Gmail, Calendar, windows, Chrome and the model`.

### Task 6: Now playing (O14)

**Files:**
- Create: `backend/waypoint/spotify.py`, `backend/tests/test_spotify.py`, `hammerspoon/waypoint/spotify.lua`, `frontend/src/panels/spotify.ts`, `frontend/src/panels/spotify.test.ts`, `frontend/src/panels/NowPlaying.tsx`
- Modify: `backend/waypoint/app.py`, `app/Sources/Link.swift`, `app/Tests/LinkTests.swift`, `hammerspoon/waypoint/app.lua`, `hammerspoon/init.lua`, `frontend/src/shell.ts`, `frontend/src/api.ts`, `frontend/src/panels/RightColumn.tsx`

**Interfaces:**
- Produces:
  - Backend `PUT /api/spotify` body `{installed: bool, state: 'playing'|'paused'|'closed', title?, artist?, album? (each ≤ 300 chars), position_s?: float ≥ 0, duration_s?: float ≥ 0}` → stores it with `at_ms` in `app.state.spotify` (memory only). `GET /api/spotify` → the state plus `at_ms`, or `{state: 'unknown'}` before the first push. Never logged.
  - Shell message `{ type: 'spotify'; action: 'toggle' | 'next' | 'prev' | 'open' | 'refresh' }`. Link.swift `classify` relays `{"type":"spotify","action":a}` only for those five actions.
  - app.lua: `spotify` messages skip the window check and call `waypoint.spotify.control(action)`.
  - spotify.lua: `M.start()` watches `com.spotify.client.PlaybackStateChanged` (`hs.distributednotifications`) and Spotify quitting (`hs.application.watcher`), pushing state from the notification's userInfo (`Player State`, `Name`, `Artist`, `Album`, `Playback Position` seconds, `Duration` ms); `M.refresh()` reads through `hs.spotify` (or pushes `closed` when Spotify isn't running, `installed` from `hs.application.pathForBundleID('com.spotify.client')`); `M.control(action)`: toggle `hs.spotify.playpause()`, next `hs.spotify.next()`, prev `setPosition(0)` when over 3 s in else `previous()`, open `hs.application.launchOrFocus('Spotify')`, then `refresh` after 0.3 s. Nothing is logged but the action name.
  - `progress(pos: number, dur: number, width = 22): string` (`█` × round(pos/dur × 22) then `░`), `mmss(s: number): string`, `positionNow(st: SpotifyState, nowMs: number): number` (adds elapsed time while playing, capped at the duration), `spotifyMeta(st): string` (`playing`, `paused`, `closed`, `not found`).

- [ ] **Step 1: Failing tests.** pytest `test_spotify_is_unknown_until_pushed`, `test_a_push_is_read_back`, `test_long_fields_are_refused` (301-char title → 422). Swift `LinkTests`: spotify relays each of the five actions; spotify with `action: 'rm'` or none → ignore. Vitest: `progress fills 22 cells`, `positionNow ticks while playing and stops at the end`, `positionNow holds while paused`, `spotifyMeta names each state`.
- [ ] **Step 2:** `uv run pytest -q tests/test_spotify.py`; `make app-test`; `npx vitest run src/panels/spotify.test.ts` → FAIL.
- [ ] **Step 3:** Implement. The panel polls `GET /api/spotify` every 3 s while the Map is shown and the panel is on, ticks the line every second, and posts `refresh` once when the state is `unknown`. Closed → `Spotify is closed` + Open Spotify ›; not installed → `Spotify not found` only.
- [ ] **Step 4:** All three → PASS; `make test` green.
- [ ] **Step 5: Commit** `O14: Now playing panel for Spotify`.

### Task 7: Footer timer (O10)

**Files:**
- Create: `frontend/src/timer.ts`, `frontend/src/timer.test.ts`, `frontend/src/Timer.tsx`
- Modify: `frontend/src/App.tsx`, `frontend/src/Frame.tsx`, `frontend/src/ui.ts`, `frontend/src/shell.ts`, `frontend/src/providers/tasks.ts`, `frontend/src/providers/tasks.test.ts`, `app/Sources/Link.swift`, `app/Tests/LinkTests.swift`, `hammerspoon/waypoint/app.lua`

**Interfaces:**
- Consumes: `Frame`'s `timer` slot and `look.timerShown` (Task 2).
- Produces:
  - `FOCUS_S = 1500`; `type Timer = { state: 'idle' | 'running' | 'paused' | 'done'; ends_ms: number | null; left_s: number; task: { id: number; title: string } | null }`; `IDLE: Timer`.
  - `timerFrom(v: unknown, nowMs: number): Timer` (validates the saved setting; a running timer whose `ends_ms` passed comes back `done` with `left_s` 0); `start(t, nowMs, task?)`, `pause(t, nowMs)`, `reset(t)` (keeps the task), `tick(t, nowMs)` (running and past its end → `done`), `leftS(t, nowMs): number` (never below 0), `buttonLabel(t): 'Start' | 'Pause' | 'Resume'`, `clockText(s: number): string` (`MM:SS`).
  - Settings key `timer`. UI event `{ type: 'timer'; task: { id: number; title: string } }`. Shell message `{ type: 'timer'; ends_ms: number | null }`; Link.swift relays `{"type":"timer","ends_ms":n}` for a whole `ends_ms` within the next 24 h and `{"type":"timer"}` (cancel) for null; app.lua keeps one `hs.timer` that sends `hs.notify` `Focus timer done` at that time, and a cancel stops it.
  - Palette to do action `{ id: 'timer', label: 'Start timer', key: 'S' }` emitting the UI event.

- [ ] **Step 1: Failing tests.** Vitest: `start runs 25 minutes`; `pause keeps what is left and resume continues`; `reset goes back to 25 minutes and keeps the task`; `tick ends a running timer at zero`; `timerFrom ends a timer that passed while closed`; `timerFrom rejects garbage`; `clockText pads minutes and seconds`; `a to do offers Start timer` (tasks provider). Swift: timer relays a whole `ends_ms`, drops a fraction or one over 24 h ahead, relays a cancel for null.
- [ ] **Step 2:** → FAIL. **Step 3:** Implement; the footer cell (draft `.fc inv`: `Timer`, `MM:SS`, task or `FOCUS`, Start/Pause/Resume, Reset) shows when `look.timerShown`; each change saves `timer` and posts the end time (or null); a tick each second while running; at done the status line says `Timer done` and the cell reads `00:00` until Reset. **Step 4:** → PASS, `make test` green.
- [ ] **Step 5: Commit** `O10: footer timer with a notification when it ends`.

### Task 8: Notes pages (I1)

**Files:**
- Create: `backend/waypoint/notes.py`, `backend/tests/test_notes.py`, `frontend/src/notes/markdown.ts`, `frontend/src/notes/tree.ts`, `frontend/src/notes/week.ts` (+ `.test.ts` each), `frontend/src/pages/Notes.tsx`, `frontend/src/pages/notes.css`
- Modify: `backend/waypoint/config.py` (`notes_dir` property = `data_dir / "notes"`), `backend/waypoint/app.py` (router, `app.state.notes`, the commit loop when `s.sync`, a commit at shutdown), `frontend/src/api.ts`, `frontend/src/pages.ts` (`notes` before `models`), `frontend/src/App.tsx`, `app/Sources/Link.swift` (`pages` adds `notes`), `app/Tests/LinkTests.swift`, `hammerspoon/waypoint/app.lua` (`PAGES.notes`)

**Interfaces:**
- Produces:
  - `valid_path(p: str) -> bool`: 1-3 segments joined by `/`, each `^[A-Za-z0-9][A-Za-z0-9 _.-]{0,59}$`, the last ending `.md`; no `..` segment.
  - `week_path(d: date) -> str` → `week/<ISO year>-w<ISO week, 2 digits>.md`; `week_template(d: date) -> str` → `# Week 49 · Nov 30 – Dec 6\n\n` (Monday to Sunday).
  - `class Notes(root: Path, now_ms=...)`: `list() -> list[dict]` (`{path, bytes, mtime_ms}` sorted), `read(path) -> dict` (`{path, text, version}`; `version` = sha256 hex of the bytes), `write(path, text, base) -> str` (new version; raises `Stale(version)` when the file's version isn't `base`), `create(path, text='') -> str` (raises `Exists`), `delete(path)`, `ensure_week(d) -> tuple[str, bool]`. Every path goes through `valid_path` and must resolve inside `root` (raises `BadPath`). Writes are atomic (temp file + `os.replace`). Text at most 1,000,000 bytes.
  - `class NotesGit(root: Path, git='git')`: `ensure_repo() -> bool` (init when missing; False when git can't run), `commit_if_dirty() -> bool` (`git add -A` then `git -c user.name=Waypoint -c user.email=waypoint@localhost commit -q -m "Notes <local time>"`; False on nothing to commit or failure), `last_commit_ms() -> int | None`, `ok: bool`. `async def loop(git)` commits every 300 s.
  - Routes: `GET /api/notes` → `{pages, week, git: {ok, last_commit_ms}}`; `POST /api/notes/week` → `{path, created}`; `GET /api/notes/page?path=` → `{path, text, version, backlinks}` (backlinks empty until Task 9); `PUT /api/notes/page` `{path, text, base}` → `{version}` or 409 `{detail: 'changed', version}`; `POST /api/notes/page` `{path, text?}` → 201 `{path, version}` or 409; `DELETE /api/notes/page?path=` → 204. A bad path → 422; a missing page → 404.
  - TS: `blocks(text: string): Block[]` (`h1`-`h3`, `todo` with `done`, `bullet`, `numbered`, `code` (fenced), `quote`, `para`, `rule`) and `spans(text: string): Span[]` (`text`, `bold`, `italic`, `code`, `link` `{href}` for http(s) only, `wiki` `{name}`); `tree(pages: NotePage[]): TreeRow[]` (a folder row `▾ week/` then its files, root files first); `weekBounds(today: string): { start: string; end: string }` (Mon-Sun ISO dates), `weekTasks(tasks: Task[], start, end): Task[]` (open or done with `due` in the week), `weekProgress(tasks): { done: number; total: number; bar: string }` (14 cells). `api.ts`: `getNotes`, `ensureWeek`, `getNote`, `saveNote`, `createNote`, `deleteNote`; a 409 surfaces as `NoteChanged` with its `version`.
  - Notes page: left `01 This week` (add field parsed by `parseTask`, due this Sunday when the text names no day; checkboxes mark done/open; progress bar) then `02 Pages` (tree, `+` opens a name field: `research/glimpse` becomes `research/glimpse.md`; `✕` then `Delete?` deletes); center `03 <page>` with `[EDIT] [PREVIEW]`, a textarea that saves 1 s after typing stops and on ⌘S, and a meta of `saved HH:MM`, `saving`, or `changed outside Waypoint · Reload`; footer note `Markdown files in git · last commit HH:MM` (or `not in git`). It opens on this week's page (calling `ensureWeek` first). Right column 04/05 come in Task 9.

- [ ] **Step 1: Failing tests.** pytest: `test_week_path_is_the_iso_week` (2026-12-06 → `week/2026-w49.md`; 2027-01-01 → `week/2026-w53.md`); `test_week_template_names_monday_to_sunday`; `test_create_read_write_delete`; `test_save_refuses_a_stale_base`; `test_paths_outside_the_folder_are_refused` (`../x.md`, `/etc/x.md`, `a\\b.md`, `x.txt`, `a/b/c/d.md`, `.hidden.md`); `test_a_symlink_out_of_the_folder_is_refused`; `test_ensure_week_creates_once`; `test_week_is_created_by_post_not_get` (GET `/api/notes` leaves the folder empty); `test_git_commits_when_dirty` (real git in tmp: write, `commit_if_dirty()` True, again False); `test_saves_work_without_git` (`NotesGit(root, git='/nonexistent/git')`: `ok` False, writes still work, `GET /api/notes` → `git.ok` False); `test_api_round_trip` (create, read, save, stale save → 409, delete → 204, read → 404). Vitest: `blocks reads headings, to dos, lists, code and paragraphs`; `spans reads bold, italic, code, links and wiki links`; `spans never links javascript: urls`; `tree groups pages by folder`; `weekBounds runs Monday to Sunday` (2026-12-06 is a Sunday → `2026-11-30`..`2026-12-06`); `weekTasks keeps this week's open and done to dos`; `weekProgress counts done`. Swift: a `notes` link opens Notes.
- [ ] **Step 2:** `uv run pytest -q tests/test_notes.py`; `npx vitest run src/notes`; `make app-test` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** → PASS; `make test` and `make lint` green.
- [ ] **Step 5: Commits** `I1: notes as markdown files in a local git repo` (backend) then `I1: the Notes page with this week's list and an editor` (UI, page lists in Swift and Lua).

### Task 9: Links between pages and to dos (I2)

**Files:**
- Create: `frontend/src/notes/links.ts`, `frontend/src/notes/links.test.ts`
- Modify: `backend/waypoint/notes.py`, `backend/tests/test_notes.py`, `backend/waypoint/tasks.py` (LINK also accepts `note:<valid_path>`), `backend/tests/test_tasks.py`, `frontend/src/pages/Notes.tsx`

**Interfaces:**
- Consumes: `Notes`, `valid_path` (Task 8).
- Produces:
  - `backlinks(notes: Notes, path: str) -> list[str]`: pages other than `path` holding `[[<stem>]]` or `[[<path without .md>]]` (case-insensitive); returned by `GET /api/notes/page`.
  - `todoLines(text: string): string[]` (unchecked `- [ ] ` lines, trimmed), `noteLink(path: string): string` (`note:` + path), `wikiTarget(name: string, pages: NotePage[]): string | null` (a page whose stem or path-without-`.md` equals `name`, case-insensitive).
  - Notes page right column: `04 Backlinks` (`← <path>`, click opens; `No pages link here`), `05 Linked to dos` (open to dos whose `link` is `noteLink(path)` with a checkbox, then the page's unchecked lines, each with `+ TO DO`, which creates a to do with that title and the link). In Preview a `[[name]]` opens its page, or creates `<name>.md` at the top level when none exists.

- [ ] **Step 1: Failing tests.** pytest `test_backlinks_find_wiki_links_by_name_and_path`, `test_a_task_may_link_a_note` (`note:week/2026-w49.md` accepted; `note:../x.md` → 422). Vitest: `todoLines keeps unchecked lines only`, `wikiTarget matches a stem or a path`, `noteLink prefixes note:`.
- [ ] **Step 2:** → FAIL. **Step 3:** Implement. **Step 4:** → PASS, `make test` green.
- [ ] **Step 5: Commit** `I2: backlinks, wiki links and to dos linked to a page`.

### Task 10: Demo, look check, docs and live check

**Files:**
- Modify: `backend/waypoint/demo.py` (seed `notes/` pages: this week's page with two `- [ ]` lines and `[[glimpse]]`, `research/glimpse.md`, `prep/oa-notes.md`; a Spotify state `playing`; runs for Log and Tokens over 14 days), `backend/tests/test_demo.py`, `docs/features.md` (I1, I2, K11, O6, O10, O11, O12, O14 built), `docs/dev-plan.md` (M13 row), `docs/decisions.md` (M13 entry with the rulings), `AGENTS.md` (Notes, Control and panels, timer, Spotify lines), `docs/stack.md` (notes folder and git; Spotify state), `docs/hardening.md` (accepted risk: any local process can post a spotify or timer message), `docs/design.md` (themes now in code)

- [ ] **Step 1:** Failing test `test_the_demo_has_notes_and_now_playing` (demo seeds 3 pages and a Spotify state). Run → FAIL. Implement. → PASS.
- [ ] **Step 2:** `make build`; start the demo on 8797; screenshots with the browse tool: Map with all six panels on, the Control menu open, each theme, LED wordmark, Notes in Edit and Preview. Fix what looks wrong (each fix with its own test where it's logic).
- [ ] **Step 3:** Docs; commit `docs: M13 Control and Notes`.
- [ ] **Step 4:** Live: `make restart-agent`; `make install-app`; reload Hammerspoon; `curl` checks print counts only (`/api/notes` pages count, `/api/status` keys, `/api/spotify` state word, `/api/models/usage?days=14` day count); `refresh` through a Swift post reads Spotify (the first read may ask for Automation permission). Record results in decisions.md; commit `docs: M13 live check`.
