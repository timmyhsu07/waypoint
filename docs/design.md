# Waypoint design: "Grid City"

The home screen is a mind map drawn as a city map. Areas are districts, items are blocks, links are roads, and you drive between them. The style is retrofuturist (vector display, CRT, phosphor glow) with cyberpunk-map geometry: rectangles and 90-degree roads only, no organic curves. It reuses the Orbital HUD and Scarlet Market palettes and fonts. It borrows the look's principles, not game assets.

## Plain words in the interface (decided 2026-12-03)
The city and driving ideas shape the layout and navigation, but every label on screen uses plain words. These docs may still say "district" or "route" when describing the design; the app never shows them.

| Design idea | Label in the app |
|---|---|
| District, node, category | Box (Boxes, Move to box, New box) |
| Today's route | To do |
| Readouts | Stats |
| Fuel | Free time |
| Odometer | Done |
| ETA | Next event |
| Set destination | Search (⌘K) |
| Start drive | Start |
| Destination | Selected |
| Park here | Open |
| Reroute | Reschedule |
| Turn by turn | Next steps (Now, Next, Later) |
| Driving · route 1 of 3 | To do · 1 of 3 |
| Zoom: city / district | View: Overview / Category |
| Grid city (map panel) | Map |
| Parking lot | Unsorted |
| Mission time | Today |
| Pipeline streets | Pipeline |
| Arrived | Open |
| Street names (Main St, Glimpse Ave) | none |
| Layers | Layers (unchanged) |
| Block codes TSK, EVT, WS, PRJ, LC, HRS | TASK, EVENT, WORKSPACE, PROJECT, PREP, HOURS |
| Feature IDs in the status bar (C1, G3…) | none; IDs stay in docs and commits |

## Map model
| Mind-map concept | City element |
|---|---|
| Hub (Today) | City center plaza |
| Area (Research, Classes, Internships, Prep, Projects, Clubs, Workspaces) | District: a tinted rectangular zone |
| Project, course, company, workspace | Street-level block group |
| Item (task, event, email, application, note, problem) | Block (building). Size = effort, brightness = urgency |
| Link between items | Road. Orthogonal routing, 90-degree turns only |
| Today's plan (top 3 + events) | Highlighted route through the city, in order |
| Deadline or alert | Pulsing marker on the block |
| You | Green vehicle marker at your current node |

## Geometry rules
- Only horizontal and vertical lines. Corners are square, or a small 45-degree chamfer on panel frames only.
- Arterial roads run from the center plaza to each district. Side streets connect items inside a district.
- Road width = link strength (arterial, street, alley). Road glow = activity in the last 7 days.
- Blocks snap to a grid (8 px base unit). Labels sit on roads like street names: uppercase, tracked out.
- Item type is shown by a map-POI icon inside the block, never by color alone.

## Driving (navigation)
- Arrow keys or WASD move the marker along roads. At an intersection, the direction key picks the turn.
- Enter "parks" at a block and opens its inspector panel. Esc pulls out.
- Cmd+K "Set destination": fuzzy search any node. The camera follows a computed route instead of jumping.
- Zoom levels work like map detail levels: city (districts only), district (blocks and labels), street (block details).
- Breadcrumb trail of where you drove today. Back goes to the previous stop.
- Opening a workspace (L3) is "arriving" at its block: the drive ends and its windows open.
- Reduced-motion setting: camera cuts instead of driving, no scanlines or pulsing.

## Screen layout
- Full-bleed map in the center.
- Top HUD strip: time, date, next event countdown ("ETA"), current district, mode.
- Left rail: map layers (tasks, calendar, email, internships, workspaces) and the district legend.
- Right inspector: slides in when parked. Bracket-cornered frame with the item's fields and actions.
- Bottom console: turn-by-turn list for today's route, minimap, readouts ("fuel" = free hours left today, "odometer" = items done today).
- Command palette on Cmd+K.

## Palette
Map ground and panels from Scarlet Market; signal colors from Orbital HUD.

| Role | Color | Source |
|---|---|---|
| Map ground | `#0a0c13` | Scarlet `--bg` |
| Panels | `#0d1018`, translucent `rgba(13,16,24,0.82)` | Scarlet `--panel` |
| Grid lines, minor roads | `#252d3d` / `#3b4354` | Scarlet `--line` / `--line-hi` |
| Blocks (default) | fill `rgba(227,76,82,0.12)`, edge `#e34c52` | Scarlet red |
| Blocks (urgent) | edge `#ff4747` with glow | Orbital red |
| Roads | `#39d6c8` cyan | Orbital cyan |
| Today's route | `#ffd060` bright amber | Orbital functions |
| HUD text | `#f0b32a` amber, dim `#ab8830` | Orbital text / comments |
| You, done, healthy | `#47ffa9` green | Orbital accent |
| Alerts, deadlines | `#ff5fd2` magenta | Orbital decorators |
| Body text in panels | `#b9c2cf`, bright `#e4eaf1` | Scarlet `--fg` / `--bright` |

