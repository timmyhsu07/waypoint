# Waypoint: proposed designs

Saved 2026-12-02. Status: proposals, nothing chosen yet.

Live canvas (view, play, comment): https://claude.ai/artifact/Kmn5GQMT17FzHfbhEFhMsF
Full design spec: ../docs/design.md (concept, geometry rules, driving controls, colorway table)

## Concept: Grid City
The home screen is a mind map drawn as an angular city map. Areas are districts, items are blocks, links are 90-degree roads, today's plan is a highlighted route, and you drive between nodes with the arrow keys. The shell is Scarlet Market's: italic serif brand mark with scanlines, red-tagged framed panels, mission-time bar at the bottom, masked grid, CRT scanlines, corner brackets. Fonts: Saira Condensed (labels), JetBrains Mono (readouts), Instrument Serif (titles).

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
Four themes, switchable from the top bar of every board. Every color is a CSS variable set by a theme class on the root (`th-orbital`, `th-arasaka`, `th-tokyo`, `th-scarlet`), so switching costs nothing.

| Role | Orbital | Arasaka | Tokyo | Scarlet |
|---|---|---|---|---|
| Ground | `#0a0a0a` | `#090d14` | `#0b0c0d` | `#0a0c13` |
| Text | `#f0b32a` | `#e35d4d` | `#d6d3cd` | `#b9c2cf` |
| Accent (frames, tags) | `#47ffa9` | `#f63a4c` | `#1abc9c` | `#e34c52` |
| Blocks | `#f0b32a` | `#f63a4c` | `#cd8ae7` | `#e34c52` |
| Roads | `#39d6c8` | `#00d0e0` | `#64c5bd` | `#7fdbca` |
| Route | `#ff6a1f` | `#fcee0a` | `#bfe037` | `#ffcb6b` |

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
