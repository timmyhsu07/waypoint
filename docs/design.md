# Waypoint design: "Grid City"

The home screen is a mind map drawn as a city map. Areas are districts, items are blocks, links are roads, and you drive between them. The style is retrofuturist (vector display, CRT, phosphor glow) with cyberpunk-map geometry: rectangles and 90-degree roads only, no organic curves. It reuses the Orbital HUD and Scarlet Market palettes and fonts. It borrows the look's principles, not game assets.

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
Same layout, four switchable themes, like the portfolio. Every color in the UI is a CSS variable set by a theme class on the root (`th-orbital`, `th-arasaka`, `th-tokyo`, `th-scarlet`). Switcher in the top bar.

| Role | Orbital | Arasaka | Tokyo | Scarlet |
|---|---|---|---|---|
| Ground / bars | `#0a0a0a` / `#050505` | `#090d14` / `#06090f` | `#0b0c0d` / `#070808` | `#0a0c13` / `#07090e` |
| Lines | `#3a3020`, `#7a5a14` | `#3a1110`, `#4a5568` | `#22272a`, `#3a4043` | `#252d3d`, `#3b4354` |
| Text / bright / dim | `#f0b32a` / `#ffd060` / `#a07e28` | `#e35d4d` / `#e3eaf2` / `#d4665c` | `#d6d3cd` / `#f2efe9` / `#8a8884` | `#b9c2cf` / `#e4eaf1` / `#7f8a9e` |
| Accent (frames, tags) | `#47ffa9` | `#f63a4c` | `#1abc9c` | `#e34c52` |
| Blocks / urgent | `#f0b32a` / `#ff4747` | `#f63a4c` / `#ff5c66` | `#cd8ae7` lavender / `#ff5370` | `#e34c52` / `#ff4747` |
| Roads | `#39d6c8` | `#00d0e0` | `#64c5bd` | `#7fdbca` |
| Route | `#ff6a1f` | `#fcee0a` | `#bfe037` lime | `#ffcb6b` |
| You / done | `#47ffa9` | `#5ff0ff` / `#8fc7a0` | `#f2efe9` / `#1abc9c` | `#7fdbca` |
| Alert / event | `#ff5fd2` / `#8a9fff` | `#ff4f84` / `#6f9fd8` | `#fdbc4b` / `#82aaff` | `#f07178` / `#82aaff` |

Tokyo uses its syntax colors from the editor: lavender keywords (`#cd8ae7`) for blocks and the brand mark, lime functions (`#bfe037`) for the route, teal punctuation (`#64c5bd`) for roads, amber (`#fdbc4b`) for alerts, on the teal UI accent (`#1abc9c`). Urgent uses Tokyo's `#ff5370` instead of the number red `#bb4c4c`, which is too dark for small text (4.0:1). Arasaka text and dim were lightened from the VS Code theme (`#d64545`, `#a8403a`) so small text passes 4.5:1 contrast. Sources: orbital-hud-vscode themes and scarlet_market styles.css.

- Saira Condensed: street labels, nav, buttons (uppercase, letter-spacing 0.08em).
- JetBrains Mono: readouts, timestamps, IDs, numbers.
- Instrument Serif: district titles at city zoom only.

## Effects
- CRT scanlines and slight glow, as in Orbital HUD. Kept below text contrast, off with reduced motion.
- Vector-display strokes: 1 px lines, glow by a blurred duplicate stroke, no gradients on blocks.
- Bracket corners and tick marks on panel frames.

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
