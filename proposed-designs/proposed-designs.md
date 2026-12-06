# Waypoint: proposed designs

Saved 2026-12-02. Status: proposals, nothing chosen yet.

Live canvas (view, play, comment): https://claude.ai/artifact/Kmn5GQMT17FzHfbhEFhMsF
Full design spec: ../docs/design.md (concept, geometry rules, driving controls, colorway table)

## Concept: Grid City
The home screen is a mind map drawn as an angular city map. Areas are districts, items are blocks, links are 90-degree roads, today's plan is a highlighted route, and you drive between nodes with the arrow keys. The shell is Scarlet Market's: italic serif brand mark with scanlines, red-tagged framed panels, mission-time bar at the bottom, masked grid, CRT scanlines, corner brackets. Fonts: Saira Condensed (labels), JetBrains Mono (readouts), Instrument Serif (titles).

## Update 2026-12-03
All boards now use plain labels (Categories, To do, Stats, Free time, Done, Next event, Search, Unsorted; vocabulary table in ../docs/design.md), three themes only, a freeform Waypoint wordmark (click to change font), a timer at the bottom right, and a New project button and switcher command. Board titles: A Overview, B Category close-up, C Console layout, D Switcher.

## Update 2026-12-03 (late)
Two dense drafts added on the Overview layout: E · Ice Terminal and F · Ice Poster (canvas/IceTerminal.dc.html, canvas/IcePoster.dc.html). Both color sets are themes on every board. Theme picking moved from the top bar to a Settings panel under Search (theme, wordmark font, timer, scanlines). Rebuilt the same day as brutalist data sheets (ruled grid, numbered sections 01 to 09, tables, map rulers, log panel, bracket toggles) after the first pass looked too playful. Details in ../docs/design.md, section "Ice drafts and Settings".

## Drafts
| Board | File | What it shows |
|---|---|---|
| A · City overview | canvas/Main.dc.html | Seven districts around a Today plaza, 90-degree roads, three-stop route. Left: map layers and district counts. Right: today's route, readouts (free hours, items done, inbox, tokens), Set destination (Cmd+K). |
| B · District close-up, driving | canvas/District.dc.html | Research district zoomed in: wide roads with street names, detailed blocks, marker heading west, next-turn callout. Right: destination inspector with "where I left off". Bottom: turn-by-turn, minimap, key hints, readouts. |
| C · Console layout | canvas/Console.dc.html | Sidebar nav plus panels, with the map as one panel. Internship pipeline drawn as streets (Open, Applied, OA, Interview). Arriving at the Recruiting workspace, applications table, memory panel with Save + close. |
| D · Switcher prototype | canvas/Switcher.dc.html | Working Raycast-style switcher: type to filter, arrows, Enter drills into a node or focuses a window, Cmd-K action panel with letter shortcuts, Esc back or hide, fallback commands, colorway switcher. Sample data from my current Spaces. |
| Colorway boards | canvas/Colorway-*.dc.html | Board A shown in Orbital, Arasaka and Tokyo side by side. |

All data in the drafts is sample data.

## Colorways
Three themes, switchable from the top bar of every board: Orbital (default), Arasaka, Tokyo. Click the Waypoint wordmark to change its font. Every color is a CSS variable set by a theme class on the root (`th-orbital`, `th-arasaka`, `th-tokyo`), so switching costs nothing.

| Role | Orbital | Arasaka | Tokyo |
|---|---|---|---|
| Ground | `#0a0a0a` | `#090d14` | `#0b0c0d` |
| Text | `#f0b32a` | `#e35d4d` | `#d6d3cd` |
| Accent (frames, tags) | `#47ffa9` | `#f63a4c` | `#1abc9c` |
| Blocks | `#f0b32a` | `#f63a4c` | `#cd8ae7` |
| Roads | `#39d6c8` | `#00d0e0` | `#64c5bd` |
| Route | `#ff6a1f` | `#fcee0a` | `#bfe037` |

The full variable set for each theme is in the `<style>` block of canvas/Main.dc.html (`.th-*` classes) and in ../docs/design.md.

## Open choices
1. Default layout: full-screen map (A and B) or console with the map as a panel (C).
2. Fixed district positions (recommended) or re-laid-out as items change.
3. One city map, or a city overview with a separate map per district.
4. Default colorway.
5. Whether "pipeline as streets" from C becomes the Internships district in A.

## Not drawn yet
- Mail reader and composer with the `HUD | ORIGINAL` toggle (C5-C8).
- Voice add listening strip and confirm card (B5).
- Build mode and the Parking lot of unfiled windows, with BAR / STORED / CLOSED / lock tags (N1-N5).
Specs for both are in ../docs/design.md.

## About the files in canvas/
They are the canvas's source files (Design Component format). They need the canvas runtime (`support.js`) to render, so open them from the live canvas link above. They are kept here as the record of each proposal and as a reference for the real implementation's markup and CSS variables.

## T · Terminal (current, 2026-12-03)
Draft E rebuilt: ASCII rules and logo, boxes on the map, Stats list, token usage chart, memory chart, a board per category (Internships = pipeline with applications as the to-do list, plus per-window memory), four themes Orbital, Ice, Scarlet, Tokyo (canvas/Terminal.dc.html and the three Terminal-* wrappers). G · Code hub was removed and moved to canvas/archive/. Spec for external tools: ../docs/design-brief.md.

## T · Terminal pages (2026-12-03)
Modular map with draggable, resizable boxes and live connectors; Control [+] menu; to-do on the left; footer with time, date and timer. Eight more pages in the same style: canvas/T-Today, T-Inbox, T-Calendar, T-Tracker (removed 2026-12-04), T-Prep, T-Notes, T-Models, T-Switcher.

## T · Terminal pages and top bar (2026-12-04)
Top bar is Map, Workspaces, Inbox, Calendar, Prep, Notes, Models. T-Tracker was removed (moved to canvas/archive/), and the pipeline lives in the Internships workspace. New canvas/T-Workspaces lists every workspace. Every page has Orbital, Scarlet, Ice and Tokyo versions on the canvas.

## Orbital colors and box colors (2026-12-05)
- **Orbital:** amber stays the main frame (text, titles, ASCII rules, bars, nav selection, Time and Timer cells, a flat amber logo with no gradient) on the portfolio's violet-black background.
- **Accents:** green, red and orange only.
  - Stats: free time green, inbox red, tokens orange.
  - Buttons: Start green, Sleep and Park red.
  - Section numbers red; the Today hub and selection green.
- **Box colors:** each box has its own color, like the project belts on timmyhsu07.github.io: Research red, Internships green, Prep orange, Classes cyan, Projects blue, then magenta.
  - It shows on the box's header strip, border and hub line, on its board, in the left column (Boxes, Memory, to-do codes) and on the Workspaces page.
  - `◐` in a box header cycles the color.
- **Urgent rows:** marked with `!`, a red left bar and red text instead of a red fill.

- **Final themes (later the same day):**
  - Mono (default: white, gray, black only), Ice (blue and navy), Arasaka (red, with navy and teal only in charts and numbers) and Orbital (amber).
  - Canvas columns are Mono, Ice, Arasaka, Orbital.
  - The Scarlet and Tokyo artboards moved to `canvas/archive/themes-2026-12-05/`.

Details: ../docs/design.md (Themes, Orbital colors, Box colors) and ../docs/design-brief.md section 7. Screenshots (canvas check, 2026-12-05): `screenshots/2026-12-05 Map with box colors.png`, `screenshots/2026-12-05 Internships board.png`, and `screenshots/2026-12-05 Orbital map amber frame.png` (the amber frame before box colors).

