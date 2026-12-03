# Development plan: working prototype by Sunday Dec 6

Written Wed Dec 2. Calendar check: Thu workout 10:00-11:40; Fri workout 8:00-9:00 and work 9:00-11:30; nothing on the primary calendar Sat or Sun. Finals season is close, so the plan keeps weekday work to evenings and has cut lines.

## What "prototype done" means
By Sunday night, on my Mac, every day from Monday:
1. ⌥Space opens Waypoint; I can find any open window or Chrome tab by typing and jump to it with Enter.
2. Windows are filed into nodes I created (RealTorch, Research, Internships, Waypoint, Classes), with On bar / Stored / Closed / Lock working.
3. Opening it shows today: calendar agenda, tasks by priority, unread mail count, in a colorway.
4. Every model call and job is logged; token use is near zero.
5. It starts by itself at login and restarts if it crashes (packaging stage 1).

## Prototype scope (from features.md)
| Must (prototype) | Feature IDs |
|---|---|
| App shell and hotkey | K7 phase 1 |
| Window inventory and actions | N3, N10, N5 |
| Switcher | N9, P1, P2, P3 |
| Nodes and Parking lot (via switcher actions; map drag later) | N1, N4 |
| Chrome tabs in search, focus a tab | L2 (basic), L3 (basic) |
| Google sign-in, calendar agenda, Calendar tab | K1, B1, B4 |
| Gmail inbox list, read in HUD, Original toggle | C5 (read-only), C6 |
| Tasks with priority | D1, D4 |
| Today panel, template digest, zero tokens | A1, O4 |
| Local-first sync, run log, LLM module stub | O1, K2, K6 |
| Colorways | design.md CSS variables |

| Cut line | Drop in this order if behind |
|---|---|
| Saturday 8 PM behind | Chrome tabs (L2/L3) move to next week |
| Sunday 1 PM behind | Gmail reader (C5/C6) moves; keep the unread count only |
| Sunday 5 PM behind | Grid City map stays a static view; switcher and Today panel are the prototype |

| Next week and after | Feature IDs |
|---|---|
| Composer and drafts | C7, C8 |
| Voice add and quick add | B5, B6 |
| Email triage, rules, batching | C1, O2, O3 |
| Internships and prep | G1-G6, H1-H4 |
| Map interactions: driving, build mode, drag to file | N4 drag, design.md driving |
| Park modes and scroll restore | L10, L11 |
| Tauri Waypoint.app, menu bar, autostart, Python sidecar, signed with the free Apple Development certificate (docs/packaging.md stage 2) | K7 phase 2 |

## Schedule

### Thu Dec 3, evening (about 1.5 h): spikes
Each spike is a throwaway script in `spikes/` with a pass/fail line in `docs/spikes.md`. A failed spike changes the plan before any real code exists.
- S1 Hammerspoon: list every window with app, title and Space; focus one on another Space.
- S2 Hotkey: ⌥Space shows and hides a Chrome app window.
- S3 Extension: a localhost request makes Chrome focus a given tab.
- S4 Google: desktop OAuth client, read today's events and the last 10 inbox subjects (create the Google Cloud project and enable Gmail and Calendar APIs first).
- S5 Claude: `claude -p --output-format json --json-schema ...` from Python returns parsed JSON and a usage block.

### Fri Dec 4, evening (about 2 h): scaffold
- Repo layout from stack.md: `backend/`, `frontend/`, `extension/`, `hammerspoon/`, `spikes/`.
- Backend: FastAPI, SQLite in WAL mode, tables `nodes`, `windows`, `tasks`, `events_cache`, `emails`, `runs`, `settings`; `/health`.
- Frontend: Vite React TS, colorway CSS variables copied from the canvas, empty switcher shell.
- K2 run log and K6 LLM module (both backends behind one function, Pro first).
- launchd plist for the backend; `git init`, first commit; AGENTS.md gets the real build and test commands.
- Done when: `pytest -q` and `npm run build` pass, `/health` answers, frontend opens as a Chrome app window.

### Sat Dec 5
- 9-12, windows: N10 Hammerspoon pushes window events to the backend; N3 inventory in SQLite; N5 focus, store, close, lock endpoints. Done when: opening and closing apps updates the table within a second, and focus works across Spaces.
- 1-4, switcher: port board D to React (N9, P1, P2, P3) over an in-memory index; K7 hotkey toggle. Done when: ⌥Space, type, Enter jumps to the window; Cmd-K actions work; O9 budgets hold (open under 100 ms, search under 20 ms).
- 5-8, nodes and tabs: N1 create, rename, remove nodes; N4 Parking lot and "Move to node" action; L2/L3 extension reports tabs and focuses them. Done when: my current Spaces are filed into nodes and survive a restart.

### Sun Dec 6
- 9-12, Google: K1 sign-in; B1 calendar sync with sync tokens; B4 Calendar tab; C5 inbox list and HUD reader (read-only); C6 Original toggle via the extension. Done when: Today shows real events; Enter on an email reads it in the HUD; Original lands on the same thread in Gmail.
- 1-4, today: D1 tasks and D4 priority; A1 template digest (O4) on open; Grid City overview rendering nodes as districts (static first).
- 5-8, finish: install stage 1 of docs/packaging.md (backend LaunchAgent with KeepAlive, Hammerspoon at login, Chrome-installed Waypoint app) and confirm everything comes back after a restart; fix the top items in `docs/friction.md`, check O9 numbers, write decisions, tag `v0.1-prototype`, plan next week from the friction list.

## How each block runs (agentic workflow)
1. One Claude Code session per block, started from the repo root so AGENTS.md loads.
2. Plan mode first: name the feature IDs, files and the "done when" line; approve the plan, then implement.
3. Independent pieces in parallel with separate worktrees, e.g. the extension (L2/L3) and the backend window endpoints, then merge.
4. Tests for parsers, sync and priority scoring; a commit per feature ID (`N10: push window events`).
5. `/clear` between blocks; log anything decided in decisions.md before closing the session.

## Risks and fallbacks
| Risk | Fallback |
|---|---|
| Hammerspoon can't focus a window on another Space reliably | Raise the app first (`app:activate()`), then the window; worst case, focus by app |
| Hotkey conflicts (⌥Space is Raycast's default) | Pick another chord, e.g. Hyper-Space |
| Google OAuth consent screen friction | Keep the app in Testing mode with my account as a test user; token stored locally |
| Chrome app window can't be summoned fast enough | Keep it open and hidden instead of closing it |
| Time | Cut lines above |
