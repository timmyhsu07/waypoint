# How to read the commits

A title is `<code>: <what changed>`. The code says which piece of work the commit belongs to. The body says what changed and why, how it was tested, and what is left.

**A letter and a number**, like `N10`, is a feature in [docs/features.md](features.md). The letter is the area and the number is the feature. A feature keeps its code for good.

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

Except for G since 0.14, these numbers start again with each plan, so `ST-F1` appears more than once. Go by the date, or the plan in `build-<version>-prompt.md`. `ST-1` to `ST-8` in features.md are the designs themselves.

**Older prefixes:** `V7-` and `V9-` are builds 0.7 and 0.9, `SP-` the side panels of 0.9, `UR-` the UI requirements every design must meet, `U` changes to how the coding agents run. `docs`, `chore`, `design` and `scaffold` are plain words.

The format itself (title length, body, the hook that checks it) is in [AGENTS.md](../AGENTS.md).
