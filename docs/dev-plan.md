# Development plan: working prototype by Sunday Dec 6

Written Wed Dec 2. Calendar check: Thu workout 10:00-11:40; Fri workout 8:00-9:00 and work 9:00-11:30; nothing on the primary calendar Sat or Sun. Finals season is close, so the plan keeps weekday work to evenings and has cut lines.

## What "prototype done" means
By Sunday night, on my Mac, every day from Monday:
1. Ctrl-Option-Space opens Waypoint on whatever Space I'm on; I can find any open window or Chrome tab by typing and jump to it with Enter.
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

## Milestones (decided 2026-12-03; replaces the day-by-day schedule, dates stay as targets)
Claude builds every milestone; I answer questions and do the steps only I can do (macOS permissions, my Google account). Each milestone is a vertical slice with a "done when" check. Work lands on the `prototype` branch with one commit per feature ID, and `main` fast-forwards when a milestone's check passes. Spike results that shaped this: docs/spikes.md.

| M | Slice | Feature IDs | Done when | Needs me | Target |
|---|---|---|---|---|---|
| M0 | Setup and spikes | | Spikes have results in spikes.md; shell decided | Accessibility for Hammerspoon (done); 2-Step Verification and the Cloud terms for timmyhsu07 | Thu Dec 3 |
| M1 | Skeleton | K2, K6, colorways | `pytest -q` and `npm run build` pass; `/health` answers; the UI loads in the Hammerspoon webview in each colorway | | Thu-Fri |
| M2 | Jump to any window | N10, N3, N9, P1, K7 phase 1 | Ctrl-Option-Space on any Space, full-screen apps included, shows Waypoint there; type, Enter focuses the window and Waypoint hides; open under 100 ms, search under 20 ms | | Sat morning |
| M3 | Nodes and window modes | N1, N4, N5, P2, P3 | My windows are filed into RealTorch, Research, Internships, Waypoint and Classes and survive a restart; Cmd-K Store, Close, Lock, Move work; locked windows refuse Store and Close; Enter drills into a node, Esc backs out | | Sat afternoon |
| M4 | Chrome tabs and the Terminal look | L2, L3, N9 | Typing part of a tab title and Enter focuses that tab; the switcher has the Terminal look (themes Orbital, Ice, Scarlet, Tokyo) and says Box | Load the unpacked extension once | Sat evening (cut line 8 PM) |
| M5 | Google and the app frame | K1, O1, B1, B4, C5, C6, K7 | The Calendar page shows this week's real events with free time, today marked; Enter on an email reads it in the HUD; Original lands on the same thread in Gmail | One consent click | Sun morning (cut line 1 PM: unread count only) |
| M6 | Today | D1, D4, A1, O4 | Opening Waypoint shows today: agenda with free blocks, top tasks by priority, unread count, zero model calls | | Sun afternoon |
| M7 | Model router | K6, K8, K9 | `router.call(job, input, schema)` runs the job's model on Claude Pro, falls back to the API key from the Keychain when Pro is at its limit or down, keeps cooldowns across a restart, and logs every attempt | Optional: an Anthropic API key in the Keychain | Sun afternoon |
| M8 | Finish | packaging stage 1, O9 | After a restart and login the hotkey works without starting anything; O9 numbers recorded; top friction fixed; `v0.1-prototype` tagged; static Grid City map if time | One restart | Sun evening (cut line 5 PM: map stays static) |

What the spikes changed:
- K7 phase 1 shell: the React UI runs in a Hammerspoon webview that joins every Space (S2), served by the backend at http://127.0.0.1:8787. No Chrome "Install page as app" step.
- N3 window inventory: a sweep through every Space when Hammerspoon starts, a rescan of the current Space on each Space change, and window events (S1). Chrome windows and tabs also come from the extension (M4).
- K6: `claude -p` runs with `--safe-mode --tools "" --strict-mcp-config --no-session-persistence` (S5b: ~1.5K instead of ~40K tokens per call).

Ports and paths: backend 8787 and Hammerspoon helper 8788 (both 127.0.0.1 only), Vite dev server 5173. Data in `~/Library/Application Support/Waypoint/` (SQLite, Google client and token), logs in `~/Library/Logs/Waypoint/`.

## How milestones run
1. Plan each milestone before coding it (feature IDs, files, done when) in docs/superpowers/plans/, and wait for my approval of the plan; then build it test-first where AGENTS.md asks for tests.
2. One commit per feature ID (`N10: push window events`); decisions go in decisions.md as they happen.
3. Check the milestone's "done when" on the real Mac before moving on; anything annoying goes in friction.md.

## Risks and fallbacks
| Risk | Fallback |
|---|---|
| Hammerspoon can't focus a window on another Space reliably | S1: focusing a known window works (11-14 ms + the Space animation). Windows on unvisited Spaces are found by the startup sweep |
| Hotkey conflicts (⌥Space is Raycast's default) | Decided: Ctrl-Option-Space |
| Google OAuth consent screen friction | Decided: publish unverified for personal use (Testing mode signs out every 7 days); token stored locally |
| Chrome app window can't be summoned fast enough | S2: replaced by a Hammerspoon webview (2-4 ms, every Space) |
| Time | Cut lines above |
