# Friction log

Anything annoying while using Waypoint. One line each, newest at the bottom. This list decides next week's work.

| Date | What happened | Feature ID |
|---|---|---|
| 2026-12-03 | `hs -c 'hs.reload()'` hung the CLI for minutes (the reload drops its message port mid-call); `hs.timer.doAfter(0.2, hs.reload)` returns at once | K7 |
| 2026-12-03 | Opening the shell with `bringToFront(true)` raised it to screen-saver level and `hswindow():focus()` took 30-50 ms; `hs.focus()` after `show()` takes 3-9 ms | K7 |
| 2026-12-03 | The first `screencapture` from VS Code's terminal raised a macOS prompt to let VS Code capture the screen (allowed) | K7 |
| 2026-12-03 | vitest returns an empty string for `theme.css?raw` unless `test.css.include` lists the file | K7 |
| 2026-12-03 | A FastAPI dependency defined inside `create_app` with `from __future__ import annotations` silently became a query parameter (422 on every route) | scaffold |
| 2026-12-03 | `hs -c` often never got its reply although the command ran (10+ times); live checks now run Lua that writes its result to a file | K7 |
| 2026-12-03 | With the screen locked, Accessibility reports no windows (frontmost app: loginwindow), so a scan would erase the visible Space's rows; scans now pause while locked | N10 |
| 2026-12-03 | `hs.window.filter` logs "STILL not registered" for short-lived processes (the `hs` CLI shows up as Hammerspoon, System Settings while it starts); harmless so far | N10 |
| 2026-12-03 | Showing the HUD with `hs.focus()` pulled me from a full-screen Space to the Space where it was last shown; a non-activating panel fixed it | K7 |
| 2026-12-03 | Focusing a window from inside WebKit's message callback raised it without moving to its Space; a 0 s timer fixed it | K7 |
| 2026-12-03 | After a Hammerspoon reload, the first jump to a window on another Space goes to that Space, rescans, then focuses (about 0.7 s more) | N3 |
| 2026-12-03 | While an app hangs, each scan blocks Hammerspoon for about 0.5 s (Accessibility timeout), so the hotkey can lag that long | N10 |
| 2026-12-04 | Storing a full-screen window: the end of the exit animation un-minimized a window minimized during it; Store now waits 1.5 s after leaving full screen | N5 |
| 2026-12-04 | Hiding the HUD (which reactivates the previous app) and showing it again at once: the late activation hides the HUD again | K7 |
| 2026-12-04 | Accessibility can't find a window on another Space by its id, so a script can't refocus it there; activating its app works | N3 |
| 2026-12-04 | Starlette's test client names WebSockets ws://testserver, which TrustedHostMiddleware refuses; tests open ws://127.0.0.1:8787/... | L2 |
| 2026-12-04 | A relay test that waits on a socket hung the whole pytest run instead of failing; pytest-timeout (10 s) now fails it | L3 |
| 2026-12-04 | `open -na "Google Chrome" --args --new-window a b` makes the first URL the active tab, not the last | L3 |
| 2026-12-04 | A tab that is its window's active tab matches twice: the Chrome window row (its title holds the tab title) ties with the tab row and comes first | P1 |
| 2026-12-04 | `hs.window.get(id)` finds only windows on the current Space, so a script can't return to a window on another Space by id; keep the window and app objects instead | K7 |
| 2026-12-05 | The OAuth library's local server answered a single connection: a spare browser connection or a slow consent page left "localhost refused to connect". Waypoint's own receiver serves until the redirect, for up to 10 minutes | K1 |
| 2026-12-05 | Sanitized mail HTML put into the page starts loading its images at once, even before it is shown; re-sanitizing on each render re-fetched them, so the reader sanitizes once per thread | C5 |
| 2026-12-05 | The headless browser kept serving the old build after `make build` until the URL got a cache-buster (`?v=<time>`) | K7 |
| 2026-12-05 | A `<button>` centers its content vertically, so long calendar blocks showed their label mid-block | B1 |
| 2026-12-05 | The demo data showed the real account address as "Me" (it came from the account constant); caught in a screenshot | O1 |
| 2026-12-05 | After Done on a TO DO row the palette keeps the query, so typing straight on appends to it: a check added a stray to do ("ablationCall TA") | D1 |
| 2026-12-05 | `sqlite3 -readonly` can't open the real database from the sandboxed shell ("unable to open database file"); Python's `file:...?mode=ro` URI can | O4 |
| 2026-12-05 | `ruff format --check .` fails on nodes.py, which M6 doesn't touch, so checks ran on the touched files only | D1 |
| 2026-12-05 | `claude -p --json-schema` spends 50-130 output tokens on the tool call around the answer, so the Test job's 50-token cap failed on the first live Test, and the failure read as an outage | K6 |
| 2026-12-05 | A Python script outside backend/ can't import `waypoint` (the package isn't installed); it needs `PYTHONPATH=backend` | K6 |
| 2026-12-05 | The demo's Ollama never runs, so a Test on it adds no tokens; the over-cap check needed a fake API key instead | K2 |
| 2026-12-06 | TextEdit titles a window `perf-a`, not `perf-a.txt`, so the O9 script found no test windows twice; the switch timing took three hands-off windows | O9 |
| 2026-12-06 | One show of 20 took 137 ms from hotkey to painted (median 55 ms), over the 100 ms budget | O9 |
| 2026-12-06 | Ice's route color is near white, so box names on route headers vanished until the headers used dark text | N1 |
| 2026-12-06 | A backend change now needs `make restart-agent`; `make run` and `make dev` need the agent stopped first | Z10 |
| 2026-12-06 | The repo has no formatter config, so `npx prettier --write` used its defaults and rewrote api.ts and shell.ts with double quotes and semicolons; the house style (single quotes, no semicolons, 120 columns) is kept by hand | H1 |
| 2026-12-06 | The demo put today's practice attempts at 08:00 and 09:00, so before 9 a.m. they sorted above one logged a moment ago | H1 |
| 2026-12-06 | Open and Close of a workspace couldn't be tried in the demo, which has no Chrome; the demo now has a stand-in extension | L3 |
| 2026-12-06 | The Codex CLI loads its skills, plugins, browser and computer-use tools even with `--ignore-user-config`: a ping cost 16,866 input tokens until they were turned off and our instructions replaced Codex's | K12 |
| 2026-12-06 | `codex` is a node script and node lives in /usr/local/bin, which the LaunchAgent's PATH leaves out; the backend adds it | K12 |
| 2026-12-06 | After `make restart-agent` the extension reload was sent before the extension reconnected and failed ("Chrome extension not connected"); wait for `/api/tabs` to say connected, then reload | G7 |
| 2026-12-06 | The plan gave the ChatGPT backend K11, already the token usage chart's ID; caught at the docs step, after the commit | K12 |
| 2026-12-06 | The Internships pipeline made the Workspaces middle pane taller than the page, and the pane clipped instead of scrolling, so Tabs and Windows shrank to nothing | G1 |
| 2026-12-06 | The Workspaces live check found no TextEdit windows: from a full-screen Space new windows open on the desktop Space, which the window list doesn't see until it's on screen. The rerun switched to the desktop Space and back. Also `hs -t 5` doesn't bound the wait when the reply never comes | L2 |
| 2026-12-06 | A distributed notification posted from osascript (JXA) never reached Hammerspoon, so the M11 live check's notification steps failed; a small Swift program posting the same way the app does got through | K7 |
| 2026-12-06 | Hammerspoon's console is capped at 100,000 characters and was full, so reading it past its old length showed nothing and hid a warning that had printed; search the console for the line instead | K7 |
| 2026-12-07 | `hs.reload` keeps Hammerspoon's process, so its once-per-process sweep doesn't run again, and windows on Spaces not visited since have no object: Quit and Close did nothing for them | N6 |
| 2026-12-07 | Closing Waypoint.app from full screen sometimes left it on the desktop: the one minimize ran before macOS had finished leaving full screen. Found only by sampling the window every 0.3 s in a live run | K7 |
| 2026-12-07 | A Primary thread can carry both Personal and Updates, so a live check that took Updates threads for outside Primary failed on good mail | O1 |
| 2026-12-07 | Waypoint.app has two windows to Hammerspoon; `allWindows()[1]` isn't the main one, so a live check closed the wrong one and tested nothing. Use `mainWindow()` | K7 |
| 2026-12-07 | A reconnect revoked the sign-in it replaced, as hardening rule 4 said, and Google ended the whole grant: the new sign-in died too and the next sync signed Waypoint out. Rule 4 changed (my OK) | K1 |
| 2026-12-28 | Ctrl-Option-Space reached Hammerspoon but nothing showed: macOS reported the popup's window, 24 days old, as covered, so WebKit had stopped drawing it. Why macOS did is unknown. A new window fixed it; the popup now makes one by itself when a show leaves its page hidden (ST-T9) | M11 |
| 2027-01-01 | When daily sync is due, daily.next is the current timestamp. test_every_part_is_what_its_own_route_answers compares two reads of /api/sync and fails. Fixed by holding the sync clock steady in this test. | S1 |
