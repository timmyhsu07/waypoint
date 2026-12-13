# Build 0.7 batch (run with the orchestrator workflow in CLAUDE.md)

Raw notes: docs/testing-notes-0.7.md (kept on this Mac only, not in git). Reference images: docs/refs/. Design rules: docs/design-brief.md and AGENTS.md. Where my notes conflict with the brief, follow my notes and record the change in docs/decisions.md (dated).

## Decisions (edit before running; DEC ids so they don't clash with feature IDs)
DEC1 Day bar on Today: base = share of waking hours elapsed (08:00 to 24:00); each event today that has ended adds 20%; cap 100%. Pure function with tests.
DEC2 Teal: new token --teal #39d6c8 in all four themes, used only for the day bar and due dates (replaces the current due color on Today).
DEC3 Workspaces: Classes is renamed Academic everywhere. Fixed workspaces that cannot be deleted or renamed: Academic, Research, Internships, RealTorch, Prep. Others stay editable.
DEC4 Academic weekly agendas live in notes at `workspaces/academic/weeks/<name>.md`, listed in a VS Code style tree with a `.txt` suffix on screen. Name: `2027-w1-jan1-<slug>`; week N starts on Jan 1 + 7(N-1) days; month 3-letter lowercase, day without leading zero. The existing This week page (`week/<year>-w<week>.md`) stays as it is.
DEC5 Inbox: two tabs, ALL and NEEDS REPLY / PRIORITY. Priority is a manual Waypoint-only flag in SQLite (no Gmail labels, scopes stay read-only). Triage labels are no longer shown; leave the triage job running and ask me at the end whether to turn it off.
DEC6 Open in Gmail opens the thread in the Chrome tab group "classwork" (create it if missing; the extension already has tabGroups).
DEC7 Done overlay on Calendar: events marked done and past events. docs/refs/done-overlay.png shows the texture: thin diagonal stripes at about 45 degrees, bright over a dark tint of the same hue, plus the CRT scanlines. Stripe color: Mono red #ff2a2a, Arasaka and Orbital orange #ff6a1f, Ice neon purple #b84dff. The event title stays readable on top (solid backing behind the text).
DEC8 Obsidian: vault "NeetCode 150" at /Users/timmyhsu/Technicals; problem notes in "NeetCode 150/<NN Category>/<NNN Title>.md" (150 notes, 18 category folders; skip "00 Start Here.md", Welcome.md, .obsidian, *.canvas). Store the vault path and folder as Waypoint settings in SQLite, not env.
  Note format: frontmatter `number`, `category`, `status` (now always `not-started`), `language`, `tags`; body has a [LeetCode](https://leetcode.com/problems/<slug>/) link (every note has one: match problems by that slug), a NeetCode link, sections, and a 4-item "- [ ]" checklist.
  Done today is marked inconsistently: the one finished note was renamed "... - Done.md" and has all 4 boxes checked, but its status still says not-started. Read rule: done if status is `done`, OR the filename ends " - Done", OR all 4 checklist boxes are checked.
  Write rule: set `status: done` in frontmatter only. Never rename files, never touch the checklist or body. Done in either place means done in both; never un-mark automatically.
  Import: show the note body read-only in Prep (markdown, code blocks, $math$ as plain text is fine). Zero model tokens.
  Before the first write, copy "NeetCode 150" (without .obsidian) to .agents/backup/obsidian-<date>/.
DEC9 Brainstorms for Today right side, Calendar right bar and Notes right side: 4 to 6 options each in docs/brainstorm-0.7.md, data Waypoint already has, zero model tokens. Do not build them.
DEC10 Zoom: Ctrl/Cmd + and -, Ctrl/Cmd 0 = fit, only on the Map and Workspaces canvases (preventDefault so the page does not zoom). Whole-app zoom is a Control [+] settings row, 70% to 130%, saved.

## Commits
One per item. Title `V7-<item>: <what changed>` (for example `V7-T2: list every deadline with notes`), body per AGENTS.md. First commit: the setup files already in the tree (CLAUDE.md, .claude/, .agents/, .gitignore, docs/testing-notes-0.7.md, docs/refs/, this file) as `V7-0: add orchestrator setup for build 0.7`.

## Phase 0: scout, no edits
Send scout to map each item to files. Known starting points: frontend/src/App.tsx (BUILD), pages/Today.tsx (Top 3 section, footer text at ~line 310), pages/Map.tsx (read-only today), pages/Workspaces.tsx and WorkspaceCard.tsx (cards already drag and resize via PUT /api/nodes/{id}/place), pages/Inbox.tsx, Calendar.tsx and DayColumn.tsx, Prep.tsx, Notes.tsx, Models.tsx, Frame.tsx (Control [+]). Write .agents/PROGRESS.md (item, files, task id, status). Show me the file map and wave plan on one screen, then wait.

## Items
Foundations (sequential)
F1 BUILD = '0.7' in App.tsx.
F2 --teal and --done tokens in all four themes.
F3 Shared canvas hook for Map and Workspaces: pan, zoom 0.25 to 2.0, fit that recomputes on resize and full screen, DEC10 keys, buttons [-] [+] [FIT]. Drag by header in canvas coordinates (pointer delta / zoom), 25 px snap, connectors from the same coordinates on every move. Vitest for coordinate math and fit.
F4 App zoom setting in Control [+] (DEC10).
F5 Data: fixed workspaces (DEC3), notes per workspace, links per workspace, inbox priority flag (DEC5), Obsidian settings (DEC8). Migration plus pytest.

Map and Today
M1 Map uses F3: boxes move by header and keep their positions (reuse /api/nodes/{id}/place); lines follow; zoom and fit. Map stops being read-only for position only.
T1 Remove Top 3. The add field hint becomes `[activity] [due date] [notes]`; typing in that bracket form works, and the current one-line grammar (#box, day, length, ! ~) still works. Parser tests.
T2 Deadlines lists every upcoming deadline, not only this week, sorted by date: `Group Presentation → [Due Dec. 10] → Lead a short warm-up for the group`. `[Due ...]` in --teal; notes part optional.
T3 Remove "Built by code from your calendar, inbox and to do list · 0 tokens" from Today's left bar.
T4 Keep Next event; remove the email needing reply section from Today.
T5 Day bar (DEC1, DEC2).

Workspaces and Notes
W1 Workspaces uses F3. In the selected workspace: tabs at the top, then its to dos with an add field, then its notes (list plus New note, each opens in Notes).
N1 Notes "Links": useful website links per workspace (add, edit, open).
N2 Notes says "workspaces", not "boxes". Move notes `boxes/<box>.md` to `workspaces/<name>.md` with git mv in the notes repo, keep the waypoint:todos markers working, update links.
N3 Academic weekly agendas tree (DEC4), styled like timothyhsu.dev; "+ Add week".
N4 Research folders "Time Series" and "GLIMPSE".
N5 Internships and RealTorch: plain pages; "+ New page" with an auto-date toggle (YYYY-MM-DD in front of the title).
N6 Remove the linked to dos panel (right side stays empty for now, DEC9). Footer keeps only "last commit <time>".

Inbox
I1 Confirm only my Gmail account primary inbox is shown; remove anything else.
I2 Tabs and priority button (DEC5); a flagged thread stays in ALL; pressing again unflags.
I3 ORIGINAL renders the email as sent: DOMPurify (already a dependency) into a sandboxed iframe, scripts off, remote images off until "Load images". Original HTML never goes to the model router or the logs.
I4 OPEN IN GMAIL button (DEC6).
I5 SYNC NOW button (POST /api/google/sync). Remove the footer shown in docs/refs/inbox-ref.png: the "Triage: built-in rules first, then one batched model call · last ..., N labeled" text and the TRIAGE NOW button (triage labels are hidden under DEC5).

Calendar
C1 Overlapping events sit side by side in lanes (a work block and a lab meeting). Lane layout as a pure function with tests.
C2 Event text shrinks to fit its block; max = current default, min 8 px.
C3 Done overlay (DEC7): HUD with CRT scanlines and diagonal stripes in the theme's done color; no flicker with reduced motion.

Prep
P1 A practice timer (start and stop) that adds to this week's hours; saved; the weekly total resets with the ISO week.
P2 A problem is a LeetCode or NeetCode URL (validate; title from the slug). Remove the attempts and minutes fields; keep the review schedule.
P3 Obsidian sync behind a SYNC button (DEC8): import each problem's note (read-only view in Prep) and merge done state both ways. Split P3a read and import (tests against a fake vault in backend/tests/fixtures), P3b write-back, P3c UI. Before P3b writes to the real vault, show me the change for 3 notes and wait.

Models
X1 Declutter: fewer columns, bigger rows, clean at 125% and 150% app zoom. Right side: collapsible sections per account and per job (model, fallback, last run, tokens today, errors) from data that already exists.

## Order
1. Phase 0, then wait for me.
2. F1 to F5.
3. Wave A (parallel only where files are disjoint): M1, T1 to T5, I1 to I5, C1 to C3, X1.
4. Wave B: W1, N1 to N6.
5. Wave C: P1, P2, P3a, P3b (checkpoint), P3c.
6. DEC9 brainstorm doc.
After each wave: `make test`, `make lint`, `make build`; update PROGRESS.md; report in 10 lines or fewer and tell me which pages to look at (I check them on the demo server, `cd backend && WAYPOINT_SYNC=0 uv run python -m waypoint.demo <scratch dir>`, or after `make restart-agent`).

## Routing
Codex: F3, F5, C1, the T1 parser, DEC4 naming, P3 backend. Claude implementer: UI items. Do F1, T3, T4, N6 and the I5 text removal yourself.
