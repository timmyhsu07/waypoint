# Build 0.21: the Ctrl-Option-Space popup in boxes, with the song

Branch `build-0.21`, on top of main at 95aa17b. My words are from 2026-12-30, 17:08. Try the looks live and pick: https://claude.ai/artifact/UdBtE3M18cS7tSwVhhq3Wu

## What I asked for
- Not the code list any more: boxes of windows, as Terminal has them. The list stays, as a choice in Settings.
- A few designs to pick from.
- Previous and next song in the popup.
- The popup always has the color Waypoint has.

## Built (ST-P1), waiting for my pick
| Look | What it shows |
| --- | --- |
| Boxes | every box at once with its windows, the song and the commands in the last cell |
| Columns | boxes, then the windows and to dos of one, then what is picked with its actions |
| One box | a tab for each box; its windows, its to dos |
| Recent | open windows as tiles, last used first; time and song at the left, boxes along the bottom |
| List | the look from 0.18 with one line for the song |

- Settings, Look, Popup look (`popup_look`). Without a choice it is Boxes; **Choice**: which one.
- It starts on the window before the one I came from, in every look. Arrows go where they point; in One box ← and → change the box. Typing searches everything, in one list by kind.
- Song: buttons, ⌘[ ⌘P ⌘], or typed ("next song"). Hammerspoon's popup ignored song messages before (`shell.lua`).
- Colors: read before the first frame of each show (at most 120 ms), so the last color doesn't flash. The box looks also take the type of the design that is on.
- The window is 920 x 580 for the box looks and 760 x 480 for List (`shell.lua` keeps the size for the next start).

## After my pick
1. Make it the one without a choice (`DEFAULT_LOOK`). **Choice**: keep the other looks in Settings, or only my pick and List.
2. My notes from the page.
3. On the Mac, not possible before: the show in 6 to 13 ms still (`waypoint.perf.show`), no flash of the last color, the size change, the song keys with Spotify playing, closed and not installed, a full-screen Space, and the popup's zoom at 80% and 125%.
4. README, AGENTS.md, docs/switcher-spec.md and docs/features.md; version 0.21.

## Ship, only after I say yes
As in docs/build-0.18-prompt.md with 0.21: database copy `waypoint.pre-0.21.db`, branch `installed-0.21`. Hammerspoon has to reload too. Ask again before main.
