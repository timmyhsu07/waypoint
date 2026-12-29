# Build 0.20: Code, Night City and Terminal, with more colors

Branch `build-0.20`, on top of `build-0.19` at 213dde09. My words are from 2026-12-28, 19:41. Try the colors live and pick: https://claude.ai/artifact/8r4kC4yUVY5gMBbiFgfjW1

## N. Names (built, ST-T1)
| Before | Now | id, unchanged |
| --- | --- | --- |
| Wireframe terminal | Night City | `wireframe` |
| Cyber (one design since 0.19, from Cyber + Mono and Cyber + code) | Terminal | `exchange` |
| Code terminal | Code | `code_editor` |

The ids stay, so a saved design and color open as before. The hidden original look keeps its id `terminal` and its name Mono: id and name differ here, so go by the id in code.

## C. Colors (built, ST-T1; **Choice**: which to keep, and which each design opens in)
Every old color stays until I drop it on the page.

| Design | New | Idea |
| --- | --- | --- |
| Night City | Kabukicho, Taxi, Sodium, Harbor, Blackout, Daybreak (light) | places and hours in one city |
| Terminal | Phosphor, Mainframe, Plasma, Cobalt, Vault, Ledger (light) | real screens, a bank, printer paper; none glows |
| Code | Gruvbox, Nord, Rosé Pine, Solarized (light), Blueprint, Merge | editor schemes; the first four are MIT palettes, some colors changed so small text reads |

- Every text color reaches 4.5:1 on its ground (tests in the three designs).
- A dropped color is hidden, not deleted: take it out of `STYLES` in `styles.ts` and `defaultTheme` handles a setting that still names it. Its colors go in a later build.
- A color needs: its entry in `styles.ts`, its values in the design's own themes, a swatch in `control/model.ts`, Settings tones in `nav/tones.ts`, a swatch in `StylePicker.css`, and its picture (`python3 scripts/look-previews.py`). Tests fail when the first, second, fourth or last is missing.

## D. After 0.19 is installed
1. Merge `build-0.19` into this branch. The two overlap in SettingsPage.tsx and the docs only, so far.
2. Old names that are left: README.md, AGENTS.md, docs/features.md, docs/ui-requirements.md, docs/images/ and its pictures, the comments at the top of each design's files. Not changed yet because the 0.19 session is editing the same files. Dated notes (decisions, PROGRESS, older prompts) keep the old names.
3. Put my picks in: drop, rename, change, and what each design opens in (first in its list in `styles.ts`).
4. The Color list in Control now has 13 to 15 lines: check that it fits a 700 px tall window and scrolls, and put New first if I keep most of them.
5. Whatever is left in docs/build-0.19-prompt.md when 0.19 ships moves here. Check each item against the branch, not against this list.

## Checks
- `make test`, `make lint`, `make build`.
- The popup (Ctrl-Option-Space) in all 18 new colors, in WebKit.
- Each new color on every page at 1440 x 900, on the Mac's own screen, above all Blackout and Vault (dark) and the three light ones.

## Ship, only after I say yes
As in docs/build-0.18-prompt.md, with 0.20: version in `backend/waypoint/__init__.py`, `app/Info.plist` and `frontend/src/build.ts`, database copy `waypoint.pre-0.20.db`, branch `installed-0.20`. Ask again before main.
