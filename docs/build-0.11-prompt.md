# Build 0.11: four new looks in the live app

Orchestrator workflow in CLAUDE.md: you plan, brief, verify and commit; subagents write the code. This replaces the idea of adding these designs to 0.10: build 0.10 is finished and installed, so this is the next build, on top of it. Everything under "Known facts" was checked on 2026-12-23. Don't rediscover it.

## Goal
Waypoint.app offers these layouts on my real data, each theme one click away in the control panel:

| Layout (label) | Style id | Source folder in gallery/variants | Themes (first is the default) |
|---|---|---|---|
| Code | `code_editor` (exists) | code-editor | Orbital, Ice, Arasaka, Scarlet, Tokyo, Phosphor, Amber, Mono, Mono red, Mono blue, Daylight |
| Terminal | `wireframe` | phosphor-terminal | Orbital, Night map, Steel, Amber, Phosphor, Mono red, Mono blue, Ice |
| Cyber | `cyber` | cyber-mono | Mono, Mono blue, Mono red, Steel, Steel light, Orbital, Arasaka, Night map |
| Cyber code | `cyber_code` | cyber-code | Orbital, Glow, Mono, Steel, Amber, Night map |
| Mono | `terminal` (exists) | the original pages | unchanged |
| Contour | `contour` (exists) | contour | unchanged |

The id `terminal` already belongs to Mono, so the wireframe Terminal must be `wireframe`. The version reads 0.11 everywhere.

## Decisions (defaults; I may have edited these)
- DEC1 Base: a new branch `build-0.11` from `installed-0.10` in its own worktree. `~/Programming/waypoint` is what the LaunchAgent runs: don't switch its branch or build in it until Ship.
- DEC2 Copy folders, don't merge. Merging `gallery-round5` gives 13 conflicts, 10 of them in code-editor, which 0.10 rewired. Rejected: the merge; rewriting the designs.
- DEC3 One live hub. The three new designs get all their extra behavior from `gallery/kit/hub.ts` (`useHub(d)`), which today keeps changes for the session only. Make that one layer live and all three work. Rejected: live code inside each design.
- DEC4 Mono and Contour stay. The hotkey popup stays in the Mono look.
- DEC5 Anything not backed by a real route is hidden in the live app or opens Page tools. Never a dead button, never a fake "Saved".

## Known facts (fe = frontend/src)
- Trial copy onto installed-0.10 (8f66cd8): 322 type errors, almost all from fields `viewOf` (fe/gallery/demo.ts:1047) lacks. Adding `accounts runs cooldowns patterns status prepSync storyCheck notePaths tokensTodayK tokens14d memBudgetGb notes` from `s.data` and `now` from `clockOf(s.data.now)` leaves 11, all missing date words: `weekday dateShort dateLong weekRange` (see `nowOf` in code-editor/lib.ts:261 and `rangeText` in demo.ts). The three folders' tests and the coverage test then pass (59). No new npm packages.
- Drop `now.place` ("New Brunswick, NJ" is sample data) in the live app.
- The new designs call `useDemo(start)` directly and ignore `useData`, `theme`, `onTheme`, `style` (fe/gallery/types.ts): cyber-mono/index.tsx:86-90, cyber-code/index.tsx:75-79, phosphor-terminal/index.tsx:57-61. Each also has `const BUILD = '0.9'` and reopens its own last page from localStorage (`recall('page')`): live, the shell owns the page.
- Register a style in: fe/styles/styles.ts (STYLES), fe/styles/loaders.ts, `DESIGNS` in fe/styles/StyleHost.tsx:17, fe/gallery/registry.ts. `StylePicker` then lists it everywhere.
- Setting keys must match `^[a-z][a-z0-9_]{0,39}$`; other keys silently last only for the session. phosphor-terminal's `todosOnMap` breaks this: rename it `todos_on_map`. Values are limited to 10,000 bytes.
- Copy the live pattern of fe/live/actions.ts: `run(label, groups, call, done)`, ids re-read before acting, `Stale` when an item is gone, status lines with verbs and counts only (`doAct` already drops titles).
- fe/live/toData.ts:91 leaves closed windows out, so the hub's Closed, Reopen and Forget have no rows live.
- `useHub` memoizes `events` on `addedEvents` only: live, a new week never shows. Depend on `d.state.data` too.
- `useHub` has its own focus timer (kit/timer.ts). Live must use the shared one (`d.view.focus`, `toggleFocus`, `resetFocus`, `startTodo`), or two timers run.
- **Data loss trap:** the hub makes a page's text with `toMarkdown(blocks)`. For a real note that is lossy (blocks are a summary, and only 12 notes load). Live editing must load `getNote(path)` for the raw text and `version`, save with `saveNote(path, text, version)`, and on `NoteChanged` offer Reload or Keep mine. Never save text built from blocks.
- Version strings: fe/App.tsx:31, app/Info.plist:18, backend/waypoint/__init__.py:3, backend/tests/test_app.py:9.
- code-editor already has coverage.ts and live support from 0.10. It needs only colors.
- Live links for each design and its known gaps: `git show origin/gallery-round5:proposed-designs/round5/README.md`.

