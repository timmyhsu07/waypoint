# Gallery map (round 3, Phase 0)

- Entry and routing: frontend/gallery/index.html -> src/gallery/main.tsx; route.ts:11 `Route` (grid, `?v=<id>` full view, `&bare=1`, `&embed=1`, `&screen=<page>`, `&fresh=1`, `?compare=a,b`), route.ts:17 parseRoute, route.ts:31 href.
- Variant list: registry.ts:14 `VARIANTS` (code-editor, topographic, abstract-dark, contour, contour orbital), each `{ meta, Component: lazy(import) }`; registry.ts:23 variantById.
- Variant contract: types.ts:6 `VariantProps { initialScreen, embed }`, types.ts:13 `VariantMeta { id, name, tagline, description, lineage }`. Each folder has meta.ts and a default-export component.
- Shared state: useDemo.ts:11 `useDemo(screen)` returns `{ state, view, ...actions }`; demo.ts:83 DemoState, :143 initialState, :204 DemoAction, :287 reduce, :975 viewOf (the `view`), :1005 DemoView. Sample data in sample.ts (import types only).
- Settings: customize.ts:21 mergeSaved, useCustomize (localStorage `waypoint.gallery.<id>`), :55/:63 saved-settings helpers.
- Requirements: requirements.ts (112 ids), requirements.test.ts:6 globs variants/*/coverage.ts, :17 coverage test skipped until every variant maps, :23 each map checked. Round 3 drafts get no coverage.ts, so they don't affect it.
- Topographic terrain: variants/topographic/terrain/render.ts:34 COLS 380, :35 ROWS 280, :47 gridKey, :53 buildGrid, :173 fills cached on the grid; Landscape.tsx:19-22 caches grids and finished frames (8) per view, size and palette.
- Screenshots: `cd frontend && npm run -s shot -- <variant> <page>` (scripts/shot.mjs, Vite in-process, 1440x980, sample data, no backend) -> proposed-designs/round3/shots/<variant>-<page>.png.
