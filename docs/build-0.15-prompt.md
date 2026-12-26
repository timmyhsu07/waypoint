# Build 0.15: finish it, check it, install it

The build is mostly done: branch `build-0.15` on GitHub, on top of main (0.14). You finish four small settings, test it on this Mac, and install it when I say yes. What was built and why: `docs/build-0.15-ui.md` and the last section of `docs/decisions.md`. Don't redesign anything.

## What is in it
- Top bar in groups (Today and Map, Workspaces and Notes, Inbox and Calendar, Prep), then Settings. Cmd 1 to 4, and Cmd ,
- Control opens a dock along the bottom. One Settings page with a search box.
- Notes in year, month and week folders. New Cyber + code buttons.
- Wireframe's Map as a neon city at night: each building's sign names its app and is lit while that window is open, cars are saved tabs, the train is the time of day. "Neon city" turns it off, "Rain" only the rain.
- Cyber + code's sun moves. "Moving sun" turns it off.

## Before you start
1. `curl -s http://127.0.0.1:8787/health` says 0.14.0 and `~/Programming/waypoint` is on `installed-0.14`. If not, stop and tell me.
2. In `~/Programming/waypoint`: `git fetch origin build-0.15:build-0.15`, then `git worktree add ../waypoint-015 build-0.15`. Install dependencies there (`cd backend && uv sync`, `cd frontend && npm ci`).
3. Work only in `../waypoint-015`. The running app is served from `~/Programming/waypoint`: don't build or switch branches there until Ship.
4. Run `make test`, `make lint` and `make build` first, so you know it starts green. Expect 884 UI tests.

## Items
All four are small: do them yourself, one commit each, test first. Settings is `frontend/src/gallery/nav/SettingsPage.tsx`; its `Ask` (a text field) and `Sure` (asks first) are there to reuse. New calls go in `frontend/src/api.ts` and `frontend/src/live/hubMore.ts`, with fakes in `hubMore.test.ts`.

- **S1 Google disconnect.** `POST /api/google/disconnect` exists (backend/waypoint/google_auth.py). Show it only when Google is connected, behind `Sure`: "Mail and calendar stop syncing. Disconnect?" Then drop the "Sign in again" button. Accept: one call after the second click, none after Cancel, and the row then says not connected.
- **S2 Obsidian vault and Prep folder.** `PUT /api/prep/vault {vault, folder}` checks both and is the only way to set them; the generic settings route refuses these keys. Show the current values (`GET /api/settings` has them once set; the defaults are in backend/waypoint/prep/vault_settings.py), and the server's own words beside the field when it refuses. Accept: a wrong path changes nothing and says why.
- **S3 Date new pages.** Each design keeps its own Auto-date switch, on every time. Make the default one saved setting, shown in Settings under Notes and Prep. Accept: off in Settings means the switch starts off in all four designs.
- **S4 Open Settings by link.** `waypoint://open?page=settings`: `Link.pages` in app/Sources/Link.swift, `isPageId` in frontend/src/pages.ts, and `useNav` in frontend/src/gallery/nav/model.ts. Settings is not a ninth page: it opens over the last one. The old Mono layout has none, so there it opens the Map. Also fix this: with Settings open, a link to the page under it must leave Settings.

## Checks
1. `make test`, `make lint`, `make build` under `caffeinate -i`.
2. Demo server (AGENTS.md, port 8797), four designs, all eight pages and Settings, at 1280 x 830 and 900 x 600: nothing overlaps, nothing off the edge, no text under 11 px. Use WebKit too: Waypoint.app runs on it and only Chromium was tried so far.
3. In WebKit, look closely at the two new drawings:
   - Cyber + code's sun: the block characters line up in columns, it stops when the window is hidden, and `top` shows no more than a few percent of one core while the Map is open.
   - Wireframe's city: turn it with `[` and `]`. If a turn looks jerky, draw less while it turns (`fine` in phosphor-terminal/Terrain.tsx), don't remove detail. Check that the glow (`.pt-shine`, blended with `mix-blend-mode`) and the rain (`.pt-rain`, a masked layer) show and cost little; if WebKit repaints the city for them, tell me the numbers.
4. One reviewer (fresh context) on your four commits. At most one fix round.
5. Write what you did and what is left in `.agents/PROGRESS.md`.

**Then stop and ask me before Ship.** Show me a picture of the Map in Wireframe and in Cyber + code.

## Ship, only after I say yes
1. Back up the database: `sqlite3 "$HOME/Library/Application Support/Waypoint/waypoint.db" ".backup '$HOME/Library/Application Support/Waypoint/waypoint.pre-0.15.db'"`.
2. In `~/Programming/waypoint`: `git switch -c installed-0.15 build-0.15` (if git says the branch is in use, that is fine: this makes a new one from it), `cd backend && uv sync`, `cd ../frontend && npm ci`, then `make build`, `make restart-agent`, `make install-app`.
3. Check: `/health` says 0.15.0, the four designs open in the app, Cmd 1 to 4 and Cmd , work, the dock opens, Notes still saves, and my old look settings are kept. Counts only: no titles, subjects or URLs in your output.
4. Ask me again before you merge to main and push.
5. Finish with the vault handoff (`Obsidian Vault/00 Home/Agents`).

To undo: in `~/Programming/waypoint`, `git switch installed-0.14`, then `make build`, `make restart-agent`, `make install-app`. The database doesn't change in 0.15, so the copy is only for safety.

## Rules
- Never send email, write to Gmail or change Google scopes. The API key stays in the Keychain and is never shown, logged or written down.
- Don't try Google disconnect on my real account: it ends the sign-in. Test it with fakes.
- No AI attribution in commits. The hook rejects it.
- If something needs my decision, ask one short question and keep going with the rest.
