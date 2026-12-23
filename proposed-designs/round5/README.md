# Gallery round 5: Tim's picks (2026-12-23)

Tim picked four designs from round 4 and asked for color changes. Each now has all eight pages, Search and a Control panel on sample data. Live on the Design canvas page "8 · Your picks"; open one at `/gallery/?v=<name>`.

| Design | Themes (first is the default) | Artifact |
|---|---|---|
| code-editor | Orbital, Ice, Arasaka, Scarlet, Tokyo, Phosphor, Amber, Mono, Mono red, Mono blue, Daylight | https://claude.ai/artifact/5qqdjF1Ctehm15c48TdsbZ |
| phosphor-terminal | Orbital (the code terminal's colors), Amber, Phosphor, Mono red, Mono blue, Ice, Night map, Steel | https://claude.ai/artifact/PiF6BHAkyjPBN1jM3xydiE |
| cyber-mono | Mono, Mono blue, Mono red, Steel, Steel light, Orbital, Arasaka, Night map | https://claude.ai/artifact/JjyaZv7fqTiNPiZsdB3Lf6 |
| cyber-code | Orbital (amber, green, teal), Glow, Mono, Steel, Amber, Night map | https://claude.ai/artifact/V8p16qAG9X71UTvwzMta3t |

Night map takes only the color idea of Cyberpunk 2077's map (red, cyan, yellow on red-black), from its known look, not sampled. Page logic shared by full designs lives in `frontend/src/gallery/kit/`.

Before any of these goes in the app: code-editor has no coverage.ts, so its pages are not checked against docs/ui-requirements.md (the other three map all 112 ids). Phone width is mostly unchecked. Above 100% app zoom some pages scroll. Next: docs/build-0.10-prompt.md, styles in the live app.
