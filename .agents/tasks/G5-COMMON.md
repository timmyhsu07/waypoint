# G5 common (round 4, Tim's picks, 2026-12-21)
Read .claude/agents/designer.md and .agents/tasks/G3-COMMON.md; this file wins where they differ.
- Write only in your variant's folder. Five other designers work in parallel on a 2-core machine: run vitest on your folder only (`npx vitest run src/gallery/variants/<name>`), judge only your own tsc errors, never build, never leave a dev server running.
- Screenshots: `cd frontend && npm run -s shot -- <name> <page> 1440 980 [themeId]`, saved in proposed-designs/round3/shots/. Look at every page and every theme you touch. The canvas card is 1440 x 900: check the main pages at that height too (`... 1440 900`).
- `d.view` has now, notes, tokensTodayK, tokens14d, memBudgetGb and everything in demo.ts viewOf. Never import values from sample.ts in new code.
- Critics' repeat complaints, avoid from the start: text under 12 px or under 4.5:1 (measure it); lines through text; truncated labels; dead space; the same number twice; dead controls; missing-page notes in the nav (footer instead). Red or orange stays for urgent.
- Never copy names, logos or slogans from a pin. No fake codes, serials or barcodes.
Return result JSON per designer.md, with contrast minimums and what you exercised in a browser.
