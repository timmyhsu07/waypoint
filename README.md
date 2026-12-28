# Waypoint

Personal hub for workspaces (saved groups of windows and tabs), calendar, email, tasks, academics, research, internships and interview prep. Single user, runs locally on my Mac.

## Build 0.18

Cmd with +, - and 0 zooms the whole page (50% to 200%), like a browser. The hotkey popup has one look in every design, in the theme's color, with its own zoom; tips can be turned off; the app icon is white on black. Build 0.17 brought a new icon (a W whose last stroke leaves a broken ring) in the Dock, the menu bar and every header, clearer buttons (deleting asks first) and calmer pictures. Build 0.16 brought motion and neon to every page of Wireframe terminal, Cyber + Mono and Cyber + code; Motion in Control turns it off. Both stand on build 0.15:

Waypoint has four designs over the same data: **Code terminal**, **Wireframe terminal**, **Cyber + Mono** and **Cyber + code**. The top bar groups the pages: Today and Map, Workspaces and Notes, Inbox and Calendar, Prep, then **Settings**, which lists every setting. **Control** opens the settings at the top right to change the design, color, Map panels and size while you look at the page. Each design remembers its last color. A fresh install opens in Code terminal. The two older looks, Mono (the original) and Contour, are still there: search for "Style".

In the four designs, **Page tools**, in the dock and in Settings, opens the full controls for that page. A memory number that starts with ≈ has an estimate in it. Use **Back to** in the header to return to the design. This leaves your style setting alone.

See [the build brief](docs/build-0.15-ui.md) and [verification notes](.agents/PROGRESS.md).

## Docs
- `docs/features.md`: full feature list with IDs. Add, cut or move features there.
- `docs/token-budget.md`: LLM backend choice, cost estimates and the rules for keeping token use low.
- `docs/design.md`: visual design and navigation ("Grid City").
- `docs/design-brief.md`: self-contained design brief to hand to external design tools (current direction G · Code hub, themes, components, rules, history).
- `proposed-designs/proposed-designs.md`: design drafts, colorways and open design choices, with the canvas source files.
- `docs/plan-email-calendar.md`: Gmail HUD reader/composer with Original toggle, Calendar tab and voice add.
- `docs/stack.md`: stack, data model, repo layout, and how pages are kept without reloading.
- `docs/plan-windows-switcher.md`: how window tracking, the hotkey switcher and the app shell work, and how to build experimental apps like this.
- `docs/raycast-notes.md`: how Raycast works and which of its ideas Waypoint borrows.
- `docs/dev-plan.md`: day-by-day build plan to a working prototype by Sunday Dec 6.
- `docs/setup.md`: tools, Google Cloud and macOS setup checklist.
- `docs/spikes.md`: five spike tests for Thursday, with results.
- `docs/sessions.md`: copy-paste Claude Code prompts for each build block.
- `docs/friction.md`: annoyances log that drives the next week.
- `docs/switcher-spec.md`: one-page switcher key map and behavior (copy of the Claude project doc).
- `docs/token-budget-plan.md`: token budget summary (copy of the Claude project doc; docs/token-budget.md is the source of truth).
- `docs/packaging.md`: running Waypoint 24/7 as a private Mac app (login items, launchd, the Swift Waypoint.app, signing).
- `docs/hardening.md`: final milestone MF. Threat model; no weekly re-verification; local tokens; Keychain; logs, retention and backups; resource and cost limits; the 8-day soak.
- `docs/plan-prep.md`: LeetCode log (H1): extension watcher, public sync, manual add, review schedule.
- `docs/model-routing.md`: connected accounts, model per job, fallbacks and cooldowns (modeled on Roamies).
- `docs/decisions.md`: dated log of every decision. Add to it whenever something changes.

## Prototype scope (this weekend)
K7, N3, N10, N5, N9, P1, P2, P3, N1, N4, L2, L3, K1, B1, B4, C5, C6, D1, D4, A1, O4, O1, K2, K6, K8, K9 (cut lines in docs/dev-plan.md)

## v1 scope
A1, B1, C1, D1, D4, G1, G2, G3, H1, K1, K2, K3, K4, K6, K8, K9, L1, L2, L3, L4, L10, N1, N3, N4, N5, N9, N10, N11, K7, O1, O4, O12, P1, P2

## Layout
- `docs/` plans and decisions
- `spikes/` throwaway tests (S1-S5)
- `proposed-designs/` design drafts and canvas source
- `backend/`, `frontend/`, `extension/`, `hammerspoon/` created by the Friday scaffold

## Principles
- Deterministic work happens in code. The model is only used for judgment or writing.
- Read-only by default. Email is limited to drafts and is never sent.
- Every model call and scheduled job is logged (K2).
