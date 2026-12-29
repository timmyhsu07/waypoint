# Build 0.20: Code, Night City and Terminal, with more colors

Branch `build-0.20`, on top of `build-0.19` (merged up to cd224ca9). My words are from 2026-12-28, 19:41. The page where I picked the colors, live: https://claude.ai/artifact/8r4kC4yUVY5gMBbiFgfjW1

## N. Names (built, ST-T1)
| Before | Now | id, unchanged |
| --- | --- | --- |
| Wireframe terminal | Night City | `wireframe` |
| Cyber (one design since 0.19, from Cyber + Mono and Cyber + code) | Terminal | `exchange` |
| Code terminal | Code | `code_editor` |

The ids stay, so a saved design and color open as before. The hidden original look keeps its id `terminal` and its name Mono: id and name differ here, so go by the id in code.

## C. Colors (built, ST-T1, ST-T4 and ST-T5; my picks, 2026-12-28, 20:23)
| Design | Opens in | Also | New in 0.20 | Gone |
| --- | --- | --- | --- | --- |
| Night City | Orbital | Night map, Ice, Sumi, Wangan, Ghostwire | Sodium, Blackout | Mono blue |
| Terminal | Amber | Crimson, Midnight, Steel, Paper, Bone, White | Cobalt, Ledger (light) | Olive |
| Code | Orbital | Tokyo, Mono red, Sumi, Wangan, Ghostwire | Solarized (light), Merge | Mono, Mono blue, Daylight |

- Twelve more were tried and dropped: Kabukicho, Taxi, Harbor, Daybreak; Phosphor, Mainframe, Plasma, Vault; Gruvbox, Nord, Rosé Pine, Blueprint. Their values are in ST-T1.
- Dropped colors are deleted, not hidden. A setting that still names one opens the design's first color.
- The popup borrowed Code's Mono for the two hidden old looks; it now borrows Terminal's White.
- Every text color reaches 4.5:1 on its ground (tests in the three designs).
- A color needs: its entry in `styles.ts`, its values in the design's own themes, a swatch in `control/model.ts`, Settings tones in `nav/tones.ts`, a swatch in `StylePicker.css`, and its picture (`python3 scripts/look-previews.py`). Tests fail when the first, second, fourth or last is missing.

## D. After 0.19 is installed (done, ST-T6 to ST-T8, 2026-12-28)
1. Merge what `build-0.19` got after cd224ca9 into this branch.
2. Old names that are left: README.md, AGENTS.md, docs/features.md, docs/ui-requirements.md, docs/images/ and its pictures, the comments at the top of each design's files. Not changed yet because the 0.19 session is editing the same files. Dated notes (decisions, PROGRESS, older prompts) keep the old names.
3. Whatever is left in docs/build-0.19-prompt.md when 0.19 ships moves here. Check each item against the branch, not against this list.

## Checks
- `make test`, `make lint`, `make build`.
- The popup (Ctrl-Option-Space) in the six new colors, in WebKit.
- Each new color on every page at 1440 x 900, on the Mac's own screen, above all Blackout, Ledger and Solarized.

## Ship, only after I say yes
As in docs/build-0.18-prompt.md, with 0.20: version in `backend/waypoint/__init__.py`, `app/Info.plist` and `frontend/src/build.ts`, database copy `waypoint.pre-0.20.db`, branch `installed-0.20`. Ask again before main.