## Items
Wave A, you, no subagent (small edits):
- **A1** `git fetch origin gallery-round5:refs/remotes/origin/gallery-round5 && git worktree add ../waypoint-011 -b build-0.11 installed-0.10`, install dependencies there, copy this file (untracked in the main checkout at docs/build-0.11-prompt.md) into its docs/ and commit. Then `git checkout origin/gallery-round5 -- <path>` for frontend/src/gallery/kit and variants/{cyber-mono,cyber-code,phosphor-terminal}, plus proposed-designs/round5. Extend `viewOf`. Accept: `npx tsc -b` 0, those folders' vitest green.
- **A2** Register the three styles, pass `useData`, `theme`, `onTheme` and `style` through each index.tsx, use the app's build number, ignore the remembered page when live, set the version to 0.11. Accept: tsc 0, `styles` tests, each layout opens on the demo backend.

Wave B, three implementers at once (disjoint files):
- **B1** New fe/live/hubWork.ts: windows (go to, hide or show, close, reopen, lock, file, forget), workspaces (open all, close with a note, add) and to dos (edit, today, delete, add into a box, focus). Uses `patchWindow forgetWindow updateTask deleteTask createTask openWorkspace closeWorkspace` and shell messages. Adds closed windows to the data. Tests with fakes, as in actions.test.ts.
- **B2** New fe/live/hubNotes.ts: open, save after 1 s, conflict, create, delete, week page, links (`addLink editLink deleteLink`). A test proves a note with a table, a code block and nested lists is byte-identical after open, edit one word, undo, save.
- **B3** Code's eleven themes: bring over themes.ts, themes.test.ts and the theme parts of code-editor.css, keep 0.10's live rules (`.style-host ...`) and `StylePicker`, and add the ids to STYLES. Where 0.10 has its own Ice and Arasaka, gallery-round5's win.

Then you (**B4**): `useLive` returns these as `d.hub`; `useHub` uses them when `d.live`, and the events and timer fixes go in. Extend privacy.test.ts to every hub action.

Wave C, three implementers at once, one design folder each:
- **C1** Terminal, **C2** Cyber, **C3** Cyber code: `StylePicker` in the control panel in the design's own look; hide or route to Page tools whatever has no route (DEC5); 9 workspaces, 40 windows, 60 to dos and an empty account all fit; loading is not shown as empty. Add live.test.tsx like code-editor's. Everything not listed here stays as designed.

Wave D: one reviewer per new design (fresh context) on the demo backend (`cd backend && WAYPOINT_SYNC=0 uv run python -m waypoint.demo <scratch>`, port 8797): walk its coverage.ts at 1440x900 and 1280x800 in the default theme, then Map and Today in the other themes, and switch between all six layouts on each page. Returns at most 5 findings. Fix, at most 2 rounds, then stop and report.

Wave E, you: `make test`, `make lint`, `make build`; decisions.md, the Styles line in AGENTS.md, docs/features.md, PROGRESS. **Then stop and ask me before Ship.**

Ship, only after I say yes: back up waypoint.db, switch `~/Programming/waypoint` to a new branch `installed-0.11` at build-0.11, `make build`, `make restart-agent`, `make install-app`, check `/health` says 0.11.0 and all six layouts open in the app. To undo: switch back to `installed-0.10` and repeat. No push or merge to main without my yes. Finish with the vault handoff.

## Token rules
- Never read a design folder whole (each is about 250 KB). Open files only at the lines given above, or Grep first.
- Briefs under 40 lines: goal, files, the facts above that apply (paste the line, not the file), acceptance command, "return result JSON only". Don't ask a worker to read this document.
- scout (haiku) only when a location is unknown. implementer (sonnet, medium effort) for B and C. reviewer (sonnet) in D only; you review B and C from the diff stat, the tests and a skim of risky hunks. Read B2's diff in full.
- Codex only if I say so, for Claude's limit. Model: `CODEX_MODEL=gpt-5.6-sol`.
- Workers test their own folder only. You run the full suite once per wave. Read logs with `tail -n 30`, and only on failure.
- Screenshots stay with the reviewer; you open at most one per design.
- After each wave: commit, write two lines in .agents/PROGRESS.md, tell me the state in three lines, and suggest `/clear`. A fresh session resumes from PROGRESS and this file.

## Rules that must hold
- Nothing sends, replies to or drafts mail. Google stays read-only, except the existing add to my internship Sheet. No model calls are added.
- Logs get verbs and counts, never titles, subjects, URLs, note text or to do text.
- Tests and demos use synthetic data. Don't close, quit or move my real windows while testing.
- Search stays under 20 ms per keystroke (src/search/perf.test.ts). Switching layout keeps the page, the selection and unfinished text.
- One commit per item, `ST-<item>: <what changed>`, body per AGENTS.md, no AI attribution.
