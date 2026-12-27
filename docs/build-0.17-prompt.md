# Build 0.17: check it, change the Mac app's icon, install it

The code is done: branch `build-0.17`, on top of main (0.16). You check it on this Mac and install it when I say yes. What was built and why: the last three sections of `docs/decisions.md`. Don't redesign anything.

## What is in it
- A new icon: a W whose last stroke leaves a broken ring. It is in the Dock, the menu bar and the top bar of every design. The name has its own look in each: neon tube (Wireframe terminal), Zen Dots (Cyber + Mono), characters (Cyber + code), pixels and characters (Code terminal).
- Clearer buttons in all four designs: deleting asks first, a model is picked from a list, plainer words.
- Calmer pictures: a night city with a car in Cyber + code, color and no sweeps in Cyber + Mono, fewer city views in Wireframe terminal.

## Before you start
1. `curl -s http://127.0.0.1:8787/health` says 0.16.0 and `~/Programming/waypoint` is on `installed-0.16`. If not, stop and tell me.
2. `build-0.17` is already a branch in `~/Programming/waypoint` (it is not on GitHub). `git worktree add ../waypoint-017 build-0.17`, then install dependencies there (`cd backend && uv sync`, `cd frontend && npm ci`).
3. Work only in `../waypoint-017`. The running app is served from `~/Programming/waypoint`: don't build or switch branches there until Ship.

## Checks
1. `make test`, `make lint` and `make build` under `caffeinate -i`. Expect 953 UI tests.
2. `make app`. This is the first time the new icon is built and the changed Swift (`makeStatusItem` in `app/Sources/main.swift`) is compiled, so read any error. It must not touch /Applications.
3. Look at the icon it made: `iconutil -c iconset app/build.noindex/Waypoint.app/Contents/Resources/Waypoint.icns -o /tmp/waypoint-017.iconset`, then open `icon_512x512.png`, `icon_32x32.png` and `icon_16x16.png` in it. All three show the W in its ring, on black, with round corners and clear space around the square. `MenuBar.png` and `MenuBar@2x.png` are in the same Resources folder.
4. Demo server (AGENTS.md, port 8797), in WebKit, the four designs at 1280 x 830 and 900 x 600: the top bar fits on its lines, and the characters of the icon and name in Cyber + code and Code terminal line up in rows.

**Then stop and ask me before Ship.** Show me the 512 px icon and the four top bars.

## Ship, only after I say yes
1. Back up the database: `sqlite3 "$HOME/Library/Application Support/Waypoint/waypoint.db" ".backup '$HOME/Library/Application Support/Waypoint/waypoint.pre-0.17.db'"`.
2. In `~/Programming/waypoint`: `git switch -c installed-0.17 build-0.17` (a new branch from it, so it is fine that the worktree holds build-0.17), `cd backend && uv sync`, `cd ../frontend && npm ci`, then `make build` and `make restart-agent`.
3. Change the Mac app's icon: `make install-app`. It builds Waypoint.app with the new icon, replaces `/Applications/Waypoint.app`, and restarts the Dock so the new icon shows (the Dock goes away for a second and comes back). Then check, one by one:
   - It printed "new icon: the Dock was restarted to show it".
   - `open -a Waypoint`: the Dock, Cmd-Tab and `/Applications` in Finder show the new icon.
   - The menu bar shows the W in its ring in one color, not a W in a square. A W in a square means `MenuBar.png` is missing from the app's Resources.
   - If Finder or the Dock still shows the old white W: `touch /Applications/Waypoint.app && killall Finder Dock`. If that doesn't help, tell me to log out and in. Don't delete system caches and don't use sudo.
4. Check the rest: `/health` says 0.17.0, the four designs open in the app, my look settings are kept, Notes still saves. Try deleting only up to the question ("Delete?"), then wait until it goes away: don't delete my data. Counts only: no titles, subjects or URLs in your output.
5. Ask me again before you merge to main and push.
6. Write it down in `.agents/PROGRESS.md`, and finish with the vault handoff (`Obsidian Vault/00 Home/Agents`).

To undo: in `~/Programming/waypoint`, `git switch installed-0.16`, then `make build`, `make restart-agent`, `make install-app`, and `killall Dock` to get the old icon back. The database doesn't change in 0.17, so the copy is only for safety.

## Rules
- Never send email, write to Gmail or change Google scopes. The API key stays in the Keychain and is never shown, logged or written down.
- No AI attribution in commits. The hook rejects it.
- If something needs my decision, ask one short question and keep going with the rest.
