# Build 0.21: the Ctrl-Option-Space popup in boxes, with the song

Branch `build-0.21`, on top of main at 95aa17b. My words are from 2026-12-30, 17:08. The page where I picked, live: https://claude.ai/artifact/UdBtE3M18cS7tSwVhhq3Wu

## What I asked for
- Not the code list any more: boxes of windows, as Terminal has them. The list stays, as a choice in Settings.
- A few designs to pick from.
- Previous and next song in the popup.
- The popup always has the color Waypoint has.

## Built (ST-P1, ST-P2; my picks from 2026-12-30, 17:32)
| Design | Look | What it shows |
| --- | --- | --- |
| Code | List | the look from 0.18 with one line for the song |
| Terminal | Boxes | every box at once with its windows, the song and the commands in the last cell |
| Night City | Columns | boxes, then the windows and to dos of one, then what is picked with its actions |

- `popup_look`: `match` (each design's own) or one look for all. `popup_color`: `match` or a color of any design that stays. Both are in Control and in Settings, Look, with a small preview.
- One box and Recent are gone; they are in ST-P1.
- It starts on the window before the one I came from. Arrows go where they point. Typing searches everything, in one list by kind.
- Song: buttons, ⌘[ ⌘P ⌘], or typed ("next song"). Hammerspoon's popup ignored song messages before (`shell.lua`).
- Colors are read before a show is drawn (at most 120 ms). Checked in a browser: in all 25 colors the popup has the color the app has.
- The window is 920 x 580 for Boxes and Columns and 760 x 480 for List (`shell.lua` keeps the size for the next start).

## To check on the Mac (not possible before)
1. A show still takes 6 to 13 ms (`waypoint.perf.show`), the last color doesn't flash, and the size changes with the design.
2. The song keys and buttons with Spotify playing, paused and closed. ⌘P must not open a print window.
3. A full-screen Space, a small screen, and the popup's zoom at 75% (mine), 100% and 125%.

## Ship, only after I say yes
As in docs/build-0.18-prompt.md with 0.21: database copy `waypoint.pre-0.21.db`, branch `installed-0.21`. Hammerspoon has to reload too. Ask again before main.
