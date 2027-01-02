# Build 0.22: sort Unsorted from the popup

Branch `build-0.22`, on top of main at 0e0559ad (0.21, installed). My words, 2026-12-31, 15:18: "sorting the unsorted tabs in the control option space popup too. make it so we can drag unsorted to something on the side or something like that". Installed on 2027-01-01 with approval to merge and push.

Before 0.22 a window gets into a box from the popup with ⌘K, Move to box, then a pick: three steps for each window.

## U1. Drag a window to a box
| Design | Look | Where I drop it |
| --- | --- | --- |
| Terminal | Boxes | any box's cell; the whole cell lights up |
| Night City | Columns | a box in the left column |
| Code | List | a rail with the boxes comes in at the right while I drag |

- Any window can be dragged, not only an unsorted one. Dropped on Unsorted, it leaves its box.
- Drag starts after 5 px, so a click still jumps to the window. Esc, or a drop outside a box, puts it back and leaves the popup open.
- The window shows in its new box at once. A failed save puts it back and says so.

## U2. Sort them one after another
- Unsorted gets a Sort button (⌘S) with its count. It shows one window at a time beside the numbered boxes: 1 to 9 files it and goes to the next, → skips, Esc ends.
- Outside Sort, ⌘1 to ⌘9 files the selected window. Plain numbers stay the search's.

## U3. Undo
- A line at the bottom, "notes.py is in Waypoint now. Undo", and ⌘Z. Only the last move, until the popup closes.

## Order
1. Try a drag inside the real popup first: it is a Hammerspoon window that doesn't take the focus. Pointer events, not the browser's own drag and drop. If it doesn't work there, U2 comes first and U1 waits.
2. One `move(window, box)` with undo, in `frontend/src/popup/`, used by the drag, the keys and Move to box.
3. U1 in Boxes and Columns, then List's rail. Then U2.

No backend change: `PATCH /api/windows/{id}` with `node_id` is there, null is Unsorted.

## Choices
- **Tabs or windows?** Unsorted holds windows, and a Chrome window goes with all its tabs. Windows only in 0.22. Dragging a single Chrome tab to a box means saving it there or moving it to that box's Chrome window, so it is its own build.
- Not in 0.22: guessing the box from the app or the title.

## Checks
- Tests for the drop target, the 5 px, undo, a failed save, and Sort skipping and ending.
- In the three looks at popup zoom 75%, 100% and 125% (a drop must hit the right box when zoomed), on the Mac too.

## Release
As for 0.21: database copy `waypoint.pre-0.22.db`, branch `installed-0.22`. Installation, push and merge approved together on 2027-01-01.

## Local checks on 2027-01-01

- The real Hammerspoon popup loaded an isolated production build with synthetic windows and a temporary local API. In Boxes, Columns and List at 75%, 100% and 125%, native mouse events highlighted the intended target and sent the right PATCH. Keyboard events in the webview exercised Undo, Sort, skip, file and Esc. All nine combinations passed. The popup is back on 8787.
- All 627 backend, 1,090 UI and 116 native checks passed. The S1 test holds the sync clock steady across two reads. Lint passed with warnings.
- Verified the SQLite backup, installed the signed app, restarted the agent and reloaded the popup. Health reported 0.22.0, all seven startup checks passed and the live popup displayed Sort.
- To roll back, switch to installed-0.21, run make build, make restart-agent and make install-app, reopen Waypoint.app and reload the popup. No database migration was needed.
