# AGENTS.md

Waypoint: single-user personal hub on my Mac. Raycast-style switcher over windows, tabs, nodes, tasks, mail and calendar, in the Grid City HUD look. Read README.md for the docs map.

## Where things are
- Feature IDs (A1, N9, ...) and scope: docs/features.md. Build schedule and prototype scope: docs/dev-plan.md.
- Stack, data model, layout: docs/stack.md. Switcher keys and window handling: docs/plan-windows-switcher.md.
- Gmail and Calendar behavior: docs/plan-email-calendar.md. Look and colorways: docs/design.md.
- Spike results (what works on this Mac): docs/spikes.md. Read before touching windows, hotkeys, tabs, Google or claude -p.

## Rules
- Reference feature IDs in commit messages: `N10: push window events`. One feature per commit.
- All model calls go through the LLM module (K6) and are logged (K2). Default Haiku 5.5, output capped, no extended thinking. Prefer code over a model call. Read docs/token-budget.md before adding one.
- Never put ANTHROPIC_API_KEY in a shell profile; it overrides the Pro login.
- Never send email. Google scopes stay read-only unless a feature ID says otherwise.
- Never commit secrets or local data: .env, credentials.json, token.json, *.db.
- Tests for parsers, sync, priority scoring and window mode logic. Keep test output short (`pytest -q`).
- Record decisions in docs/decisions.md with the date. Add annoyances to docs/friction.md.

## Commands
- Stack: FastAPI + SQLite (uv), Vite React TypeScript, Chrome MV3 extension, Hammerspoon.
- Build, run and test commands: added by the Friday scaffold session.
