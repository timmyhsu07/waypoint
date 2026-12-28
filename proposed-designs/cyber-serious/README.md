# The serious Cyber design

The one Cyber design after my picks of 2026-12-28, 15:40 (F1 to F9 in `docs/build-0.19-prompt.md`). Seven pages, one version each, live with sample data; two looks, three colors and five wordmarks to choose from.

- `npm i @fontsource/b612 @fontsource/b612-mono @fontsource/michroma @fontsource/ibm-plex-mono` in a scratch folder, then `python3 build.py out.html <that folder>/node_modules`.
- `marks.ts`: the wordmarks, drawn for Waypoint, as paths in a 100 high box. `dots.ts`: the day as a sun, the week as a ridge, tokens, stars, Earth with Moon and Sun. `pages.ts`: the pages. `main.ts`: the picker and the wordmark's animation.
- B612 is Airbus's typeface for cockpit screens, Michroma an open face after 1960s wide type; both are OFL.
