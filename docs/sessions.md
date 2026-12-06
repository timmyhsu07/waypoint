# Claude Code session prompts

One session per block in docs/dev-plan.md. Start each from the repo root (`cd ~/Programming/waypoint && claude`) so AGENTS.md loads. Use plan mode first (Shift-Tab), approve the plan, then let it build. `/clear` between blocks. Fill in anything in [brackets].

## Fri: scaffold
```
Read docs/stack.md, docs/dev-plan.md (Fri section) and docs/spikes.md results.
Scaffold the repo per stack.md: backend/ (FastAPI, SQLite in WAL mode, uv, pytest, ruff),
frontend/ (Vite React TypeScript, strict), extension/ (MV3, start from spikes/s3_extension),
hammerspoon/ (init module the user dofile()s).
Create the tables from stack.md's data model (nodes, windows, tasks, events_cache, emails, runs, settings).
Implement K2 (runs table + a log_run helper) and the LLM router from docs/model-routing.md:
K6 router.call(job, input, schema), K8 accounts (claude via claude -p as in spikes/s5_claude.py,
anthropic API key read from the macOS Keychain with keyring), K9 error classification and cooldowns
with tests on real error strings, job specs and backups in settings. Every attempt logged to runs,
output capped. No Ollama yet.
Add /health. Copy the four colorway CSS variable blocks from proposed-designs/canvas/Main.dc.html
into frontend/src/theme.css. Add a launchd plist template for the backend.
Update AGENTS.md with the real build, run and test commands.
Done when: pytest -q passes, npm run build passes, /health answers, the frontend opens with
`open -na "Google Chrome" --args --app=http://localhost:5173`.
Commit per piece: "K2: ...", "K6: ...", "chore: scaffold ...".
```

## Sat 9-12: windows (N10, N3, N5)
```
Feature IDs: N10, N3, N5. Read docs/plan-windows-switcher.md and docs/spikes.md (S1 result).
In hammerspoon/: an hs.window.filter (all Spaces) that POSTs window created/destroyed/focused/
title-changed events to the backend, plus a tiny hs.httpserver on localhost that accepts
focus/minimize/unminimize/hide/close by window id. Backend: /windows endpoints, upsert into the
windows table, mode and lock columns, actions that call Hammerspoon. Store saves a pointer
(url or file path when known) before close. Tests for the upsert and mode logic.
Done when: opening and closing apps updates the table within 1 s; focus works across Spaces;
locked windows refuse store and close.
```

## Sat 1-4: switcher (N9, P1, P2, P3, K7)
```
Feature IDs: N9, P1, P2, P3, K7 phase 1. Port proposed-designs/canvas/Switcher.dc.html to React
in frontend/src/switcher/: same keys and behavior as the table in docs/plan-windows-switcher.md.
P1: a provider interface (search(query), actions(item)) with providers for nodes, windows and
commands now; each provider has a timeout. Index lives in memory, refreshed from the backend over
a websocket. Hammerspoon hotkey toggles the app window (spikes/s2_hotkey.lua is the starting point;
hotkey [Ctrl-Option-Space]). Hide after focusing a window.
Done when: hotkey to visible under 100 ms, search under 20 ms with ~200 items (add a perf test, O9),
Enter focuses the window, Cmd-K actions work, Esc behaves as the table says.
```

## Sat 5-8: nodes and tabs (N1, N4, L2, L3)
```
Feature IDs: N1, N4, L2, L3. Nodes CRUD (create, rename, remove; removing moves items to the
Parking lot) via backend endpoints and switcher commands. "Move to node" action on windows (M).
Parking lot node holds unassigned windows. Extension (from spikes/s3_extension): report tabs and
tab groups, focus a tab on command; add a tabs provider to the switcher.
Done when: my current Spaces are filed into nodes (RealTorch, Research, Internships, Waypoint,
Classes) and survive a backend restart; typing part of a tab title and Enter focuses that tab.
Cut line: if it's past 8 PM, stop L2/L3 and commit what works.
```

## Sun 9-12: Google (K1, B1, B4, C5, C6, O1)
```
Feature IDs: K1, B1, B4, C5, C6, O1. Read docs/plan-email-calendar.md. K1: OAuth as in
spikes/s4_google.py, token stored locally (git-ignored), read-only scopes. B1: calendar sync with
sync tokens into events_cache; free blocks computed in code. B4: "Calendar" command focuses the
existing Google Calendar tab via the extension, opens one if none. C5: inbox list (metadata only)
and a read-only HUD reader (text/plain part, else DOMPurify-sanitized HTML, images off by default).
C6: Original toggle focuses the Gmail tab at #search/rfc822msgid:<Message-ID>. O1: the UI reads
only from SQLite; sync runs in the background and on demand. No model calls in this block.
Done when: Today shows real events; Enter on an email opens it in the HUD; Original lands on the
same thread in Gmail.
```

## Sun 1-4: today (D1, D4, A1, O4)
```
Feature IDs: D1, D4, A1, O4. Tasks table with node, due, status, importance; quick add from the
switcher fallback ("Add task: ..."). D4 priority score in code with unit tests. A1/O4: a Today
panel filled by a code template (schedule with free blocks, deadlines this week, unread count,
top 3 tasks). Zero model calls. If time is left: a static Grid City overview rendering nodes as
districts from proposed-designs/canvas/Main.dc.html.
Done when: opening Waypoint shows today correctly with my real calendar and tasks.
```

## Sun 5-8: finish
```
Go through docs/friction.md top to bottom and fix what takes under 20 minutes each. Run the O9
perf tests and record the numbers in docs/decisions.md. Update README status, tag v0.1-prototype,
and draft next week's plan in docs/dev-plan.md from the friction list.
```

## Sun 5-8 add-on: packaging stage 1
```
Follow docs/packaging.md stage 1. Finish the backend LaunchAgent plist (RunAtLoad, KeepAlive, logs to
~/Library/Logs/Waypoint/), add `make start`, `make stop`, `make logs`, and document Hammerspoon
"Launch at login" plus the Chrome "Install page as app" step in README.
Done when: after a full restart and login, the hotkey works without me starting anything.
```

## Next week: Waypoint.app (packaging stage 2, K7 phase 2)
```
Follow docs/packaging.md stage 2. Add Tauri v2 to frontend/ (src-tauri/), reuse the React app.
Tray icon and no Dock icon; global shortcut shows and hides the window; autostart plugin.
Bundle the Python backend as a sidecar built with PyInstaller; Tauri starts and stops it.
Sign with my free Apple Development certificate (find it with
`security find-identity -v -p codesigning`) as the signing identity so the Accessibility
permission survives rebuilds. No notarization, no paid developer program.
Add `make install`: build, copy Waypoint.app to /Applications, restart it. Retire the LaunchAgent
and the Chrome app window once this works.
Done when: Waypoint.app starts at login from /Applications, lives in the menu bar, and a rebuild
does not re-prompt for Accessibility.
```