## Colorways (decided 2026-12-02)
Same layout, switchable themes, like the portfolio: Orbital (default), Arasaka, Tokyo, plus Ice · Terminal and Ice · Poster (see Ice drafts). Scarlet was dropped on 2026-12-03. Themes are picked in Settings under Search, not in the top bar. Every color in the UI is a CSS variable set by a theme class on the root (`th-orbital`, `th-arasaka`, `th-tokyo`). Switcher in the top bar.

| Role | Orbital | Arasaka | Tokyo |
|---|---|---|---|
| Ground / bars | `#0a0a0a` / `#050505` | `#090d14` / `#06090f` | `#0b0c0d` / `#070808` |
| Lines | `#3a3020`, `#7a5a14` | `#3a1110`, `#4a5568` | `#22272a`, `#3a4043` |
| Text / bright / dim | `#f0b32a` / `#ffd060` / `#a07e28` | `#e35d4d` / `#e3eaf2` / `#d4665c` | `#d6d3cd` / `#f2efe9` / `#8a8884` |
| Accent (frames, tags) | `#47ffa9` | `#f63a4c` | `#1abc9c` |
| Blocks / urgent | `#f0b32a` / `#ff4747` | `#f63a4c` / `#ff5c66` | `#cd8ae7` lavender / `#ff5370` |
| Roads | `#39d6c8` | `#00d0e0` | `#64c5bd` |
| Route | `#ff6a1f` | `#fcee0a` | `#bfe037` lime |
| You / done | `#47ffa9` | `#5ff0ff` / `#8fc7a0` | `#f2efe9` / `#1abc9c` |
| Alert / event | `#ff5fd2` / `#8a9fff` | `#ff4f84` / `#6f9fd8` | `#fdbc4b` / `#82aaff` |

Tokyo uses its syntax colors from the editor: lavender keywords (`#cd8ae7`) for blocks and the brand mark, lime functions (`#bfe037`) for the route, teal punctuation (`#64c5bd`) for roads, amber (`#fdbc4b`) for alerts, on the teal UI accent (`#1abc9c`). Urgent uses Tokyo's `#ff5370` instead of the number red `#bb4c4c`, which is too dark for small text (4.0:1). Arasaka text and dim were lightened from the VS Code theme (`#d64545`, `#a8403a`) so small text passes 4.5:1 contrast. Sources: orbital-hud-vscode themes and scarlet_market styles.css.

- Saira Condensed: street labels, nav, buttons (uppercase, letter-spacing 0.08em).
- JetBrains Mono: readouts, timestamps, IDs, numbers.
- Instrument Serif: district titles at city zoom only.

## Ice drafts and Settings (decided 2026-12-03, rebuilt same day)
Two dense, brutalist drafts on the same layout as the Overview (same element positions), based on the reference posters (ice-blue terminal panel, SUBJECT A-34 data sheet, Klein-blue NOSTALGIA poster). The first pass read as playful (pixel tags, check chips, starburst, soft panels), so both were rebuilt as hard data sheets.

