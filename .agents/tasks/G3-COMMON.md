# G3 common brief (every round 3 draft)

Read first: .claude/agents/designer.md (your rules), proposed-designs/round3/gallery-map.md (where things are), your reference sheet, at most 3 reference images.
Folder: frontend/src/gallery/variants/<name>/ only (index.tsx default export taking VariantProps, meta.ts, css, helpers, tests). The lead adds you to registry.ts; to see your work before that, use `?v=<name>` after the lead's registration commit (ask in questions if missing).
Scope: three pages, Map, Today, Notes, on `useDemo(initialScreen)`'s view and actions only. Other screens: the nav shows them as not in this draft (disabled, plain words).
Control panel (one compact popover): row 1 Style: a link to the next gallery variant (`href({ v: next })` from route.ts, order from registry VARIANTS); row 2 Theme: cycles your 2 themes; then 1 to 3 options of your own, and Reset. Saved through useCustomize under your id.
Data: every number, title and time on screen comes from `d.view` / `d.state`. No invented values, labels in plain words, 12-hour times.
Lively: motion and response carry meaning (hover, focus, data change, time). No constant decorative loop; pause when the page is hidden; canvas work cached per size and theme; nothing re-renders the terrain while typing.
Done when: Map, Today and Notes render at 1440x980 with no page errors, every drawn control does something, tsc, vitest src/gallery and oxlint on your folder pass, and you looked at your own screenshots (npm run -s shot -- <name> map|today|notes).
Return result JSON only (see designer.md).
