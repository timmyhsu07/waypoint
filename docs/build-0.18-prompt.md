# Build 0.18: check it on the Mac, then install it

Branch `build-0.18`, on top of main (0.17). Everything is built and tested on Linux with sample data. What is left needs the Mac. My choices and the pictures: https://claude.ai/artifact/UvLDCVbiTKg84rjriusiBx. The rules are in docs/decisions.md, "zoom, one popup look, the settings popup, tips, a white icon".

## What is in it
- ST-G47 Wireframe terminal: no small cities on Today, Workspaces, Inbox and Calendar; the name doesn't flicker.
- ST-G50 Zoom for the whole page (`frontend/src/prefs.ts`, `gallery/control/Zoom.tsx`, `zoom` in `app/Sources/Link.swift` and `main.swift`), the settings popup at the top right (`gallery/control/Dock.tsx`), and the Tips switch.
- ST-G51 The Ctrl-Option-Space popup: Code terminal's look with two cut corners, the theme's colors, its own zoom (replaces ST-G48).
- ST-G52 The app icon in white on black.

## Check
1. `make test`, `make lint`, `make build`, `make app` under `caffeinate -i`. **The Swift changes were never compiled**: there is no swiftc on Linux. Fix what the compiler says, keep the rules in `LinkTests.swift`.
2. In Waypoint.app, on real data with writes held back:
   - Cmd − down to 50% and Cmd + up to 200% on every page in the four designs: one step per key press (the page and the View menu must not both answer), the box at the top right keeps its size and goes after 2 s, Cmd 0 goes back. The View menu's three items work.
   - `100vh` and `min-width` follow the zoom: the page fills the window at 67%.
   - Drag a box on the Map and a card on Workspaces at 67% and 125%: it lands under the pointer. Ctrl + and − and pinch still zoom only the canvas.
   - Quit with `make install-app` and open again: it starts at the last zoom without a jump.
   - The size I had before ("Size of everything") carried over once.
3. The popup in WebKit: four designs, Orbital, Sumi and Wangan, at rest and with the actions open. The two cut corners are see-through. Cmd − and Cmd + zoom it, and it opens at that zoom next time. If its window shows a square shadow behind the cut corners, turn the shadow off in `hammerspoon/waypoint/shell.lua`.
4. Tips off in Control: the explaining lines are gone on Today, Map, Workspaces, Inbox, Calendar, Prep and Models, and everything can still be clicked.
5. One reviewer on the diff from main, one fix round. Then stop, show me the zoom at 67% and the popup, and ask before Ship.

## Ship, only after I say yes
As in docs/build-0.17-prompt.md, with 0.18 for 0.17: database copy `waypoint.pre-0.18.db`, branch `installed-0.18`, `make build`, `make restart-agent`, `make install-app` (it restarts the Dock for the new icon), then reload the popup (`hs -c 'waypoint.shell.reload()'`). `/health` says 0.18.0. Ask again before merging to main and pushing. Undo: `installed-0.17`, then the same commands; it ignores `page_zoom`, `popup_zoom` and `tips`.

## Rules
- Never send email, write to Gmail or change Google scopes. The API key stays in the Keychain and is never shown, logged or written down.
- No AI attribution in commits. The hook rejects it.
- If something needs my decision, ask one short question and keep going with the rest.
