# Build 0.9: side panels, the picked options from docs/brainstorm-0.7.md

Use the orchestrator workflow in CLAUDE.md. You plan, brief, verify and commit; workers write the code. Read .agents/PROGRESS.md first and add a "Build 0.9: side panels" section to it.

## Picked options (build only these)
Today, right side (keep Next event at the top, then these in order):
- SP-T1 Free time left
- SP-T2 Week load
- SP-T3 Practice
- SP-T4 Workspaces at a glance
Calendar, right bar (keep Next event and the day's list):
- SP-C1 Mini month
- SP-C2 Practice blocks
Notes, right side:
- SP-N1 Links (already built, stays the default)
- SP-N2 Outline
- SP-N3 Links both ways
- SP-N4 Recent pages
- SP-N5 Page history
- SP-N6 Page stats
Not picked, do not build: Priority mail, Done yesterday, Week totals, Deadlines this week, Done count, Clashes.

## Decisions (defaults, I may have edited these)
DEC1 Free time: gaps between now and 24:00 that no event covers, minus nothing else. Text: `2h 10m free · 3h of to dos due`; to dos due today without a length count as 30m and the text says so with `~`. Past midnight shows `0m free`.
DEC2 Week load: one row per day for the next 7 days, `THU ██████████▒▒ 9.5h`. 12 cells against a fixed 16 h day (08:00 to 24:00). A bar never fills: at most 11 of 12 cells are filled, so the last cell is always empty. A day over 16 h keeps 11 cells and its hours text turns --hot. Load = event hours + to do minutes due that day.
DEC3 Practice is one timer with one source of truth. Store sessions (start, end) in SQLite, not only a weekly total. Prep, Today (SP-T3) and Calendar (SP-C2) all read and control the same timer. Week total resets with the ISO week, target 12 h. Only one session can run at a time; a session left running over 4 h is closed at 4 h and marked in the Log.
DEC4 Practice blocks: faint blocks in their own narrow lane on the week grid (hatched, theme color, under events), plus a list in the right bar: `MON 7:10 PM  45m` and this week's total. A running session grows live. Never written to Google Calendar (scopes stay read-only).
DEC5 Mini month: 7 x 6 grid, today inverted, a dot under days with any event, `▪` for days over 8 h. Prev and next month buttons. Clicking a day moves the week view to that week and highlights the day.
DEC6 Notes right side has six panels, too many to stack. Use a one-line tab row at the top of the right column: `LINKS OUTLINE BOTH WAYS RECENT HISTORY STATS`, LINKS selected by default, last choice saved. Keys 1 to 6 switch tabs when focus is not in the editor.
DEC7 Outline: headings `#` to `######` from the current editor text, indented by level, updated as I type (debounced 300 ms). Clicking one scrolls to it in Edit and in Preview.
DEC8 Links both ways: two lists, `LINKS HERE` (backlinks, already computed for the current page) and `LINKS OUT` (`[[name]]` links in this page). A link to a page that does not exist shows `+ create`.
DEC9 Recent pages: the 8 most recently saved pages, newest first, with relative time (`12m ago`). Clicking opens the page.
DEC10 Page history: last commit time and the number of commits that changed this page, then the last 5 commit times. From the notes git repo with `git log --follow`, run on page open and after each 5-minute auto commit, never per keystroke. Times only, no commit messages.
DEC11 Page stats: words, open `- [ ]` lines, done `- [x]` lines, last save time. Computed in the browser from the editor text.
DEC12 Workspaces at a glance: each workspace in one row: color square, name, LIVE / MIXED / ASLEEP / EMPTY, open to do count. Fixed workspaces first. Clicking a row opens that workspace.

## Rules
- Match the current look exactly (the Style 1 code-terminal design kept on 2026-12-14): existing right-panel components, section heads, ASCII rules, theme tokens only, all four themes, plain words, no hint text. Do not restyle anything outside these panels.
- Zero model calls. Everything comes from SQLite, the notes folder and its git repo.
- Privacy rules in AGENTS.md hold: never log page names, note text, event titles or to do titles. Tests use fixtures.
- New GET routes are read-only; starting or stopping the timer is POST.
- One commit per item, title `SP-<item>: <what changed>`, body per AGENTS.md.

## Subagents and routing
- scout (haiku): Phase 0 only. Find the right-panel components for Today, Calendar and Notes, the Prep timer code and how it stores time, the backlinks code, the notes save path and the notes git repo code, the workspaces state endpoint. Return path:line refs.
- Codex (`.agents/bin/codex-task.sh`): backend and pure logic, each with tests:
  - F1 practice sessions table, migration, `GET /api/practice`, `POST /api/practice/start`, `POST /api/practice/stop` (pytest)
  - F2 notes history endpoint (DEC10) and recent pages endpoint (DEC9) (pytest against a temp git repo)
  - F3 pure functions in one frontend module: free time (DEC1), week load bars (DEC2), mini month grid (DEC5), outline parser (DEC7), outgoing link parser (DEC8), page stats (DEC11) (vitest)
- implementer (Claude): one per page for the UI, given the brief path only: Today panels, Calendar panels, Notes tabs and panels.
- reviewer: after each page, fresh context, cross-model when Codex wrote the logic. Check the DEC rules above, especially DEC2's never-full bar and DEC3's single source of truth.
- Do yourself: moving Prep's existing timer onto F1 if it is under ~20 lines, and any shared API client types (so parallel workers never edit the same file).

## Order and checkpoints
1. Phase 0: scout, then show me one screen with the file map, the F1 to F3 briefs' scopes and the wave plan. Wait.
2. Foundations F1, F2, F3 (F1 first; F2 and F3 can run in parallel, disjoint files).
3. Switch Prep's timer to F1 and check it still works the same.
4. Wave A in parallel (disjoint files): Today (SP-T1 to SP-T4), Calendar (SP-C1, SP-C2), Notes (SP-N1 to SP-N6).
5. Review each page, at most 2 fix rounds each.
6. After each step: `make test`, `make lint`, `make build`. Update PROGRESS.md. Report in 10 lines or fewer and name the pages to check on the demo server (`cd backend && WAYPOINT_SYNC=0 uv run python -m waypoint.demo <scratch dir>`), with what to try: start practice on Today, see it on Prep and as a growing block on Calendar, stop it from Prep.
