# Build 0.18: zoom the whole page, logo colors, an app icon that follows the theme

Branch `build-0.18`, on top of main (0.17). The first two items are done. The other three are planned here and wait for my choices on the page "Waypoint build 0.18" (https://claude.ai/artifact/UvLDCVbiTKg84rjriusiBx). Fill my choices in where it says **Choice**, then build.

## Done
- ST-G47 Wireframe terminal: the small cities with app signs are gone from Today, Workspaces, Inbox and Calendar; the name at the top doesn't flicker. The Map's city and the skylines stay.
- ST-G48 The Ctrl-Option-Space popup wears the look and color of the design that is on (`frontend/src/styles/PopupSkin.tsx`, `popup.css`). Hammerspoon's code didn't change: the popup reads the settings at each show.

## Z1. Zoom the whole page, like a Chrome tab
- Use the web view's own zoom, `WKWebView.pageZoom` (macOS 11 and later), not CSS: the page then gets a bigger or smaller viewport, so media queries, `vh`, canvases and drags all stay right, as in a browser. Check on this Mac that `100vh` and a `min-width` query follow it.
- The page owns the number. New setting `page_zoom` (percent). A message `{type: "zoom", percent}` to Waypoint.app, checked in `Link.classify` (a whole number in the allowed range, else dropped), sets `web.pageZoom`. The app keeps the last one in UserDefaults and sets it before the first load, so nothing jumps at start. Hammerspoon never gets this message and the popup never zooms.
- Steps, as Chrome's: 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200. **Choice:** 50 to 200, or 67 to 150.
- Keys: Cmd + (also Cmd =), Cmd − and Cmd 0. View menu: Zoom In, Zoom Out, Actual Size, which call `window.waypointZoom(1 | -1 | 0)`.
- The Map and Workspaces use the same keys for their canvas today (`onKey` in each design's Board, code-editor/index.tsx, contour/canvas.tsx). **Choice:** the whole page everywhere, with Ctrl + − 0, pinch and the − 100% + Fit keys left for the canvas (suggested), or Cmd for the canvas there and Shift-Cmd for the page.
- **Choice:** one zoom for the app (suggested), or one for each page (then `page_zoom` holds a number per page id).
- It replaces "Size of everything" (`look_*_zoom` and `app_zoom`, CSS `zoom`, 70 to 130%). On the first run take the number of the design that is on, rounded to the nearest step. Then remove the CSS zoom, `--zoom`, `--cm-zoom`, `appZoom()` and what divides by them. In a browser tab the row says that the browser zooms by itself.

## Z2. The zoom's UI
- A box at the top right, under the bar: `90%  −  +  Reset`. It comes with each zoom key or menu item, stays 2 s, and stays while the pointer or the focus is on it. Drawn once in `gallery/kit/`, with a skin per design (looks on the page above). It keeps its size: scale it by 1 / zoom.
- "Zoom 90%" in the bottom line of each design, only while it isn't 100%. A click opens the box.
- Control and Settings: one row, "Zoom": − 90% + and Reset. The filter finds it by zoom and size.
- Said to a screen reader once per step ("Zoom 90 percent"). No motion with Motion off.

## Z3. Layouts at the ends
Look at all eight pages and Settings in the four designs at 50, 67, 80, 110, 125 and 200% in a 1440 x 900 window, and at 67% on a 1280 x 830 one. Seen in the drafts, to fix:
- Cyber + code's Map stays small in the middle at 67% and less. A board that was never moved should fit itself again when the zoom changes.
- Cyber + code's Today stretches its to do rows; Wireframe's Workspaces leaves the board low on the page.
- Past 110% on a small window the top bars wrap; they already have narrow layouts, check that those are used.

## L1. Logo colors
**Choice:** the colors I pick on the page. Each is a ground, a ring and a W. Add them as data in one place (`gallery/kit/brandShapes.ts`). The first one is the fixed icon in `app/icon/`: draw `icon.svg`, `icon-small.svg` and their .png files again. The menu bar's sign stays one color.

## L2. The app icon follows the theme
**Choice:** follow the theme, one color, or a setting ("App icon: follow the theme", or one of the picked colors).
- The page sends `{type: "icon", ground, ring, w}` when the design, the color or the setting changes. `Link.classify` lets through three `#rrggbb` values and nothing else.
- The app draws it (the 1024 px grid, rounded square, two shapes tinted from masks in `app/icon/`) and sets `NSApp.applicationIconImage`. It keeps the three colors in UserDefaults and sets them at launch.
- The colors per theme are the header icon's: `popupVars` has them for three designs, `--neon-0` and `--neon-1` on `--bg` for Wireframe terminal.
- Known limits, say so in Settings: Finder, and a Dock tile kept while the window is closed, show the fixed icon. Don't write an icon into the app file (`NSWorkspace.setIcon`): it breaks the signature. A Dock tile plug-in would lift the second limit; not in this build.

## Checks
1. `make test`, `make lint`, `make build`, `make app` under `caffeinate -i`. New tests: the zoom steps and keys (with each choice), the old setting carried over, both messages in `LinkTests.swift` (good, out of range, junk), the box's timing.
2. In WebKit: the popup in the four designs and three colors, both at rest and with the actions open; its cut corners are see-through.
3. On real data with writes held back: zoom out and in on every page; the Map's drags and drops land where the pointer is at 67% and 125%.
4. One reviewer on the diff, one fix round. Then stop, show me the zoom at 67% in the four designs and the icon in three themes, and ask before Ship.

## Ship, only after I say yes
As in docs/build-0.17-prompt.md, with 0.18 for 0.17: database copy `waypoint.pre-0.18.db`, branch `installed-0.18`, `make build`, `make restart-agent`, `make install-app`, then reload the popup (`hs -c 'waypoint.shell.reload()'`). `/health` says 0.18.0. Ask again before merging to main and pushing. Undo: `installed-0.17`, then the same commands; `page_zoom` is ignored there.

## Rules
- Never send email, write to Gmail or change Google scopes. The API key stays in the Keychain and is never shown, logged or written down.
- No AI attribution in commits. The hook rejects it.
- If something needs my decision, ask one short question and keep going with the rest.
