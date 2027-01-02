# Build 0.7 progress (resume point)

Batch prompt: docs/build-0.7-prompt.md. Branch: build-0.7.
Paths: fe = frontend/src, be = backend/waypoint, bt = backend/tests.
Status: todo, brief, running, review, done, blocked.

## Log
- 2026-12-07: V7-0 committed (e672c11). Phase 0 scouted.
- 2026-12-07: Tim: go, decide by best practice (Q1-Q4 as proposed; decisions.md).
- Codex fails here: ~/.codex/config.toml model gpt-6.2-astra is not allowed on a ChatGPT account. All Codex items go to the implementer subagent (CLAUDE.md fallback). Not changing Tim's config.
- --teal already existed (K8, #2ff3e0); DEC2's teal is --due-teal.
- T-005b: flags in own tables (sync deletes and re-inserts mail and events).
- Real nodes: Classes, Internships, RealTorch, Research, Waypoint. boxes/Classes.md must move to the Academic page in N2.

- Wave A done 2026-12-07: make test (507 + 355 + 90), lint, build green.
- Sonnet subagents hit the weekly limit mid-wave; T1-C3 review and T2-I4 were done by me. Tim added credits; back to subagents for Wave B.
- To do: make restart-agent + extension reload for I4 (Tim checks); AGENTS.md Map line still says read-only (docs pass at the end).

- 2026-12-07: Wave B: N2, W1, N6 committed; P1, P2 committed early (disjoint files). N2 review: two names with one slug share a page (left for later). notes/links.ts todoLines and noteLink now unused.
- 2026-12-07: vault backup made before any write: .agents/backup/obsidian-2026-12-07/ (151 .md, no .obsidian).
- 2026-12-07: Wave B done (W1, N1-N6). make build ok, vitest 376 passed, oxlint clean; backend make test after P3b.
- 2026-12-07: Wave C done (P1-P3c), docs d3c5c89. make test 535+376+90 passed, lint clean, build ok. Open: Tim says yes or no to Obsidian write-back (P3b checkpoint) and to turning off triage (DEC5). Tim to run make restart-agent (migrations 18-20), reload the extension (I4), make install-app.

## Questions (answered 2026-12-07: all as proposed)
- Q1 C3 "events marked done": nothing marks an event done today (no column,
  no route). Proposal: a Waypoint-only done flag per event in SQLite (F5)
  plus a Done button in the event info.
- Q2 M1 positions: the Map lays boxes on a grid around the Today hub
  (fe/map/layout.ts); /place stores the Workspaces card x/y/w/h. Reusing
  it couples the two boards. Proposal: separate map_x/map_y (F5), same
  route with a `board` field.
- Q3 P1/P2: hours come from attempts.minutes (be/prep/stats.py:54-66); P2
  drops minutes. Proposal: timer sessions plus minutes already logged.
- Q4 F1: also bump be/__init__.py __version__ to 0.7.0 (+ bt/test_app.py:8)?
- Note: C1 lanes already exist (fe/calendar/layout.ts:57-66), so C1 fixes them.

## Items
| Item | Task | Worker | Files (main) | Status |
|---|---|---|---|---|
| F1 | T-001 | me | fe/App.tsx:25 (BUILD '0.1'); Frame.tsx:70 shows it | done 1428ad8 |
| F2 | T-002 | impl | fe/theme.css:5,48,93,142 (--due :26,69,114,163); themes.ts:13 REQUIRED_VARS; theme.test.ts | done c8e21c8 |
| F3 | T-003 | codex | new fe/canvas/ (hook + math + test); ref fe/workspaces/board.ts:4-70 (GRID 25, snap) | done d832458 |
| F4 | T-004 | impl | fe/control.ts:11-49, ControlMenu.tsx:127-163, useLook.ts:27; root zoom style | done 12abb1f |
| F5 | T-005 | codex | be/db.py:8 MIGRATIONS (after step 16 :212); nodes.py:21-96 (fixed flag, refuse rename/delete); demo.py:439,454 + bt/test_nodes.py, test_demo.py, fe/providers/nodes.test.ts (Classes); mail_threads db.py:73; links table; prep sessions table (P1) | done f0a24a3 dd96dc8 0eff083 |
| M1 | T-006 | impl | fe/pages/Map.tsx:2,54-126; map/layout.ts:4-72; map.css:2-60 | done 82f91be |
| T1 | T-007 | codex | fe/tasks/parse.ts:22-129 + parse.test.ts; be/tasks.py + bt/test_tasks.py if it parses too; Today.tsx:298 hint | done 50e2830 |
| T2 | T-008 | impl | be/today.py:20,41-43 + bt/test_today.py; Today.tsx:261-273; tasks/DueLine | done 02a536c |
| T3 | T-009 | me | Today.tsx:310 | done 75e6591 |
| T4 | T-010 | me | Today.tsx:349-364; today.py:21,46 | done 9d77053 |
| T5 | T-011 | impl | new fe/today/dayBar.ts + test; Today.tsx; useNow.ts:4-11 | done 36dbcd5 |
| I1 | T-012 | me | check be/mail.py:32-56,122-126 (Primary only); verify signed-in account | checked, no change |
| I2 | T-013 | impl | fe/mail/triage.ts:5-16; Inbox.tsx:17,236,301-311; be/mail.py:297-316 (+ flag route) | done 2702475 |
| I3 | T-014 | impl | fe/mail/render.ts:21-139; Inbox.tsx:284-289,320-342 (iframe) | done f3049dd |
| I4 | T-015 | impl | be/mail.py:331-338, gmail_links.py:13; extension/tabs.js:144,189-198,302-309 | done 57aab8b |
| I5 | T-016 | me+impl | Inbox.tsx:255-275 (footer, Triage now); Sync now -> sync.py:183-211 | done c6428e5 |
| C1 | T-017 | codex | fe/calendar/layout.ts:31-66 + test | done 3857321 |
| C2 | T-018 | impl | fe/pages/DayColumn.tsx:21-30; calendar.css:80,92,131 | done f9d4b3a |
| C3 | T-019 | impl | calendar.css:105-117; DayColumn.tsx:11-19; theme --done; done flag per Q1 | done c8743e6 |
| X1 | T-020 | impl | fe/pages/Models.tsx:344-408; models.css:12,48,64; models/labels.ts; data from be/llm/accounts.py:27, status.py:21 | done 5d8c5ad |
| W1 | T-021 | impl | fe/pages/Workspaces.tsx:62-160, WorkspaceCard.tsx:32-130, WorkspacePanel.tsx:92-209 | done 52476c8 |
| N1 | T-022 | impl | fe/pages/Notes.tsx; links API from F5 | done d110681 |
| N2 | T-023 | codex | be/todo_pages.py:19-143 (boxes/ -> workspaces/), notes.py; bt/test_todo_pages.py; fe/notes/tree.ts | done 4f88bd8 |
| N3 | T-024 | codex+impl | DEC4 naming (new be helper + test); Notes.tsx tree, notes/tree.ts | done e018951 |
| N4 | T-025 | impl | Notes.tsx tree (Research: Time Series, GLIMPSE) | done 0ea67ff |
| N5 | T-026 | impl | Notes.tsx New page + auto-date toggle | done 0f1a370 |
| N6 | T-027 | me | Notes.tsx:346-349,476,540-543 | done eac6271 |
| P1 | T-028 | impl | be/prep/stats.py:14,54-66 (hours from sessions); routes.py:53; Prep.tsx:320; prep/labels.ts:14-30 | done 622a94b |
| P2 | T-029 | impl | Prep.tsx:66-71,132-200,243-257,357-368; prep/labels.ts:4-11; be/prep/routes.py:31-84, store.py:78-98 | done 89cc56d |
| P3a | T-030 | codex | new be/prep/obsidian.py + bt/fixtures/vault/ + test | done ba4e375 |
| P3b | T-031 | codex | write-back + backup; CHECKPOINT: show 3 notes first | done 580dcb0 (write-back OFF); CHECKPOINT shown to Tim 2026-12-07, waiting for yes/no before turning it on |
| P3c | T-032 | impl | Prep.tsx SYNC button, note view | done 1af5661 |
| DEC9 | T-033 | me | docs/brainstorm-0.7.md | done ce5b423 |

# Build 0.9: side panels (docs/build-0.9-prompt.md)

## Log
- 2026-12-20: Phase 0 done (scout). Tim said yes to all four: build in the live look (Style 1 is only in the gallery); gallery work committed first (bf486d0); workspace square colored by state; 4 h cap closed by a 60 s check or the next start, GETs read only.
- 2026-12-20: Codex refuses its configured model (gpt-6.2-sol not on the ChatGPT plan), so F1-F3 went to the implementer subagent (CLAUDE.md fallback). Foundations done; Wave A (Today, Calendar, Notes) ran in parallel.
- 2026-12-20: Wave A done. Reviews: Today LGTM (2 minor), Calendar 5 findings, Notes 5 findings; demo screenshots found 6 layout bugs; one fix round each, then lint 0. Also fixed C3's past all-day stripes covering the whole Calendar (53bdbf0). make test 571, 444, 100 passed; build ok; checked in all four themes; practice start on Today, seen on Prep and Calendar, stopped on Prep. Build 0.9 side panels finished.

## Items
| Item | Brief | Who | Files | State |
|---|---|---|---|---|
| F1 | T-037 | impl | be/prep/timer.py:9,35-55 (cap 240, Log via runlog.py:25); new be/practice.py (GET /api/practice, POST start/stop); bt/test_practice.py | done 0d05c00 |
| F2 | T-038 | impl | be/notes.py:179-258 (NotesGit), :108 mtime_ms; new routes GET /api/notes/history, /api/notes/recent; bt/test_notes_history.py | done 144a3c6 |
| F3 | T-039 | impl | new fe/panels/sidepanels.ts + .test.ts (DEC1, 2, 5, 7, 8, 11) | done e611146 |
| P | T-040 | me | fe/api.ts:591-624 (practice client); Prep.tsx:228,291,469 | done 606b1a9 (+ demo sessions 488507d) |
| SP-T1-4 | T-041 | impl | fe/pages/Today.tsx:364-383 + new fe/pages/TodayPanels.tsx | done 94e93ac |
| SP-C1-2 | T-042 | impl | fe/pages/Calendar.tsx:49-59,264-288; DayColumn.tsx; new fe/pages/CalendarPanels.tsx | done 068c71a |
| SP-N1-6 | T-043 | impl | fe/pages/Notes.tsx:463-507; NotesLinks.tsx; NotePreview.tsx; new fe/pages/NotesPanels.tsx | done 3d30fd3 |

# UI requirements (docs/ui-requirements.md)

## Log
- 2026-12-20: doc (112 IDs), requirements.ts and test (a4a5b8c); gallery demo state (9c35048). Claude subagent usage ran low, so T-045..T-049 (one per gallery design) run through Codex (gpt-5.6-sol; the configured gpt-6.2-sol is refused on the ChatGPT plan) by `.agents/bin/run-ur.sh`: each passing design is committed, a failing one is stashed and logged in `.agents/out/ur-run.log`; when all five map, it turns the skipped coverage test on (UR-2).
- Resume: read `.agents/out/ur-run.log`; for a FAILED line, `git stash list`, fix or rerun `CODEX_MODEL=gpt-5.6-sol .agents/bin/codex-task.sh T-0xx`, then check with `cd frontend && npx tsc -b && npx vitest run src/gallery`.
- 2026-12-20 evening: gallery round 2 (built in a cloud session) merged into the working tree on top of UR-0: Contour (two looks) added, Code editor and Topographic built out, Block grid and Abstract black on white moved to proposed-designs/retired/. run-ur.sh now runs T-045 (topographic), T-046 (contour), T-047 (abstract-dark), T-048 (code-editor); T-049 cancelled. Checked in the cloud: tsc 0, oxlint 0, vitest 513 passed (coverage test still skipped), build ok. Not committed. Next after the maps: docs/build-0.10-prompt.md (styles in the live app).


# Build 0.10: styles (docs/build-0.10-prompt.md)

## Log
- 2026-12-20: precondition 1 met after fast-forwarding to 87bade6 (gallery round 2: code-editor, topographic, abstract-dark, contour + orbital.tsx; block-grid and abstract-light in proposed-designs/retired/). Precondition 2 in progress: run-ur.sh (Codex gpt-5.6-sol) maps T-045..T-048, then UR-2 turns the coverage test on.
- 2026-12-20: Phase 0 scout done (map below). Tim chose G1 option a and b both: memory per window from the backend (ST-G1b), window and tab counts as the fallback.
- 2026-12-21: precondition 2 met. Codex mapped topographic (75f7efb) then hit its usage limit; implementer subagents mapped contour, abstract-dark, code-editor; UR-2 turned the coverage test on (a2d8087). Codex now runs only with Tim's OK, once Claude's usage runs out; its runs open in VS Code's Codex panel (U2).
- Build 0.10 work happens on branch build-0.10 in the worktree ~/Programming/waypoint-st (run-ur.sh type-checked the whole main tree). Setting keys must match ^[a-z][a-z0-9_]{0,39}$, so DEC4's keys are style, theme_<style>, look_<style>_<key>.
- Wave A: G4 b8f0009, F0 d1bcc56 (DemoData bundle in state: the designs' data lived in sample.ts constants, so useLive needs it swappable), F1 0b930ae, G1b 806deb9, F3-0 2ad7cf1 (props + sample-import check); F2 aa64212. T-054..T-057 landed in 60166f0, 487794f, 3261baa and 2af3c7c.
- 2026-12-21 Wave B: T-058 22c6b44 and a274aa4. Live actions use API routes and the shell. Privacy tests check log output.
- Wave C: host 82e4799, Terminal 74e247e, Code editor 6036aef, Customize and gallery 19e30f6. Resumed Claude's partial Topographic work in waypoint-st. T-060 f911318, T-061 f94b961, T-062 f0ab21e. Each design has live Style and Theme controls, stable workspace placement and password actions.
- Wave D fixes: Code editor key handling and fixtures 1728d9f, shell navigation f6f209e, host height 1f9709e, Code editor demo guards c130378, Contour layout 323a186, Abstract selection and auto-fit 9993318, Today draft across all five styles d7a2931, shared focus timer d699e77.
- Final local checks: make test passed (576 backend, 667 frontend, 100 Swift); make lint exited 0 with warnings; make build passed. No install, launch agent changes, merge or push.

## Phase 0 map (fe = frontend/src, be = backend/waypoint)
- useDemo: fe/gallery/useDemo.ts:11-138 returns { state, ...actions, view }; state DemoState demo.ts:83-141, view viewOf demo.ts:975-1004. Variants read d.state.* too (e.g. topographic/index.tsx:128), so useLive exposes state and view.
- Reads: todos -> getTasks api.ts:354; workspaces -> getWorkspaces :757 + getNodes :109; windows -> getWindows :77 (modes bar/stored/closed vs sample live/asleep); saved tabs -> getWorkspaceItems :761 (park_mode); mail -> getMail :229, getThread :255, priority :221/:234; week, miniMonth, weekLoad, freeTime -> getWeek :324 (+ sidepanels.ts helpers), done :310/:314; prep -> getPrep :614, getPractice :629; notes -> getNotes :877 (tree client side), getNote :886, getRecentNotes :898, getNoteHistory :893, links getLinks :134 (folder -> node map); models -> getModels :506, runs getRuns :449; spotify getSpotify :479; suggestions getSuggestions :837, story getStoryCheck :833; switcher rows from fe/providers/*.
- Actions: settings putSetting :99; mail setPriority, syncGoogle :184, openOriginal :260; calendar setEventDone; prep addAttempt :649 (verdict from VERDICTS :541), setPatterns :654, syncPrep :674, setPrepWrite :682, start/stopPractice :635/:640; models setDailyCap :535, setJobOrder :525, resetJobOrder :530, testModel :511 (account -> ProviderId map), saveApiKey :516 / removeApiKey :520; workspaces openWorkspace :778, closeWorkspace :782, fileFrontWindow :787, saveWorkspaceTabs :774, setParkMode :765, removeWorkspaceItem :769, createNode :113, renameNode :117, deleteNode :151; tasks createTask :358, updateTask :363; internships startStoryCheck :829, addSuggestion :842, skipSuggestion :858; notes saveNote :902, createNote :915, deleteNote :919, ensureWeek :882. Shell bridge (fe/shell.ts:18-28), not HTTP: window store/focus/reopen, Spotify buttons, focus timer end.
- Terminal look: App.tsx:40 useLook (useLook.ts:18-27), App.tsx:214 root class = rootClass(look), :218 zoom; control.ts:22-55 Look, DEFAULT_LOOK, LOOK_KEYS (theme -> 'colorway'), :80-91 lookFrom, :102-104 rootClass; ControlMenu.tsx:129-133 Theme row; themes.ts:1-10.
- Gallery: registry.ts:14-20 (contour and contourOrbital are 2 entries; DEC8 joins them); VariantProps types.ts:6-11 { initialScreen, embed }, no theme prop yet. Themes: code-editor/themes.ts:5,40; topographic terrain/palette.ts:266 (palette in useCustomize DEFAULTS index.tsx:36); contour looks.ts:7 ('abstract' | 'orbital'); abstract-dark none. Customize in localStorage customize.ts:33-44.
- Switcher theme rows: fe/providers/commands.ts:36-42, :117-118; test commands.test.ts:40.
- Direct sample imports (DEC2): every variant imports data from sample.ts (code-editor 11 files, topographic 13, contour 10, abstract-dark 4); full list from the scout is redone after the coverage maps land.

## Gaps
- G1 per-workspace and per-window memory (memGb, memShare; Contour summit height, maps): resolved by G1b. Use counts when process RSS is unavailable.
- G2 add calendar event: Google is read only. Hidden in the live app (DEC6).
- G3 mail draft and save: forbidden (docs/ui-requirements.md:122). Removed from live.
- G4 due review pattern and confidence: resolved by b8f0009 on the existing route.
- G5 next mock (PREP_HOURS.nextMock): no data. Hidden.
- G6 API key: resolved. Password inputs pass the value directly to saveKey and remove through removeKey. Tested with mocks only.
- G7 suggestion place: not in Suggestion. Hidden.
- Derived client side, not gaps: short and sub labels, attempt tries, free hours, outline/stats/links out, in-app action log.


### DEC6 and DEC7 completion, 2026-12-21

- 4836ec4 reuses the settings response and warms the next local bundle. 62329e7 adds Page tools on the active page in all four designs. It shares the Terminal components and their keyboard commands. The saved style stays selected. Back returns to the design. d16b8c9 flushes notes first. 02a6aab handles missing and zero token usage on return.
- 18355e2 keeps the Today line, Prep link, workspace tasks and closing notes in memory. Workspace lines use the numeric node ID. 46aa61d retains older note selections within the twelve-note read budget. Thread, note and box selections use stable identifiers. ed9c40d keeps passwords out of shared state.
- 1394438 corrects the selected Notes row, live Code editor line numbers and secondary text, and Topographic tabs and overlays.

The design views cover different subsets of the 112 mapped requirements. These additional operations open through Page tools, with no extra implementation of Google, key or file access.

- UR-NOT-03..07/10..12, UR-WS-13. Edit notes opens the full tree and editor, including creation, deletion, links, saving and conflict handling.
- UR-TOD-02/04, UR-PRP-01/06..08. Use Today for task edits and Prep for the full log and vault notes.
- UR-INB-02/04/05/08, UR-CAL-01/02/04/07. Inbox has the full reader, attachments and sandboxed Original. Calendar has week and month navigation. No drafts or sends.
- UR-SW-04..10/12, UR-MAP-01/04..06/10, UR-WS-03/05/10/12..15. Use Search, Map and Workspaces for full window and tab actions, layout editing, Sheet and history. Topographic supports ten added towns, then list access.
- UR-CT-04/05, UR-MAP-08, UR-MOD-01/04/06/07. Use Control, Map and Models for additional settings, token ranges, job breakdowns and provider details.

### Wave D verification
- Demo only, WAYPOINT_SYNC=0 on port 8797. gstack browse captured 336 screenshots (14 themes × 8 pages × 1440×900, 1280×860 and 1280×800). The 1280×860 size matches the Swift window, simulated in Chromium. Checked screenshot dimensions, active style/theme classes, rendered text and document overflow. Selected screens reviewed visually. Local results in ignored .agents/out/screens010/.
- Cycled the five styles on all eight pages with the controls. 40 transitions retained the page. Theme changed on multi-theme styles and Abstract's single choice was disabled. After warming the next design, the slowest switch in the final run took 143 ms from the click through visible controls and two animation frames (previously 351 ms to controls). This measures demo switches, not cold-start time.
- Exercised Page tools or Edit notes and Back on 32 combinations of style and page. A synthetic note edit appeared after returning to the design. Restored the original text.
- At 1280×800, sampled computed foreground and solid backing colors for visible body text across the 14 themes. Rechecked Notes after the contrast fixes. Decorative rules and intentionally hidden preview line numbers are excluded. This does not certify text over gradients or canvas pixels.
- Limits of verification: no real Google writes, model calls, key or account changes, destructive window operations or live Sheet actions. No native O9 jump timing run. Gallery mappings and screenshots do not certify every account-dependent action.

### After the build: three layouts, 2026-12-21 and 22
- Installed 0.10 (branch installed-0.10). Tim then kept only Code, Mono and Contour, asked for direct style and theme picks in the control panel (d2e69f7) and for a list of usability improvements (docs/usability-review.md).
- 2026-12-22: checked on the demo at 1280x800: 9 themes, 24 pages, 18 one-click switches, and the old topographic and abstract settings falling back to Mono. Fixed in Contour: made-up dates under the token chart, a drawing error before data loads, the footer covering the open panel, doubled account status words.
- Open: items 1 to 6 of docs/usability-review.md wait for Tim's pick (1 is partly done). Gallery round 4 (origin/gallery-round4) isn't merged. Nothing after 4a4f7d9 is on GitHub's main.

## Build 0.11: four new looks (plan: docs/build-0.11-prompt.md, branch build-0.11 in ~/Programming/waypoint-011)
- Wave A done, 2026-12-23: the three round 5 designs are copied in and registered as Terminal (`wireframe`), Cyber and Cyber code; all six layouts open on all eight pages of the demo. Their changes still last only for the session until Wave B.
- For Wave C: the new designs treat day 0 (Monday) as today; live they must use `v.now.day`. Cyber code numbers to dos from the list at first paint, which is empty live.
- Wave B done, 2026-12-23: the three designs' windows, workspaces, to dos, notes and links work on real data through one hub (gallery/kit/hubLive.ts, live/hubWork.ts, live/hubNotes.ts); Code has eleven themes; vitest 687 passed.
- Wave C done, 2026-12-23: Terminal, Cyber and Cyber code run on real data; controls with no route behind them are hidden live or open Page tools; new weekly agendas follow the app's own rule in all three (gallery/kit/agenda.ts); vitest 731 passed. Not looked at in a browser yet.
- Wave D done, 2026-12-23: one review per new design, fixes in cce7d00, 7be1a9d, a837b66 and 7371464, rechecked at 1280x800. All six layouts open from the control panel on all eight pages with the page and half-typed text kept, no console errors. Code's eleven themes pass 4.5:1 text contrast on Map and Today. The demo has no Hammerspoon or Chrome: real window actions in the new designs are covered by tests only.
- Wave E done, 2026-12-23: make test (577 backend, 736 UI, 100 app), make lint and make build pass; docs updated. Waiting for Tim's yes before Ship; the installed app is still 0.10 (installed-0.10).
- Long checks on battery: run them under `caffeinate -i`. The Mac slept mid-run and tests failed on time-outs that had nothing to do with the code.

## Build 0.12: the four designs, finished (plan: docs/build-0.12-prompt.md, branch build-0.12 in ~/Programming/waypoint-012)
A2, what each design hides live against its gallery version (scout, then checked in the code). CT Code terminal, WT Wireframe terminal, CM Cyber + Mono, CC Cyber + code.

| Page | Missing live | In | Mark |
|---|---|---|---|
| Calendar | Other weeks and the month's events | all | fix, B1 |
| Calendar, Today | All-day events | all | fix, B1 |
| Calendar, Today | An event's place and calendar name (the route has both, unlike the plan says) | all | fix, B1 |
| Calendar | Google Calendar link | CT | fix, C |
| Prep | Solved of how many, confidence, last practiced, weakest first | all | fix, B2 |
| Prep | Open on LeetCode, read the note, mark done, the Hint result | all | fix, B4 |
| Prep | Problem difficulty (in the data; no design has a place for it), next mock | all | fine; no route |
| Prep | Vault path and what a sync would mark | CM, WT, CC | fix, C |
| Inbox | Whole email, message count, attachments, Original with Load images | all | fix, B4 |
| Search | Connect Google, Original | WT, CM, CC | fix, B4 |
| Workspaces | When the note was written, last opened and closed | all | fix, B4 |
| Workspaces | Internship Sheet link | all | fix, B4 |
| Workspaces | Open one saved tab | CT, CC | fix, B4 |
| Workspaces | Rename, delete, + link; Open on a window row | CT | fix, C (routes in use elsewhere) |
| Map | Sweep all Spaces; a window's Space number (the route has it) | CT, CC | fix, B4 |
| Map | 30 days of tokens, today's tokens by job | CT, CC | fix, B4 |
| Map | Park prep; Spotify stop and quit; empty HOME boxes | CT, CC | fine: sample only, no route |
| Models | Calls, tokens and spend per account today | all | fix, B4 |
| Notes | The open page's last commit time | WT, CM, CC | fix, B4 |
| Notes | + New note, + New page | CT | fix, C (hubNotes has it) |
| Today | Edit, delete and move a to do to today | CT | fix, C (hubWork has it) |
| Control | Next style, a style row | WT, CC | fine: the picker does this |
| All pages | Signed-in address and build in the header | all | fine: private, and in Page tools |
- Wave A done, 2026-12-23: the picker offers the four designs; Mono and Contour stay in Search; a fresh install opens in Code terminal.
- Wave B done, 2026-12-23: B1 to B3 as planned, plus B4 (live/hubMore.ts, gallery/kit/liveMore.ts, MailThread.tsx) for the A2 rows the plan didn't cover; vitest 784 passed. For Wave C: `v.week.state` and `dayEvents(s, date)` for weeks and months, `staleOf(d, group)`, `useThread`, `useSheet`, `useCommitTime`, `useProblemNote`, `hub.opened` and `hub.closed`.
- Wave C done, 2026-12-23: C1 to C4 committed (phosphor-terminal, cyber-mono, cyber-code, code-editor); vitest 826 passed, pytest, lint and tsc clean. Nothing seen in a browser yet: that is Wave D. Known: Cyber + Mono's History tab lists the first page's commits; Cyber + code's Search has this week's events only; Code terminal's Map rows have no buttons.
- Wave D browser part done, 2026-12-23: four reviews on demo data at 1440x900 and 1280x800, one fix round (ST-D, ST-D1, D3, D4). Not covered there: a real vault's notes and hints, a linked Sheet, saved tab modes, attachment downloads.
- ST-D2 (window, tab, workspace and note actions on the real Mac) waits for Tim: it needs Tim present and a yes first.
- Wave E, 2026-12-23: version 0.12 and docs updated. Tim asked for build-0.12 to go to main and be pushed once everything is done; installing it (Ship) still needs a yes.
- ST-T, 2026-12-23: themes cut from 33 to 17 (Tim's pick). ST-D4: Search puts Add to do last; an empty workspace says so.
- ST-D2, 2026-12-23, real Mac with test items only, all four designs: every step passes over two runs (workspaces, Chrome window and notes 80 of 88, then the window steps 44 of 44). It found ST-D5 (Search order) and ST-D6 (hidden and shown windows). Nothing of Tim's changed; all test items removed.
- Ship done, 2026-12-23, on Tim's yes: ~/Programming/waypoint is on branch installed-0.12, /health says 0.12.0, database copy waypoint.pre-0.12.db. Undo: installed-0.11, then build, restart-agent, Hammerspoon reload, install-app.
- Checked after Ship: a hidden test window read open 0.8 to 0.9 s after it was shown, twice, with no scan asked for by hand (ST-D6's Hammerspoon line works live).

## Build 0.13: three usability fixes (branch build-0.13 in ~/Programming/waypoint-013)

- 2026-12-25: ST-U3, ST-U4 and ST-U5 done (docs/decisions.md). Backend tests, 834 UI, 100 app, lint and build pass; all four designs measured in a browser on demo data at 900x600 to 1470x900. Not tried in Waypoint.app itself.
- Installed 2026-12-25 on Tim's yes: ~/Programming/waypoint is on branch installed-0.13, /health says 0.13.0, database copy waypoint.pre-0.13.db; the installed build also checked in WebKit, the app's engine, on demo data. Undo: installed-0.12, then build, restart-agent, install-app.
- Left from the review: items 1 and 6.

## Build 0.14: small UI fixes (branch build-0.14 in ~/Programming/waypoint-014)

- 2026-12-26: ST-F1 to ST-F6 done, one commit each (docs/build-0.14-prompt.md). Backend tests, 854 UI, 100 app, lint and build pass. All 8 pages of the 4 designs measured on demo data at 1280x830 and 900x600; Today, Calendar and Map at 11 PM as well; Today, Calendar, Prep and Models in WebKit, the app's engine. Mono's recovery screen looked at with a forced failure (not committed).
- Not done: a check on real data; Cyber + code's Map at 900x600 fits itself at 60%, so its text is about 8 px until zoomed.
- Tests that time out all at once: check `pmset -g log` first. With the lid closed on battery the Mac sleeps between wakes, and vitest's 5 s limit runs out.
- Installed 2026-12-26 on Tim's yes: ~/Programming/waypoint is on branch installed-0.14, /health says 0.14.0, database copy waypoint.pre-0.14.db. Undo: installed-0.13, then build, restart-agent, install-app.

## Build 0.15: page groups, the dock and Settings (branch build-0.15, from 0.14 plus design-notes-control)

- 2026-12-26: Tim picked Groups and Dock (docs/build-0.15-ui.md has each item's state). 884 UI tests, tsc, lint and build pass. Clicked through on the demo server in all four designs at 1280x830 and 900x600.
- 2026-12-26, on the Mac: S1 to S4 of docs/build-0.15-prompt.md done (ST-S1 to ST-S4), plus ST-G14 (sun.ts and Sun.tsx are one name on a Mac's disk, so the build failed here; now sunrise.ts), ST-G15 (the sun on one canvas), ST-G16 (nav and Settings rows that ran into each other) and ST-G17 (the city's far ground without a mask).
- One review by a fresh reader, two findings, both fixed in ST-S5: the settings link got lost when the popup had just picked another design; Google read Syncing right after a disconnect.
- WebKit, demo data, share of one core: the sun 25% to about 6%; the city about 2% at rest, drawing while it turns 112% to about 48%, 30 to about 50 frames a second. Measured with the lid closed on battery: look at a turn once with the lid open.
- Installed 2026-12-26 on Tim's yes, merge and push in the same yes: ~/Programming/waypoint is on branch installed-0.15, /health says 0.15.0, database copy waypoint.pre-0.15.db. Undo: installed-0.14, then build, restart-agent, install-app.
- Checked on real data in WebKit with every write held back: Cmd 1 to 4 and Cmd , in the four designs, Settings, the dock, no errors; look settings, windows, tabs and Google as before; a note saves.
- Not done: Google disconnect is tested with fakes only, never on the real account. The settings link was not opened in Waypoint.app itself.

## Build 0.16: motion and neon (branch build-0.16 in ~/Programming/waypoint-016, from design-motion)

- 2026-12-26: ST-G19 to ST-G22 came from the design-motion branch, as handed off. ST-G23 puts all motion on one clock, because the small stepped animations cost up to a third of a core on the Mac (numbers in docs/decisions.md).
- Looked at all 9 pages of the three designs at 1280x830 and 900x600: nothing new overlaps or is cut. WebKit: every animation still moves, Motion off and a hidden window stop it all.
- 2026-12-26: installed at ca0d9a2 (branch installed-0.16, database copy `waypoint.pre-0.16.db`), not pushed. The check on real data found that Wireframe terminal sometimes failed to open; ST-F1 fixes it and is not installed yet. CPU not measured again after ST-G23 to ST-G27 of the evening.
- 2026-12-26: Sumi, Wangan and Ghostwire in all four designs (ST-G28 to ST-G31, briefs T-079 to T-082, from Tim's page "Waypoint new colorways"). Built by subagents; one review by a fresh reader, two small findings, both fixed before the commits (a white glint on Sumi, missing tests). Compared with Tim's pictures for Map and Today. All tests, lint and build pass. Not installed, not pushed; one install covers these and ST-F1.
- 2026-12-27: installed at 741b367 on Tim's yes (branch installed-0.16, database copy `waypoint.pre-0.16-colorways.db`), merge and push in the same yes. On real data in WebKit with every write held back: the four designs open every page in the three new colorways, and Wireframe terminal opened 16 of 16 times, so ST-F1 holds. "ResizeObserver loop" in the error count is WebKit putting a size change off to the next frame, not a fault.

## Build 0.17: icon, clearer buttons, calmer pictures (branch build-0.17 in ~/Programming/waypoint-017, plan: docs/build-0.17-prompt.md)

- 2026-12-27: ST-G32 to ST-G44 came finished. The checks on the Mac found two things, both fixed: ST-G45 (Brand.tsx and brand.ts are one name on a Mac's disk, so the build and 128 tests failed here; the data is now brandShapes.ts, like sunrise.ts in 0.15) and ST-G46 (Cyber + Mono's side tag moved 4 px down with the taller header).
- 953 UI, 101 app and the backend tests, lint and build pass. The icon was looked at in 512, 32 and 16 px and for the menu bar; the four top bars in WebKit at 1280 x 830 and 900 x 600 on demo data.
- 2026-12-27: installed at b4264cc on Tim's yes (branch installed-0.17, database copy `waypoint.pre-0.17.db`), merged to main and pushed the same day on Tim's yes. The Dock restarted once for the new icon. Row counts and look settings as before.
- On real data in WebKit with every write held back: every page opens in the four designs; "Remove?" on a saved tab asks, goes away after 4 s and changes nothing. A note of our own saved, read back and was deleted again.
- Not seen by eye: the Dock, Cmd-Tab and the menu bar on the screen (this session may not take screen pictures; macOS hands out the new icon and the app finds MenuBar.png). "Delete?" on a real to do, because there was none.
- Undo: `git switch installed-0.16`, then make build, restart-agent, install-app, `killall Dock`.

# Build 0.18 (installed and on main 2026-12-28)

- Branch build-0.18, worktree `~/Programming/waypoint-018`. Plan and Ship steps: docs/build-0.18-prompt.md.
- Checked: Swift compiles; the zoom by real key presses in WebKit (four designs, 50% to 200%), drags, the popup in eight color sets, Tips, every page on real data with writes refused. Review T-083: one finding, fixed (ST-G55).
- Fixed here: ST-G54 (container rules in rem, --pz, bars that wrap), ST-G55 (the old size is kept once).
- 2026-12-28: installed at a751175 on Tim's yes (branch installed-0.18, database copy `waypoint.pre-0.18.db`), merge and push in the same yes. /health says 0.18.0; row counts and look settings as before, plus `page_zoom` = 100, which the app wrote itself (so it runs the new page). The first sync after a pause added 22 events, none lost or moved. The hidden popup loaded the new build.
- Not seen by eye: Waypoint.app's window and the popup over other windows (no screen pictures of them here).
- Undo: `git switch installed-0.17`, then make build, restart-agent, install-app, `hs -c 'waypoint.shell.reload()'`.

# Build 0.22 (installed 2027-01-01)

- U1–U3 at 71339d2f. Drag whole windows, use ⌘S for Sort, ⌘1–9 to file and ⌘Z to undo. See docs/build-0.22-prompt.md.
- Database backup waypoint.pre-0.22.db verified. App 0.22, health 0.22.0, seven startup checks passed. All nine native popup look and zoom checks passed with synthetic data.
- Tim approved installation, push and merge together. Rollback branch installed-0.21.

# Build 0.21 (installed 2026-12-30, branch build-0.21 in ~/Programming/waypoint-021, on main the same day)

- ST-P1 and ST-P2: the popup in List, Boxes or Columns by design, its color, the song, previews in Control and Settings. Plan and what to check on the Mac: docs/build-0.21-prompt.md.
- 2026-12-30, ST-P3: the build failed on the Mac, because `Board.tsx` and `board.ts` are one name on its disk (now `rows.ts`); Boxes cut off "3 more inside" at 125%. Tried on sample data in the three looks at 75, 100 and 125%: arrows, song keys, buttons and typed commands. 
- 2026-12-30: installed at 05a71703 on Tim's yes (branch installed-0.21, database copy `waypoint.pre-0.21.db`). /health says 0.21.0; row counts and settings as before.
- Checked on the real popup the same day: a show takes 5.2 ms (median of 12, at most 8.2) and is painted after 61 ms (at most 83), as the page now waits for its color. The first drawn frame had the new color in every change of design; the window is 760 x 480 for List and 920 x 580 for Boxes and Columns; nothing is cut at 75, 100 and 125%. Cmd-P, Cmd-] and Cmd-[ reach Spotify playing and paused, and no print window opens. It stays on a full-screen app's Space.
- Not checked: a small screen (none here), Spotify closed (only on sample data), a change of color within Night City.
- Undo: `git switch installed-0.20`, then make build, restart-agent, install-app, and reload Hammerspoon (`hs -c 'hs.timer.doAfter(0.2, hs.reload)'`).
- Checked in a browser on sample data only. No database change. Hammerspoon has to reload (`shell.lua` changed).

# Build 0.20 (installed 2026-12-28, branch build-0.20 in ~/Programming/waypoint-020, goes to main together with 0.19)

- Names: Code (was Code terminal), Night City (was Wireframe terminal), Terminal (was Cyber); the ids stay. Colors: Sodium, Blackout, Cobalt, Ledger, Solarized and Merge are new, five are gone. Plan: docs/build-0.20-prompt.md.
- ST-T6: the four new colors in Code and Night City had no word colors for the blank Notes page. ST-T7: version, names in the docs. ST-T8: README pictures.
- Checks: vitest 1066, backend in three parts, 116 app rules, lint and build clean; every page in the six new colors and the popup looked at; on real data with every write held back every page opens.
- Installed at 0fefe6d2 (branch installed-0.20, database copy `waypoint.pre-0.20.db`); settings and row counts as before. Undo: `git switch installed-0.19`, then make build, restart-agent, install-app, `hs -c 'waypoint.shell.reload()'`.
- Not seen: Waypoint.app's own window. Next: the winter schedule and RealTorch's hours from Tim; on 2027-01-01 look at the Sync page for the first midnight sync.

- 2026-12-28, night: tested everything in separate browsers on sample data (every button on every page, 63 end-to-end checks in each of the three designs, then Models, the key, caps, probability, dragging, old notes, the backend away, the popup's page) and every page on real data with writes held back. Fixed: ST-T9 the popup remakes a window macOS stopped drawing, ST-T10 the sample server stays out of the real vault, ST-T11 a picked event's details in Code, ST-T12 a line that could not be saved goes back into its field, ST-T13 README. Installed 2026-12-28 on Tim's yes at f3f243d5 (branch installed-0.20, database copy `waypoint.pre-0.20-fixes.db`), settings and data as before, hotkey registered; pushed to main. Undo: `git switch --detach 0fefe6d2`, then make build, restart-agent, install-app and a Hammerspoon reload.
- `popup_zoom` is 75 on the real app (Tim asked). `make test` in parts: vitest 1069, backend, 116 app rules, all passed.

# Build 0.19 (installed 2026-12-28, branch build-0.19 in ~/Programming/waypoint-019, on main with 0.20)

- Plan: docs/build-0.19-prompt.md. Decisions: docs/decisions.md.
- Done before: the pictures, the calendar button, Code terminal as one editor, one Cyber design (up to ST-G99).
- Done 2026-12-28, night: merged build-0.18 (README, docs/commits.md); ST-G100 zoom keys, ST-G101 story frames, ST-G102 unused jobs, ST-G103 one refresh request (S1). README here names three designs; main's README describes 0.18 (562b575).
- Done after Tim's answers, 2026-12-28, late: ST-G104 30K cap, ST-G105 the daily sync from 2027-01-01, ST-G106 the newest Map only, ST-G107 Code terminal's file list, ST-G108 remove an event, ST-G109 due dates from Notes. The MIT license is on build-0.18 (e12614b8), merged here, not pushed.
- Done 2026-12-28, night: ST-G110 and G111 the Sync page, G112 the blank Notes page, G113 Test and one model call, G114 Mono's frame made only when shown (S2), G115 changes show at once (S3), G116 motion (S4), G117 Settings' Calendar and frame counter (K2), G118 version 0.19, G119 speed numbers (P0). The MIT license is on main and pushed.
- Checked: pytest, vitest, 116 app rules, lint, build. Every page of the three designs at 2149, 1440, 960 and 390 px wide: nothing runs out of the window. Looked at in Sumi, Wangan and Amber. One review, T-084: five findings, all fixed in ST-G121 (a slow read that called a part failed, two failed clicks, the daily sync after a night offline and asleep, a sync that did not start, Retry in Notes).
- Left out: C1, the winter schedule (waits for Tim's times). Not measured or seen: Waypoint.app's own window.
- Small, known: a due sign is cut at 390 px when its line fills the width.
- 2026-12-28: installed at d3893666 on Tim's yes (branch installed-0.19, database copy `waypoint.pre-0.19.db`). /health says 0.19.0; row counts and look settings as before, three new empty tables. On real data with every write held back, every page opens in the three designs, Mono and Contour, at 1440 and 960 px.
- Undo: `git switch installed-0.18`, then make build, restart-agent, install-app, `hs -c 'waypoint.shell.reload()'`.
- The daily sync first runs on 2027-01-01 at midnight: look at the Sync page that morning.
