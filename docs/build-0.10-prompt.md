# Build 0.10: switchable styles (the gallery designs in the live app)

Use the orchestrator workflow in CLAUDE.md. You plan, brief, verify and commit; workers write the code. Read .agents/PROGRESS.md first and add a "Build 0.10: styles" section to it.

## Goal
Waypoint gets five styles I can switch between at any time. Each style has its own themes. Every style's control panel has two buttons in the same place: **Style** (next style) and **Theme** (next theme of this style). The four new styles are the gallery designs in `frontend/src/gallery/variants/` (see `proposed-designs/proposed-designs.md` and my vault note "Design gallery"); this build makes them run on my real data instead of sample data.

## Before you start (stop and tell me if either is not true)
1. The gallery's round 2 is on main: variants code-editor, topographic, abstract-dark, contour (with `orbital.tsx`); block-grid and abstract-light are in `proposed-designs/retired/`.
2. Every one of those four variant folders has a `coverage.ts` that maps all 112 ids of docs/ui-requirements.md, and the coverage test is on (UR-2). If not, finish that first as its own items (UR-<variant>, briefs T-045 to T-049).

## Styles and themes (build only these)
| Style | Source | Themes (first is the default) |
|---|---|---|
| ST-1 Terminal | the live app as it is today | Mono, Ice, Arasaka, Orbital (unchanged) |
| ST-2 Code editor | variants/code-editor | Orbital, Mono, Daylight |
| ST-3 Topographic | variants/topographic | Alpine, Dusk, Overcast, Night |
| ST-4 Abstract | variants/abstract-dark | White on black (only one) |
| ST-5 Contour | variants/contour | Abstract, Orbital HUD |

- CP-1 **Style** button: the first row of every style's control panel (Terminal: Control [+], fe/ControlMenu.tsx; Code editor: Control Panel [+]; Topographic, Abstract and Contour: their Customize popover). It shows the current style's name and switches to the next one in the table's order, wrapping around.
- CP-2 **Theme** button: the second row, under Style. It shows the current theme and switches to the style's next theme. Terminal keeps its four theme choices as this row. With one theme (Abstract) the button shows it and is disabled, with a title that says the style has one theme.
- CP-3 The switcher's Commands tab gets one row per style ("Style: Topographic") next to the existing theme rows (UR-SW-10).

## Decisions (defaults; I may have edited these)
DEC1 One data layer, many looks. The variants already draw everything from one interface: `useDemo()` in fe/gallery/useDemo.ts returns `{ state, view, ...actions }` (view is `viewOf` in fe/gallery/demo.ts). Build `useLive()` with the same type on the real API (fe/api.ts), and mount each variant on it. Rejected: rebuilding each style's eight pages by hand on the API (four times the work, and they would drift from the gallery).
DEC2 Variants read only through the hook. Today some import sample data directly (`WS_LINKS`, `SUGGESTED`, `STATUS`, `COOLDOWNS`, `TOKENS_14D`, `MAIL_SENT`, `NOTE_PATHS` and more from fe/gallery/sample.ts). Move each into `view` first, so the live app can never show sample data. A test fails if a file under variants/ imports `../../sample` for anything but types.
DEC3 Real sizes. The live app has the five fixed workspaces plus any I add, any number of windows, tabs, mails, notes and events. Fixed workspaces keep their designed places; added ones get a place by a per-style rule (next free spot on the ASCII map, the next town or summit around the lake). Long lists scroll inside their area. Test with the demo backend and with 9 workspaces.
DEC4 Settings rows, not localStorage. `style` (default `terminal`), `theme.<style>`, and each style's Customize options as `look.<style>.<key>`, read and written like the existing look keys in fe/control.ts:45 (LOOK_KEYS) and :80 (lookFrom). The gallery keeps localStorage.
DEC5 Where styles apply: every page of Waypoint.app (`?shell=app`) and the browser tab. The Ctrl-Option-Space popup (`?shell=switcher`) stays Terminal in this build.
DEC6 A control the live app cannot back yet is hidden in the live app (never a dead button) and listed in PROGRESS under "gaps" with its UR id. Expect none: coverage.ts maps every UR id to a live feature.
DEC7 Switching style or theme keeps the page, the selection and any typing; no reload. Topographic's terrain is rendered when its style is shown, cached per size and palette, never while I type.
DEC8 The gallery gets the same two buttons: Style switches the gallery to the next variant (`?v=`), Theme cycles the variant's themes. Contour and Contour, Orbital HUD become one gallery entry with two themes.

## Rules
- Privacy (AGENTS.md): a style may show titles on screen, but nothing logs email subjects or bodies, tab or window titles, URLs, note text or to do titles. The status line can name things; the Log (`/api/runs`, runlog) gets verbs and counts only. Add a test that runs every live action and checks the log lines.
- Never send email; Google scopes stay read-only; Original stays sandboxed with images only after Load images. Zero model calls in this build.
- Speed: `src/search/perf.test.ts` stays under 20 ms per keystroke; hotkey jump timings (O9) don't change; first paint of any style under 300 ms on the demo data.
- Each style meets docs/ui-requirements.md with live data: its coverage.ts stays true, and a reviewer checks each mapped id in the running app.
- Plain words, 12-hour times, no hint text, all themes of a style readable (body text 4.5:1 on its real backing; measure it).
- One commit per item, title `ST-<item>: <what changed>`, body per AGENTS.md, no AI attribution.

## Plan
- Phase 0 (scout, haiku): check the two preconditions; list every direct `sample` import in variants/; map each `view` field and each action of `useDemo()` to an api.ts call or route (path:line), marking gaps; find where the Terminal pages and Control [+] get the look (fe/App.tsx:244-265, fe/Frame.tsx:21, fe/ControlMenu.tsx:70). Write the map to PROGRESS and bring me any gap that would need a new route before Wave A.
- Wave A (parallel, disjoint files): F1 settings and root classes (DEC4, `st-<style> th-<theme>` on the root); F2 `useLive()` read side with fixtures; F3a-d one item per variant for DEC2 (variants read only through `d`) plus its `themes` list and a `theme` prop.
- Wave B: F4 `useLive()` actions, each to its route, with the privacy test.
- Wave C (parallel by variant): mount each style in App.tsx behind `style`, CP-1 and CP-2 in that style's own look, DEC3 placement for added workspaces. Then CP-3 and DEC8.
- Wave D: reviewer per style against its coverage.ts on the demo backend (`cd backend && WAYPOINT_SYNC=0 uv run python -m waypoint.demo <scratch>`, port 8797): every page x every theme at 1440x900, Waypoint.app's window and 1280x800, switching style and theme on each page. Then `make test`, `make lint`, `make build`.
- Docs: decisions.md (DEC1-DEC8), AGENTS.md (a Styles line in Commands: the settings rows and how to switch), docs/features.md (ST and CP ids), PROGRESS. At most 2 fix rounds per item, then stop and report.

## Subagents and routing
- scout (haiku): Phase 0 only.
- implementer, or Codex through `.agents/bin/codex-task.sh` (CODEX_MODEL=gpt-5.6-sol; the configured model is refused on the ChatGPT plan): one item each, briefs under 40 lines with path:line context, result JSON only.
- reviewer: fresh context per item (cross-model when Codex wrote it), plus the Wave D check per style.
- Max 3 workers at once, only on disjoint files; Codex in separate git worktrees.
