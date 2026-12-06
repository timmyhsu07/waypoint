# AGENTS.md

Waypoint: single-user personal hub on my Mac. Raycast-style switcher over windows, tabs, nodes, tasks, mail and calendar, in the Grid City HUD look. Read README.md for the docs map.

## Where things are
- Feature IDs (A1, N9, ...) and scope: docs/features.md. Build schedule and prototype scope: docs/dev-plan.md.
- Stack, data model, layout: docs/stack.md. Switcher keys and window handling: docs/plan-windows-switcher.md.
- Gmail and Calendar behavior: docs/plan-email-calendar.md. Look and colorways: docs/design.md.
- Spike results (what works on this Mac): docs/spikes.md. Read before touching windows, hotkeys, tabs, Google or claude -p.
- Security, 24/7 running and cost guards: docs/hardening.md (final milestone MF, items Z1-Z17). LeetCode prep: docs/plan-prep.md.

## Rules
- One feature per commit. Commit messages have a short title and a real body:
  - Title: `<ID>: <what changed>` under 73 characters, e.g. `N10: push window events`. No period.
  - A blank line, then a body of 3 to 8 lines wrapped at 72: what changed and why; how it was tested (command and result, e.g. `make test: 41 passed`); anything left undone or risky, with its feature ID.
  - No AI attribution: no Co-Authored-By, Claude-Session or "Generated with" lines. Commits are mine only. The hook rejects them.
  - `.githooks/commit-msg` rejects a commit without a body. `make hooks` turns it on and sets `.gitmessage` as the template. Use `git commit -F <file>` or a heredoc, never `-m` with only a title.
- All model calls go through the LLM router (K6, docs/model-routing.md): `router.call(job, ...)`, never a provider directly. Every attempt is logged (K2). API keys come from the macOS Keychain, never from files or env. Default Haiku 5.5, output capped, no extended thinking. Prefer code over a model call. Read docs/token-budget.md before adding one.
- Never put ANTHROPIC_API_KEY in a shell profile; it overrides the Pro login.
- Never send email. Google scopes stay read-only unless a feature ID says otherwise.
- Never commit secrets or local data: .env, credentials.json, token.json, *.db.
- Rules that hold now (docs/hardening.md section 0):
  - Every listening socket binds 127.0.0.1; `hs.httpserver` needs `setInterface("localhost")`.
  - No GET or HEAD route changes state.
  - Gmail goes only through the allowlisted client, and nothing calls send.
  - Secrets go only in the Keychain: never in files, env, logs, URLs or the clipboard.
  - Never log email subjects or bodies, tab titles or URLs, window titles or tokens.
  - The data dir stays outside iCloud Drive, Dropbox and Google Drive.
  - A reconnect revokes the Google refresh token it replaces.
- Tests for parsers, sync, priority scoring and window mode logic. Keep test output short (`pytest -q`).
- Record decisions in docs/decisions.md with the date. Add annoyances to docs/friction.md.

