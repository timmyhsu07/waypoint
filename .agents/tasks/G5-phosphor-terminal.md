# G5-phosphor-terminal: more color schemes
Tim: "I also really like the terminal wireframe version. Add more color schemes (such as orbital, mono with red or blue, etc. around 4 diff color schemes)." Layout is final: change nothing but color.
Keep Amber (default) and Phosphor. Add four: Orbital (violet-black ground, amber lines, green for lit and selected, cyan and magenta as the workspaces' own hues; values in code-editor/themes.ts orbital, copy, don't import), Mono red (white and grey lines, one red ink for lit windows, selection and now), Mono blue (same with an electric blue), Ice (cool white-blue lines on #0a0a0a). They should differ in how color is used, not only in hue: in Orbital each district takes its workspace's color; in the mono pair the city is grey line art and only what is live or selected is inked.
Levels (good, watch, high) stay readable in each, and urgent must differ from the red accent in Mono red (fill or inversion). Tune glow and dot texture per theme.
Customize: Theme becomes a picker with a small swatch per scheme, all six visible; the `theme` command takes every name, `theme` alone lists them.
Shots: map in all six; today and notes in the four new ones.
