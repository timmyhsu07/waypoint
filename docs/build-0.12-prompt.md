# Build 0.12: the four designs, finished

Orchestrator workflow in CLAUDE.md: you plan, brief, verify and commit; subagents write the code. Build 0.11 already put these four designs on my real data. Don't rebuild or restyle them. 0.12 makes them the app's four looks, fills in what 0.11 had to hide, and proves them on my real Mac. Facts below were checked in the code at cc677e1 on 2026-12-23. Don't rediscover them.

## Goal
1. The control panel offers exactly these four, named as on my design board (canvas page "8 · Your picks"):

| Name shown | Style id (keep) | Folder in gallery/variants | Default theme |
|---|---|---|---|
| Code terminal | `code_editor` | code-editor | Orbital |
| Wireframe terminal | `wireframe` | phosphor-terminal | Orbital |
| Cyber + Mono | `cyber` | cyber-mono | Mono |
| Cyber + code | `cyber_code` | cyber-code | Orbital |

2. With real data each one shows what its gallery version shows, wherever the app has the data.
3. Window, tab, workspace and note actions are tried on the real Mac, not only in tests.

## Decisions (defaults; I may have edited these)
- DEC1 Contour and the original Mono leave the control panel; their code stays. Mono is still needed: Page tools and the hotkey popup are built from it, and it is the way out if a design fails. Both stay reachable from Search ("Style: Mono", "Style: Contour"). Rejected: deleting them.
- DEC2 A fresh install opens in Code terminal. If my saved style is Mono or Contour, keep it until I pick another.
- DEC3 Fill gaps in the shared data layer (`live/`, `gallery/kit/`), then let the designs show them. Rejected: a fix per design.
- DEC4 No new look, theme or page. Colors, layout and wording stay as in 0.11 unless an item says otherwise.

## Before you start
`curl -s http://127.0.0.1:8787/health` should say 0.11.0 and `~/Programming/waypoint` should be on `installed-0.11`. If not, 0.11 is not fully installed: stop and tell me. Then `git worktree add ../waypoint-012 -b build-0.12 installed-0.11`, install dependencies, copy this file there (it is untracked in the main checkout, docs/build-0.12-prompt.md) and commit it. The LaunchAgent runs `~/Programming/waypoint`: don't build or switch branches there until Ship.

## Known facts (fe = frontend/src)
- Styles: `STYLES` and `DEFAULT_STYLE` (`'terminal'`) in fe/styles/styles.ts:1 and :83. Also used by StylePicker.tsx:12, StyleBoundary.tsx, App.tsx:49 (warm-up) and :159, Palette.tsx:185, providers/commands.ts:45, and tests: styles.test.ts:46 (label order), contour/live.test.tsx:54, phosphor-terminal/live.test.tsx:123.
- Calendar: `week()` in fe/gallery/demo.ts:797 returns no events when `weekOffset` is not 0; `useLive` loads only this week (`getWeek(mondayKey(now), 7)`). The route already takes any start date. Two designs say "only this week" (phosphor-terminal/CalendarPage.tsx:63, cyber-code/calendar.tsx:50).
- All-day events are dropped in live/toData.ts:186 and live/actions.ts:52 (keep those two in step: ids match by order). Calendars then print "Not shown here" (phosphor-terminal/CalendarPage.tsx:88, cyber-mono/calendar.tsx:122).
- Prep coverage has solved counts only (toData.ts:298, `total` = solved), so patterns sort by fewest solved, not weakest. The route's rows already carry `avg_confidence`, `last_ms` and `weak` (fe/api.ts `Coverage`), which the designs ignore. Each pattern's size can come from the `prep_notes` table (`category`, filled by backend/waypoint/prep/obsidian.py); check that category names match the pattern names.
- Failures: a group that failed after one good load keeps old data silently (useLive.ts:125). Failed style, theme and look saves are swallowed (useStyle.ts:23, :34, :35; StyleHost.tsx:53).
- Hidden live, with a route behind them: Connect Google in Search (`connectGoogle`), the original email (`Page tools` for now), attachments and message count (`getThread`), notes older than the 12 loaded (hubNotes loads one on demand), the internship Sheet link (hubLive.ts `canSheet: false`; `GET` and `PUT /api/sheet` exist, api.ts:855-860).
- No route, so they stay hidden: event place, Space numbers, problem difficulty, next mock.
- Patterns to copy: fe/live/actions.ts (`run`, `Stale`, verbs and counts only), hubWork.ts, hubNotes.ts and their tests with fakes. `loadOf(d, group)` in kit/hubLive.ts tells loading from failed.

