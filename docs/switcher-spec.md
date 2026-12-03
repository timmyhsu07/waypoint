# Waypoint switcher: decision and interaction spec

Copy of the Claude project doc `claude/switcher-spec.md`, saved 2026-12-03.

Decided 2026-12-02: the switcher is built in-house and works like Raycast (hotkey, type, arrows, Enter drills in, Cmd-K actions, Esc back), in the Grid City look and colorways. Not a Raycast extension. Project renamed from hsu-board to Waypoint on 2026-12-03.

Prototype: board D on the design canvas, https://claude.ai/artifact/Kmn5GQMT17FzHfbhEFhMsF#artboard-Switcher

Source of truth: ~/Programming/waypoint/docs/plan-windows-switcher.md. Build schedule: ~/Programming/waypoint/docs/dev-plan.md (prototype by Sunday Dec 6).

## Keys
| Key | At the root | Inside a node | Action panel open |
|---|---|---|---|
| Type | Filter everything; aliases match exactly (`rt` = RealTorch, `wp` = Waypoint) | Filter this node's items | |
| Up / Down | Move selection | Move selection | Move selection |
| Enter | Node: drill in. Window or tab: focus it, hide Waypoint. Task, mail, command: open or run | Same | Run the selected action |
| Cmd-K | Open the action panel for the selection | Same | Close it |
| Single letter | | | Run that action (S Store, C Close, L Lock, M Move) |
| Esc | Clear the query, then hide | Back one level | Close the panel |

## Behavior
- Empty root shows nodes, On-bar windows and commands. Typing searches every provider (P1).
- No match: fallback rows "Add task: …", "Add event: …", "Search Gmail for …" (P5).
- Results grouped by kind (Nodes, Windows, Tabs, Tasks, Mail, Commands); windows show their mode tag (BAR, STORED, CLOSED, LOCK).
- Footer always says what Enter and Esc will do right now.
- After focusing a window, Waypoint hides; the hotkey brings it back.

## Real-app mapping
- Search box and list: React in the app window (K7), data from the in-memory index built from SQLite (O1).
- Focus a window: backend → Hammerspoon `win:focus()`; macOS moves to the window's Space.
- Focus a tab: backend → extension `tabs.update` + `windows.update`.
- Store / Close / Lock: Hammerspoon minimize, hide or close, mode saved in the `windows` table.
