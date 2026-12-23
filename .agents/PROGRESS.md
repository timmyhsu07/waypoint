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


# Gallery round 3 (prompt from Tim 2026-12-20; run in the cloud session on branch gallery-round3 off gallery-round-2)

## Log
- 2026-12-20: Phase 0 done. Screenshot script `npm run shot` (scripts/shot.mjs, sample data, no backend); agents .claude/agents/designer.md and critic.md; gallery map proposed-designs/round3/gallery-map.md; 4 reference sheets (topographic and cybersigilism from public web pages, the folders were empty; cyber and purple-brutalism from Tim's pins); 8 briefs .agents/tasks/G3-*.md plus G3-COMMON.md. Adjustments: the gallery's Style button is a link to the next variant inside each draft (build 0.10 DEC8 builds the shared one); cyber-hud follows the pins' retro glow, not hard HUD brackets. Waiting for Tim at the Phase 0 checkpoint.
- 2026-12-21: eight drafts built; Tim's critique: Cyber HUD gets a map view and more pink (done), Cybersigil and the brutalist drafts retired, two new drafts built (phosphor-terminal, waveform-cyber). All on canvas page 6. Waiting for Tim's next critique. See proposed-designs/round3/README.md.
- 2026-12-21 night: round 4 on branch gallery-round4: color schemes for code-editor and phosphor-terminal, topo-drift with all eight pages, and three Cyber HUD mixes (cyber-mono, cyber-wave, cyber-code). On canvas page 7. Waiting for Tim's critique. See proposed-designs/round4/README.md.
- 2026-12-23: round 5 on branch gallery-round5: Tim picked code-editor, phosphor-terminal, cyber-mono and cyber-code; the last three got new color themes and all eight pages, with shared logic in src/gallery/kit. On canvas page 8. Next: code-editor coverage.ts, then the live app (build 0.10) once Tim says so. See proposed-designs/round5/README.md.
