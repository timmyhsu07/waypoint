# Waypoint

Personal hub for workspaces (saved groups of windows and tabs), calendar, email, tasks, academics, research, internships and interview prep. Single user, runs locally on my Mac.

## What it does
- **Switcher:** Ctrl-Option-Space opens a popup over any app to jump to a window, tab or workspace.
- **Waypoint.app:** the full hub, with Today, Map, Workspaces, Notes, Inbox, Calendar, Prep and Settings.
- **Four designs over the same data:** Code terminal (the default), Wireframe terminal, Cyber + Mono and Cyber + code. Each remembers its last color. **Control**, at the top right, changes the design, color, Map panels and size while you look at the page. The two older looks, Mono (the original) and Contour, are still there: search for "Style".
- **Page tools**, in Control and in Settings, opens the full controls for the current page; **Back to** in the header returns to the design.
- A memory number that starts with ≈ has an estimate in it.

## Recent builds
- **0.18** (2026-12-28): Cmd with +, - and 0 zooms the whole page (50% to 200%), like a browser. The popup has one look in every design, in the theme's color, with its own zoom. Tips can be turned off. The app icon is white on black.
- **0.17** (2026-12-27): a new icon (a W whose last stroke leaves a broken ring), clearer buttons (deleting asks first) and calmer pictures.
- **0.16** (2026-12-26): motion on every page of Wireframe terminal, Cyber + Mono and Cyber + code, with a switch to turn it off, and three new colors: Sumi, Wangan and Ghostwire.
- **0.15** (2026-12-26): pages in groups, and one Settings page that lists every setting.

What was built and checked in each: [.agents/PROGRESS.md](.agents/PROGRESS.md).

## Run it
macOS only. The tools and the Google sign-in are set up in [docs/setup.md](docs/setup.md).

- `make build`, then `make run`: the app on http://127.0.0.1:8787
- `make install-agent`: runs the backend at login
- `make install-app`: builds Waypoint.app and puts it in /Applications
- `make test` and `make lint`: every test, then the style checks

[AGENTS.md](AGENTS.md) has every command.

## How to read the commits
A title is `<code>: <what changed>`. The code says which piece of work the commit belongs to. The body says what changed and why, how it was tested, and what is left.

**A letter and a number**, like `N10`, is a feature in [docs/features.md](docs/features.md). The letter is the area and the number is the feature. A feature keeps its code for good.

| Letter | Area | Letter | Area |
| --- | --- | --- | --- |
| A | Today | I | Notes |
| B | Calendar | K | Platform (sign-in, models, app) |
| C | Email | L | Workspaces |
| D | Tasks | N | Windows and nodes (the code's name for workspaces) |
| E | Academics | O | Speed, accuracy, low token use |
| F | Research | P | Switcher |
| G | Internships | Z | Security and running 24/7 |
| H | Prep | M | Milestone, a group of features (M11 is Waypoint.app) |

**`ST-` means Styles**: the work on the switchable designs, from build 0.10 on. It began as the code for the looks alone, and builds since then have kept it for everything in them. What follows the dash is the kind of work:

| Code | Meaning |
| --- | --- |
| `ST-G54` | Design work. Since build 0.14 the numbers run on from build to build, so G54 is simply the 54th item. |
| `ST-Ship` | A build was installed, or put on main |
| `ST-S` | Settings (0.15) |
| `ST-F` | The shared base for live data in 0.10, small fixes from 0.14 on |
| `ST-U` | Usability fixes (0.13) |
| `ST-A` to `ST-E` | Steps of the plans for 0.11 and 0.12: setup, live data, connecting the designs, fixes after trying them, docs. In 0.10, C connected the designs and D was checks and docs. |
| `ST-CP`, `ST-T`, `ST-DEC` | The control panel; the color themes; a numbered decision in that build's plan |

Except for G since 0.14, these numbers start again with each plan, so `ST-F1` appears more than once. Go by the date, or the plan in `docs/build-<version>-prompt.md`. `ST-1` to `ST-8` in docs/features.md are the designs themselves.

**Older prefixes:** `V7-` and `V9-` are builds 0.7 and 0.9, `SP-` the side panels of 0.9, `UR-` the UI requirements every design must meet, `U` changes to how the coding agents run. `docs`, `chore`, `design` and `scaffold` are plain words.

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
- `docs/dev-plan.md`: the day-by-day plan of the first prototype (December 3 to 6, 2026).
- `docs/setup.md`: tools, Google Cloud and macOS setup checklist.
- `docs/spikes.md`: five early tests of what works on this Mac, with results.
- `docs/sessions.md`: copy-paste Claude Code prompts for each build block.
- `docs/friction.md`: annoyances log that drives the next week.
- `docs/switcher-spec.md`: one-page switcher key map and behavior (copy of the Claude project doc).
- `docs/token-budget-plan.md`: token budget summary (copy of the Claude project doc; docs/token-budget.md is the source of truth).
- `docs/packaging.md`: running Waypoint 24/7 as a private Mac app (login items, launchd, the Swift Waypoint.app, signing).
- `docs/hardening.md`: final milestone MF. Threat model; no weekly re-verification; local tokens; Keychain; logs, retention and backups; resource and cost limits; the 8-day soak.
- `docs/plan-prep.md`: LeetCode log (H1): extension watcher, public sync, manual add, review schedule.
- `docs/model-routing.md`: connected accounts, model per job, fallbacks and cooldowns (modeled on Roamies).
- `docs/build-<version>-prompt.md`: the plan of each build since 0.7 that has one.
- `docs/ui-requirements.md`: every button, field and key a design must offer.
- `docs/usability-review.md`: a review of the pages, and which of its fixes are done.
- `docs/decisions.md`: dated log of every decision. Add to it whenever something changes.

## Layout
- `docs/` plans and decisions
- `backend/` FastAPI and SQLite
- `frontend/` React and TypeScript, with the designs in `src/gallery/variants/`
- `app/` Waypoint.app, a Swift window over the UI
- `hammerspoon/` the hotkey, the popup and window control
- `extension/` the Chrome extension that reports tabs
- `packaging/` running the backend at login
- `site/` the small public page and its privacy policy
- `proposed-designs/` design drafts and canvas source
- `spikes/` throwaway tests (S1-S5)

## Principles
- Deterministic work happens in code. The model is only used for judgment or writing.
- Gmail and Calendar are read-only, and email is never sent. The one thing written to Google is a row in my internships Sheet, when I click Add.
- Every model call and scheduled job is logged (K2).