## Items
Wave A, you, no subagent:
- **A1** Four in the picker: names above, a `hidden` flag on Mono and Contour, DEC2, tests updated. Accept: tsc 0, `npx vitest run src/styles src/providers`, Mono still opens from Search, and the "couldn't open" screen (StyleBoundary.tsx) has an Open Mono button.
- **A2** One table in PROGRESS: each design against its gallery version, page by page, listing only what is missing live. Get it with one scout (haiku) over `!d.live`, `!live` and `d.live ?`; check it against the facts above. Mark each row fix, no route, or fine. Show me the table only if a row needs my call.

Wave B, three implementers at once (disjoint files):
- **B1** Calendar data: other weeks load when opened (cached, one request each), all-day events reach the data with their ids in step. Files: useLive.ts, toData.ts, actions.ts, demo.ts `week`.
- **B2** Prep data: real totals, confidence and weakest first, in the backend coverage route and its tests, api.ts `Coverage`. Report the toData.ts change as a patch; you apply it, since B1 owns that file.
- **B3** Honest state: failed saves of style, theme and look options say "Applied for this session" with Retry; each data group knows when it last loaded. Files: styles/, and a new live/freshness.ts that you wire in.

Wave C, three implementers at once, one folder each (Wireframe, Cyber + Mono, Cyber + code); you do Code terminal if its list is short, else a fourth after them:
- Show what Wave B made available, plus the "fix" rows from A2. A stale group reads "Updated 8 min ago" with Retry; empty words like "All caught up" only after a load that worked. Remove "only this week" and "Not shown here". Extend that folder's live.test.tsx.

Wave D, checks:
- One reviewer per design (fresh context), demo backend on port 8797, 1440x900 and 1280x800: all eight pages next to that design's gallery version (`/gallery/?v=<folder>`). At most 5 findings each. One fix round, a second only for broken things, then stop and report.
- **D2, with me present.** Ask first, and give me the list of steps. Use only test windows you open (TextEdit, a test Chrome window, a test folder in VS Code), a test workspace and a test note. In each design: go to, hide, close, reopen, lock, file, Open all, Close with a note, save tabs, edit a note, change it outside, Reload and Keep mine. `hs -c` can hang although the command ran: never repeat a command with side effects. Clean up only what you made.

Wave E, you: `make test`, `make lint`, `make build` (under `caffeinate -i`), version 0.12 (fe/App.tsx `BUILD`, app/Info.plist, backend/waypoint/__init__.py, backend/tests/test_app.py), decisions.md, the Styles line in AGENTS.md, README, features, PROGRESS. **Then stop and ask me before Ship.**

Ship, only after I say yes: back up waypoint.db, switch `~/Programming/waypoint` to a new branch `installed-0.12` at build-0.12, `make build`, `make restart-agent`, `make install-app`, check `/health` says 0.12.0 and the four designs open in the app. To undo: switch back to `installed-0.11` and repeat. No push or merge to main without my yes. Finish with the vault handoff.

## Token rules
- Never read a design folder whole (each is about 250 KB). Use the lines above, or Grep first.
- Briefs under 40 lines: goal, files, the facts that apply (paste the line, not the file), acceptance command, "return result JSON only". Workers don't read this document.
- scout (haiku) for A2 only. implementer (sonnet, medium effort) for B and C. reviewer (sonnet) in D only; you review B and C from the diff stat, the tests and the risky hunks.
- Codex only if I say so. Model: `CODEX_MODEL=gpt-5.6-sol`.
- Workers test their own files; you run the full suite once per wave. Logs with `tail -n 30`, only on failure. Screenshots stay with the reviewers; you open at most one per design.
- After each wave: commit, two lines in .agents/PROGRESS.md, the state to me in three lines, and suggest `/clear`. A fresh session resumes from PROGRESS and this file.

## Rules that must hold
- Nothing sends, replies to or drafts mail. Google stays read-only, except the existing add to my internship Sheet. The original email stays sandboxed, with images only after Load images. No model calls are added.
- Logs get verbs and counts, never titles, subjects, URLs, note text or to do text.
- Notes are saved only as the file's own text, through hubNotes.
- No GET changes state. Search stays under 20 ms per keystroke. Switching design keeps the page, the selection and unfinished text.
- One commit per item, `ST-<item>: <what changed>` with 0.12 in the body, body per AGENTS.md, no AI attribution.
