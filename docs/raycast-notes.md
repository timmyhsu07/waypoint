# Raycast as inspiration (2026-12-02)

Sources: raycast.com/blog/how-raycast-api-extensions-work, developers.raycast.com, manual.raycast.com, raycast.com/changelog.

## How Raycast works
- One search bar for apps, files, windows, links, commands, snippets and AI, opened by a hotkey.
- Native shell; extensions are written in React, TypeScript and Node. Raycast renders their React tree as native views (like React Native), so every extension looks like part of the app.
- Each extension runs isolated in a Node worker thread and talks to the app over JSON-RPC, so a broken extension can't take the app down.
- Extensions scale from a script, to a static UI, to full React. Script Commands turn any script with a metadata header into a command; scripts with a text argument can be fallback commands.
- Built in: window management (layouts, move to Space on macOS), Focus sessions that block distracting apps and sites, Auto Quit for idle apps, Quicklinks with arguments, Snippets, clipboard history, menu bar commands.
- Free for personal use; AI and cloud sync are Pro.

## Ideas taken into Waypoint
| Raycast idea | Waypoint feature |
|---|---|
| Every source answers the same search | P1 Provider interface: each module (windows, tabs, tasks, email, calendar, internships, notes) implements `search(query)` and `actions(item)`; the switcher merges results |
| Action panel (Cmd-K on a result) | P2 Action panel: every result has a list of actions (Open, Store, Close, Move to node, Copy link) with single-key shortcuts |
| Push and pop navigation | P3 Enter drills in, Esc goes back, Esc at the root hides the app |
| Frecency ranking | P4 Results ranked by how often and how recently I pick them, stored locally |
| Fallback commands | P5 No match: offer "Add task: <text>", "Add event: <text>", "Search Gmail for <text>", "Search Google" |
| Script Commands | P6 `commands/` folder: any script with a small metadata header becomes a switcher command; quickest way to try an experiment |
| Aliases and per-command hotkeys | P7 Short aliases (e.g. `rt` for RealTorch) and optional hotkeys per node or command |
| Menu bar commands | P8 Menu bar readout: next event countdown and tasks left today |
| Auto Quit | P9 Auto-store: windows idle for N minutes switch to Stored (or Closed for tabs), never if locked or On bar |
| Extension isolation | Each provider runs behind a timeout; a slow or failing provider never blocks the switcher |

## Option considered: build on Raycast (rejected 2026-12-02: building it in-house)
Waypoint's switcher and quick commands could be a personal Raycast extension (React + TypeScript) that calls the Waypoint backend on localhost, while the Grid City board stays its own app window. Raycast would supply the hotkey, search UI, window switching, Focus and Auto Quit; Waypoint supplies nodes, windows, tasks, Gmail, Calendar and the map.
- For: much less to build, native speed, mature window management including moving windows between Spaces.
- Against: depends on a third-party app; the switcher can't use the Grid City look (Raycast renders its own native UI).