Shared system for both:
- Ruled grid, no gaps or rounded panels: left 240px, map, right 310px, separated by 2px rules. Header and footer are rows of ruled cells.
- Numbered sections with an index header: 01 Layers, 02 Categories, 03 Status, 04 Log (left); 05 Map (center); 06 To do, 07 Stats, 08 Search, 09 Settings (right).
- Content as tables with column headers (#, name, qty, state, est, due) in IBM Plex Mono with tabular numbers. Segmented bars for load and sync.
- Map with rulers (ticks every 25px, labels every 100), crosshair nodes every 200px with A1-style labels, and a legend row. Block states by fill, not color: urgent is inverted solid, events dashed, workspaces hatched.
- Log panel with recent runs (sync, triage tokens, filed windows) and a barcode strip. Header holds wordmark, microtext, breadcrumb, barcode, then View / Next event / Date / Time cells.
- Footer: inverted TODAY cell, plain ticker, inverted TIMER cell with big digits and START/RESET.
- Settings use bracket toggles: `[Orbital] [Arasaka] [Tokyo] [Ice·T] [Ice·P]`, `[LED ›]`, `[SHOWN]`, `[ON]`.

| | Ice · Terminal (board E) | Ice · Poster (board F) |
|---|---|---|
| Type | IBM Plex Mono (body), VT323 (big numerals, wordmark), DotGothic16 (`道標 / 個人用`) | IBM Plex Mono (body), Archivo wdth 125 at 900 (big numerals, wordmark, "To do" wordblock) |
| Ground / text | `#04070b` / `#a9e6ff`, bright `#ecfbff` | `#060608` / `#d9d2ff` lilac, bright `#f6f3ff` |
| Rules | 2px ice cyan `#2fd2ff`, glow on headings and inverted cells | 2px lilac, no glow |
| Inverted cells | cyan fill, near-black text | Klein blue `#0f67f5` fill, black text |
| Extras | scanlines at 0.25, dot grain | whole right column in Klein blue with black text, outlined "03" numeral on the map, scanlines at 0.12 |
| Wordmark default | LED (VT323) | Wide (Archivo) |

Both Ice color sets are also themes in every board: Orbital (default), Arasaka, Tokyo, Ice · Terminal, Ice · Poster. The dense parts (Status and Log panels, tables with headers, map rulers) are candidates for all themes once core features work.

Settings moved out of the top bar: a Settings panel sits directly under Search, like the portfolio site's settings. It holds Theme, Wordmark font, Timer shown or hidden, and Scanlines on or off. The switcher has the same theme row under its search field. Category and Console boards take their theme from Settings on the Overview.

## Terminal, current direction (decided 2026-12-03, revised the same night)
Map page `proposed-designs/canvas/Terminal.dc.html` (theme wrappers Terminal-Ice, Terminal-Scarlet, Terminal-Tokyo) plus eight pages in the same style: T-Today, T-Inbox, T-Calendar, T-Tracker, T-Prep, T-Notes, T-Models, T-Switcher, linked by a nav in the header. Full spec for external tools: `docs/design-brief.md`.

- E's fonts and grid with ASCII lines (`═ ║ ╦ ╩ │ ─`), ASCII art "WAYPOINT" logo, Orbital default plus Ice (Ice Poster colors), Scarlet, Tokyo.
- Header: logo, `BUILD 0.1 / USER T. HSU` (no Chinese), page nav, and **Control [+]** at the far right. Control [+] opens a dropdown with icon toggles for the right panels (Stats = bar chart, Tokens = coin, Search = magnifier, Status = pulse, Log = list) and the settings (gear): theme, wordmark, timer, scanlines, glow. With no panel on, the right column disappears and the map gets wider.
- Footer: Time, Date, Timer only. No next event, date or time in the header.
- Left column: a bigger To do with an add field (target box picker), Boxes (with + Add box and + New project → VS Code), Layers, Memory.
- **Modular map**: boxes are solid (fixes lines showing through), and can be dragged by the header (25 px snap), resized by `◢`, renamed (`✎`), deleted (`✕`, not Research), and added. Clubs and Workspaces boxes are gone; Research always exists. Orthogonal lines from the Today hub to each box are recalculated on every move; boxes with open to-dos get the route color. Clicking a header without dragging opens the box's board.
- The **Today hub** is plain IBM Plex Mono (not VT323), draggable and resizable, and links to the Today page. Before this change it only marked the start of the to-do route and linked nowhere.
- Hint text such as "click a category to open its board" is removed.

## Terminal pages and top bar (2026-12-04)
- Top bar: MAP · WORKSPACES · INBOX · CALENDAR · PREP · NOTES · MODELS. Today stays as a page reached from the Today box on the map; the Switcher opens with the hotkey or ⌘K, not from the bar.
- Tracker page removed. The application pipeline (stage counters that filter, applications table, click a stage to move it on) lives in the Internships workspace.
- Workspaces page: the non-map view. Left: every workspace with windows, open to-dos, memory and state (LIVE, MIXED, ASLEEP, EMPTY), a filter and New workspace. Center: the selected workspace with Open all, Park (mode cycles sleep, close, keep live), File front window here, its To do (with add) and its Windows (LIVE / SLEEP / CLOSED per window). Right: memory, groups, recent actions.
- Notes: opens on this week's page (`week/2026-w49.md`), with a This week to-do list (add, check, progress bar) above the page tree. A new week page starts each Monday.
- Every page exists in Orbital, Scarlet, Ice and Tokyo on the canvas (one row per page).

## Themes (final, 2026-12-05)
There are four themes, each built around one color family so they look clearly different. Mono is the default. The others are in Control [+] > Settings (built in M13, saved as the `colorway` setting). Tokyo was dropped and Scarlet was renamed Arasaka. Full token table: docs/design-brief.md section 7.

| Theme | Color family | Where the color goes |
|---|---|---|
| **Mono** (default) | white, gray, black only | White for the selected page, Time and Timer, Start, the Today box, urgent marks and stat numbers. Boxes are six grays. |
| **Ice** | blue and navy | Black background (`#0a0a0a`, same as Mono), navy panels and lines, blue rules, light-blue headers. Klein blue `#0f67f5` nav, Time and Timer; blue Start, navy Sleep. Boxes are white and five blues. |
| **Arasaka** | red | Shades of red only, on the same black as Mono. Main red `#e34c52`: rules, headers, selection, Today box, nav, Time, Timer, Start, New project, route. Light red `#ff8a8f`: section numbers, events, LIVE. Mid and deep reds: bars `#b3313b`, token chart `#9e2a33`, Sleep and Park `#7a1f27`. Boxes are five reds from pale to deep. Text neutral; stat numbers white. |
| **Orbital** | amber | Amber frame with green, red and orange accents (below). Boxes use the portfolio belt colors. |

## Orbital colors (2026-12-05)
Amber stays the main frame: text, titles, ASCII rules, bars, nav selection, Time and Timer cells, and a flat amber logo. Box header strips use each box's color (see Box colors). Green, red and orange from the Orbital HUD portfolio are accents only:

| Color | Accent use |
|---|---|
| Green `#47ffa9` | selection, Today hub, Start button |
| Red `#ff4747` | urgent rows, section numbers, Sleep idle and Park buttons |
| Orange `#ff6a1f` | today's token column |
| Blue `#5f7bff` / cyan `#39d6c8` | events / roads |

Stat numbers are bright amber `#ffd060` like every other theme's single stat color. The background is the portfolio's violet-black (`#05040a`). The accent tokens fall back to the old values, so Ice, Scarlet and Tokyo are unchanged. Tokens: docs/design-brief.md section 7.

## Orbital box colors on the map only (2026-12-05)
In Orbital, the box colors (Research red, Classes teal, Internships green, Prep orange, Projects blue) appear only on the map and boards: box header strips, borders, hub lines and the legend. The left column (To do tags and target, Boxes squares and bars, Memory bars) and the Workspaces list use amber instead, via `--listc`. Other themes keep box colors everywhere.

## Stat numbers (2026-12-05)
Every stat number (Free time, Done, Inbox, Tokens, prep hours) uses one color in each theme: `--bright`, so white in Mono, Ice and Arasaka and bright amber in Orbital. No stat gets its own color. The `--st-good`, `--st-warn` and `--st-hot` tokens are removed.

## Box colors (2026-12-05)
Every box on the map has its own color, the way the Orbital portfolio (timmyhsu07.github.io) gives every project belt a color (Machine learning green, Quant orange, Systems cyan, Web blue, Research red). The color identifies the box everywhere it appears. A red box no longer means "urgent".

| Box | Slot | Orbital color | Why |
|---|---|---|---|
| Research | `--c1` | red `#ff3b2f` | the portfolio's Research belt |
| Internships | `--c2` | green `#54ff8a` | the portfolio's Machine learning belt green |
| Prep | `--c3` | orange `#ff6a1f` | the portfolio's Quant belt (prep includes quant) |
| Classes | `--c4` | cyan `#39d6c8` | the portfolio's Systems belt |
| Projects | `--c5` | blue `#5f7bff` | the portfolio's Web / tools belt |
| (next new box) | `--c6` | magenta `#ff5fd2` | the portfolio's seventh signal color |

Where the color shows:
- On the map: the box's header strip, its border, and its connector line to the Today hub. The line is solid and glowing when the box has open to-dos, and thin at 45% when it doesn't.
- On a box's board: the group header strips and the open-to-do connectors.
- In the left column:
  - the square and bar in Boxes;
  - the bar in Memory;
  - the box code next to each to-do;
  - the target button in the add field.
- On the Workspaces page: a square before each workspace name, and a bar next to the selected workspace's actions.
- A color legend at the bottom of the map.

How boxes get and change colors:
- A new box takes the first slot no other box uses.
- The `◐` button in a box header cycles its color through the six slots.
- Colors are stored per box, as a slot number, not a hex value. Each theme defines its own six slots, so the boxes stay distinct in Ice, Scarlet and Tokyo too.

Urgent items no longer fill red: an urgent row gets a `!` glyph, a red 3 px left bar and bold red text. The amber frame from "Orbital colors" stays.

## Wordmark font
- The "Waypoint" wordmark uses a freeform display font, set by a class on the root (`bf-*`) and the `--brand-font` variable, so it can change without touching layout.
- Options: Marker (Permanent Marker, default), Scrawl (Rock Salt), Brush (Caveat Brush), Serif (Instrument Serif italic, the old look), Pixel (Silkscreen), LED (VT323, Ice Terminal default), Wide (Archivo wdth 125, Ice Poster default), Mono (IBM Plex Mono), ASCII art logo (Terminal default). All Google Fonts.
- Click the wordmark to cycle through them; the choice is saved in settings.
- Built in M13 (O11): Control [+] > Settings offers ASCII (default) and LED; the other fonts are left for later. Titles and body text keep Saira Condensed, JetBrains Mono and Instrument Serif.

## Timer (bottom right)
- The status bar ends with a timer: `TIMER 25:00` plus Start/Pause and Reset. 25 minutes.
- Control [+] > Settings shows or hides it. Start timer on a to do (S in its actions) runs it for that to do.
- When it ends: a macOS notification from Hammerspoon ("Focus timer done") and a "Timer done" flash, never a modal.
- Built in M13 (O10). Left for later: other lengths and O7 focus sessions.

## New project in VS Code
- A `+ New project` button under Categories, and the switcher command "New project in VS Code" (fallback row "New project: <name>").
- It creates `~/Programming/<name>` with a README and an AGENTS.md from a template, runs `git init`, opens the folder with `code <path>`, creates a category of the same name, and files the new VS Code window into it.
- Never overwrites: if the folder exists, it offers to open it instead.

## Effects
- CRT scanlines and slight glow, as in Orbital HUD. Kept below text contrast, off with reduced motion.
- Vector-display strokes: 1 px lines, glow by a blurred duplicate stroke, no gradients on blocks.
- Bracket corners and tick marks on panel frames.
- Control [+] > Settings turns scanlines and glow on or off; both start on (M13).

## Editing the city and filing windows (N1-N8)
- Build mode: a `BUILD` toggle in the top bar. In it, `+ ZONE` adds a district on the next free grid slot, drag moves it (snaps to the grid), double-click renames, and `DEMOLISH` removes it after a confirm that says how many items go to the Parking lot.
- Parking lot: a tray along the bottom edge of the city holding unassigned windows as small blocks (app code + title, e.g. `CHR · RealTorch Tide`). New windows arrive here with a pulse.
- Filing: drag a window block from the Parking lot onto any district or block. It joins that node's window list.
- Window blocks show their mode as a tag: `BAR`, `STORED`, `CLOSED`, plus a lock icon. Click the tag to cycle the mode; the lock toggles separately.
- Inspector for a node lists its windows grouped by mode, with node actions `OPEN`, `STORE`, `CLOSE`.

## Mail reader and composer (C5-C8)
- Opens in the right inspector when parked at an email block, or full width from the Inbox panel.
- A segmented toggle at the top, styled like the colorway switcher: `HUD | ORIGINAL`. ORIGINAL focuses the existing Gmail tab on the same thread; the hotkey flips back.
- Reader: subject in the display face, sender and date in mono, body in the theme's text color with sender styling stripped. Quoted text collapsed. "Load images" button, off by default.
- Composer: themed text area under the thread, To/Cc as tag chips (`.pl` style), a "Saved to Gmail drafts" readout in mono with its time. While composing, ORIGINAL opens the same draft in Gmail.

## Calendar tab and voice add (B4-B6)
- A `CALENDAR` button in the top bar focuses the real Google Calendar tab.
- Voice add: hold the hotkey and a listening strip replaces the mission-time ticker (red LED, live transcript in mono).
- Release, and a confirm card slides up from the bottom console: title, date, start to end, location, calendar, each an editable field. Enter adds, Tab edits, Esc cancels. A small `PARSED BY: CODE` or `PARSED BY: HAIKU` tag shows which path parsed it.
- The new event drops onto the map as a block with a short arrival animation (off with reduced motion).

## Implementation (stack decided, see docs/stack.md)
- Layout: ELK.js with orthogonal edge routing, then snap positions to the grid.
- Rendering: SVG via React Flow (custom block nodes, step edges). Canvas or WebGL only if it grows to thousands of nodes.
- Camera: animate along route waypoints with React Flow's viewport transitions.

## Open questions
- Should districts have fixed positions (a stable mental map) or be re-laid-out as items change? Recommendation: fixed districts, auto-layout only inside each district.
- One map, or one map per district with a city overview?