## Commands
- Stack: FastAPI + SQLite (uv), Vite React TypeScript, Chrome MV3 extension, Hammerspoon.
- `make test` runs the backend tests (pytest) and then the UI tests (vitest); `make lint` runs ruff and oxlint.
- `make build` builds the UI into frontend/dist; `make run` serves the API and the built UI on http://127.0.0.1:8787 (only while the LaunchAgent is stopped).
- `make dev` runs the backend with auto-reload; `make ui-dev` runs Vite on http://localhost:5173, proxying /api and /health to 8787.
- The backend runs at login as the LaunchAgent `com.timhsu.waypoint` (Z10, packaging/): `make install-agent` installs and starts it, `make restart-agent` picks up backend changes, `make uninstall-agent` removes it. It runs the venv's Python from backend/, so run `cd backend && uv sync` after a dependency change; launchd restarts it after a crash (within 30 s). `make run` and `make dev` refuse while it runs and print the `launchctl bootout` command that stops it. Errors from before logging starts go to `~/Library/Logs/Waypoint/stderr.log`; `launchctl print gui/$(id -u)/com.timhsu.waypoint` shows its state.
- Watchdog (Z10): Hammerspoon checks `/health` every minute. After 2 failures in a row it sends one notification and shows the "backend down" page; the first check that passes reloads the UI. It never restarts anything. `hs -c 'waypoint.watchdog.state()'` shows `{fails, down, notified}`.
- Map (N1): the first page in the nav; Today stays the page the first show of a day lands on. Read-only: a window row jumps to the window, the Today hub opens Today, a box's header opens the palette inside that box.
- Hammerspoon: `hs -c 'waypoint.shell.show()'` shows the UI; `hs -c 'waypoint.shell.useDev(true)'` points it at Vite (`false` goes back to 8787). Reload the config with `hs -c 'hs.timer.doAfter(0.2, hs.reload)'`: a plain `hs -c 'hs.reload()'` can hang the CLI.
- Hotkey: Ctrl-Option-Space shows or hides Waypoint on any Space, full-screen ones included; Enter jumps to the selected window. `hs -c 'waypoint.windows.sweep()'` flips through every Space on screen to refresh the window list (it runs by itself once per Hammerspoon process); `curl -s http://127.0.0.1:8787/api/windows` shows the list.
- Boxes (called nodes in the code): `curl -s http://127.0.0.1:8787/api/nodes` lists them with their window counts. In the switcher, Enter opens a box, Esc backs out, and Cmd-K opens the selected row's actions (Store, Close, Lock, Move to box).
- Tabs: the Chrome extension in `extension/` is loaded unpacked in Chrome's Timothy profile. Check it with `curl -s http://127.0.0.1:8787/api/tabs | python3 -c 'import json,sys; b=json.load(sys.stdin); print(b["connected"], len(b["tabs"]))'` (counts only: titles are personal). After editing `extension/`, `curl -s -X POST http://127.0.0.1:8787/api/tabs/extension/reload` reloads it.
- Google (K1, O1, B1): `curl -s http://127.0.0.1:8787/api/google/status` shows sign-in and sync state (never a token). In the palette, Connect Google opens the sign-in in the browser (my account only, read-only scopes) and Sync mail and calendar syncs now; it also syncs every 3 minutes and on show if the last sync is older than a minute. `curl -s -X POST http://127.0.0.1:8787/api/google/sync` syncs from a shell. The Desktop client JSON is `~/Library/Application Support/Waypoint/google-client.json`; the refresh token is in the login Keychain (service `Waypoint`, account `google`). Mail and events stay in SQLite: print counts only.
- Visual checks use synthetic mail and events: `cd backend && WAYPOINT_SYNC=0 uv run python -m waypoint.demo <scratch dir>` seeds them and serves the built UI on http://127.0.0.1:8797. It refuses the real data dir.
- Today and to dos (A1, D1, D4, O4): Today is the first page, and the first show of each day (or after the UI loads) lands on it with the palette closed. `GET /api/today` is its digest, built from SQLite with no Google or model call. A to do is typed as one line in Today's add field (A focuses it) or in the palette (Add to do): a title, then optional `#box`, a day (`fri`, `tmrw`, `12.15`), a length (`90m`, `1.5h`) and `!` (high) or `~` (low). `curl -s http://127.0.0.1:8787/api/tasks | python3 -c 'import json,sys; print(len(json.load(sys.stdin)["tasks"]))'` counts open to dos (titles are personal: print counts only).
- Prep (H1, H2, H4): the Prep page lists reviews due (1, 3, 7, 14 and 30 days, then every 60), adds a problem by slug or URL (A focuses the field), shows this ISO week's hours against 12-15 h, the log (click a row's patterns to change them) and pattern coverage, weakest first. In the switcher, `lc` lists what is due and `lc <slug or URL>` offers Log an attempt, which opens Prep with the field filled. Nothing syncs from LeetCode (no account): a new problem's title, difficulty and tags come once from LeetCode's public `question` query, signed out, no cookie. `curl -s http://127.0.0.1:8787/api/prep | python3 -c 'import json,sys; b=json.load(sys.stdin); print(len(b["due"]) + b["more"], len(b["recent"]))'` counts due reviews and logged attempts (print counts only).
- Workspaces (L1-L4, L10, N4): the Workspaces page (third in the nav) lists the boxes as workspaces: windows, to dos, saved tabs and a LIVE, MIXED, ASLEEP or EMPTY state. For the selected one: Open all opens its saved tabs in one new Chrome window (a page already open is moved in, unless it is in another box's window) and reopens its Closed windows; Close… takes a one-line note, saves its Chrome window, parks that window's tabs by each tab's mode (Close; Sleep, discarded in a collapsed "Asleep · <box>" group in another window; Keep live, in a minimized window) and closes its other windows that aren't locked; Save tabs saves the Chrome window used last; File front window here files the window used before Waypoint. On the Map, drag a window row onto a box to file it there. `curl -s http://127.0.0.1:8787/api/workspaces | python3 -c 'import json,sys; w=json.load(sys.stdin); print(len(w), sum(x["tabs"] for x in w))'` counts workspaces and saved tabs (titles and URLs are personal: print counts only).
- Models (K6, K8, K9, K10, K2): the Models page lists the accounts (Claude Pro through `claude -p`, the Anthropic API, Ollama on 127.0.0.1:11434), each with a Test button, and the API key field; then each job's models in order (click one to change it, + Backup, Reset), the run log, the daily token cap with − 10K and + 10K, and cooldowns. Code reaches a model only through the router, `app.state.llm.call(job, ...)`. `curl -s http://127.0.0.1:8787/api/models | python3 -c 'import json,sys; b=json.load(sys.stdin); print([(p["id"], p["connected"]) for p in b["providers"]], len(b["cooldowns"]), b["cap"]["tokens_today"])'` shows the accounts, the cooldown count and today's tokens. The API key is only in the login Keychain (service `waypoint`, account `anthropic-api`): `security find-generic-password -s waypoint -a anthropic-api >/dev/null && echo saved` checks for it without printing it (never add `-w`).
- `hs -c` often never gets its reply although the command ran. Don't re-run a command with side effects because the CLI hung; have the Lua write its result to a file, or check the Hammerspoon console.
- O9 timings: `waypoint.perf.show(n, path)` and `waypoint.perf.switch(n, path, {wid, wid}, {wid = , space = })` show the HUD and switch windows, so run them only in a hands-off window and only on test windows; they write numbers only, as JSON. Search speed is the vitest `src/search/perf.test.ts` (under 20 ms per keystroke at 5x this Mac's data).
- Data: `~/Library/Application Support/Waypoint/waypoint.db` (`WAYPOINT_DATA_DIR` overrides it, as tests do).
